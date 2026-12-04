import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { db, Prisma } from '@db';
import { hasModule } from '@matproof/db';
import { auth } from '../auth/auth.server';
import { deviceAgentRedisClient } from './device-agent-kv';
import { createDeviceAgentSession } from './device-agent-session.helper';
import {
  registerWithSerial,
  registerWithoutSerial,
} from './device-registration.helpers';
import { RegisterDeviceDto } from './dto/register-device.dto';
import { CheckInDto } from './dto/check-in.dto';
import {
  CHECK_TYPE_TO_REQUIREMENTS,
  buildRequirementWhere,
} from './control-mapping';

interface StoredAuthCode {
  userId: string;
  state: string;
  createdAt: number;
}

const CHECK_TYPE_TO_FIELD: Record<string, string> = {
  disk_encryption: 'diskEncryptionEnabled',
  antivirus: 'antivirusEnabled',
  password_policy: 'passwordPolicySet',
  screen_lock: 'screenLockEnabled',
  firewall: 'firewallEnabled',
  os_patch_freshness: 'osPatchFresh',
  av_signature_freshness: 'avSignatureFresh',
  backup: 'backupRecent',
  mdm_enrollment: 'mdmEnrolled',
  idle_lock_verified: 'idleLockVerified',
};

@Injectable()
export class DeviceAgentAuthService {
  private readonly logger = new Logger(DeviceAgentAuthService.name);

  async generateAuthCode({
    headers,
    state,
  }: {
    headers: Headers;
    state: string;
  }) {
    const session = await auth.api.getSession({ headers });

    if (!session?.user) {
      throw new UnauthorizedException('No active session');
    }

    const code = randomBytes(32).toString('hex');

    await deviceAgentRedisClient.set(
      `device-auth:${code}`,
      {
        userId: session.user.id,
        state,
        createdAt: Date.now(),
      },
      { ex: 120 },
    );

    return { code };
  }

  async exchangeCode({ code }: { code: string }) {
    const stored = await deviceAgentRedisClient.getdel<StoredAuthCode>(
      `device-auth:${code}`,
    );

    if (!stored) {
      throw new UnauthorizedException('Invalid or expired authorization code');
    }

    const session = await createDeviceAgentSession({ userId: stored.userId });

    return {
      session_token: session.token,
      user_id: stored.userId,
    };
  }

  async getMyOrganizations({ userId }: { userId: string }) {
    const memberships = await db.member.findMany({
      where: { userId, deactivated: false },
      include: {
        organization: {
          select: { id: true, name: true, slug: true },
        },
      },
    });

    const organizations = memberships.map((m) => ({
      organizationId: m.organization.id,
      organizationName: m.organization.name,
      organizationSlug: m.organization.slug,
      role: m.role,
    }));

    return { organizations };
  }

  async registerDevice({
    userId,
    sessionId,
    dto,
  }: {
    userId: string;
    sessionId: string;
    dto: RegisterDeviceDto;
  }) {
    const member = await db.member.findFirst({
      where: {
        userId,
        organizationId: dto.organizationId,
        deactivated: false,
      },
    });

    if (!member) {
      throw new ForbiddenException('Not a member of this organization');
    }

    const device = dto.serialNumber
      ? await registerWithSerial({ member, dto })
      : await registerWithoutSerial({ member, dto });

    if (device.agentSessionId && device.agentSessionId !== sessionId) {
      try {
        await db.session.delete({ where: { id: device.agentSessionId } });
      } catch (err) {
        if ((err as { code?: string }).code !== 'P2025') {
          this.logger.error(
            `Failed to delete stale agent session ${device.agentSessionId} for device ${device.id}: ${err}`,
          );
          throw err;
        }
      }
    }

    await db.device.update({
      where: { id: device.id },
      data: { agentSessionId: sessionId },
    });

    return { deviceId: device.id };
  }

  async checkIn({
    userId,
    sessionId,
    sessionDeviceAgent,
    dto,
  }: {
    userId: string;
    sessionId: string;
    sessionDeviceAgent: boolean;
    dto: CheckInDto;
  }) {
    const device = await db.device.findFirst({
      where: {
        id: dto.deviceId,
        member: { userId, deactivated: false },
      },
    });

    if (!device) {
      throw new NotFoundException('Device not found');
    }

    // Existing required-since-v0.0.1 booleans default to current device state.
    const checkFields: Record<string, boolean> = {
      diskEncryptionEnabled: device.diskEncryptionEnabled,
      antivirusEnabled: device.antivirusEnabled,
      passwordPolicySet: device.passwordPolicySet,
      screenLockEnabled: device.screenLockEnabled,
    };

    // Tier 1 + Tier 3 booleans are nullable in the schema. Carry forward
    // whatever the agent last reported; only update the keys that arrive
    // in this check-in.
    const optionalCheckFields: Record<string, boolean | null> = {
      firewallEnabled: device.firewallEnabled,
      osPatchFresh: device.osPatchFresh,
      avSignatureFresh: device.avSignatureFresh,
      backupRecent: device.backupRecent,
      mdmEnrolled: device.mdmEnrolled,
      idleLockVerified: device.idleLockVerified,
    };

    const checkDetails: Record<string, unknown> =
      (device.checkDetails as Record<string, unknown>) ?? {};

    for (const check of dto.checks) {
      const field = CHECK_TYPE_TO_FIELD[check.checkType];
      if (field) {
        if (field in checkFields) {
          checkFields[field] = check.passed;
        } else if (field in optionalCheckFields) {
          optionalCheckFields[field] = check.passed;
        }
      }
      checkDetails[check.checkType] = {
        ...check.details,
        passed: check.passed,
        checkedAt: check.checkedAt,
      };
    }

    // Compliance: AND across the v0.0.1 checks (always required) + any
    // Tier 1 checks that the agent has reported. A device on the older
    // agent only contributes the original 4; once it upgrades, the rollup
    // expands automatically.
    const isCompliant =
      checkFields.diskEncryptionEnabled &&
      checkFields.antivirusEnabled &&
      checkFields.passwordPolicySet &&
      checkFields.screenLockEnabled &&
      Object.values(optionalCheckFields).every((v) => v !== false);

    let upgradedSessionToken: string | undefined;
    let sessionIdToLink: string | undefined;

    if (!sessionDeviceAgent) {
      if (device.agentSessionId) {
        try {
          await db.session.delete({ where: { id: device.agentSessionId } });
        } catch (err) {
          if ((err as { code?: string }).code !== 'P2025') {
            this.logger.error(
              `Failed to delete stale agent session ${device.agentSessionId} for device ${device.id}: ${err}`,
            );
            throw err;
          }
        }
      }
      const upgraded = await createDeviceAgentSession({ userId });
      upgradedSessionToken = upgraded.token;
      sessionIdToLink = upgraded.sessionId;
    } else if (device.agentSessionId !== sessionId) {
      sessionIdToLink = sessionId;
    }

    const checkInTimestamp = new Date();

    await db.device.update({
      where: { id: dto.deviceId },
      data: {
        ...checkFields,
        ...optionalCheckFields,
        checkDetails: checkDetails as Prisma.InputJsonValue,
        isCompliant,
        lastCheckIn: checkInTimestamp,
        ...(dto.agentVersion ? { agentVersion: dto.agentVersion } : {}),
        ...(sessionIdToLink !== undefined ? { agentSessionId: sessionIdToLink } : {}),
      },
    });

    // Tier 2: auto-populate framework evidence rows. Best-effort — if the
    // mapping lookup fails for any reason, we don't want to fail the whole
    // check-in.
    void this.populateControlEvidence(
      dto.deviceId,
      dto.checks,
      checkInTimestamp,
    ).catch((err) => {
      this.logger.error(
        `Failed to populate control evidence for device ${dto.deviceId}: ${err}`,
      );
    });

    // Tier 3A: persist installed-apps inventory if the agent reported one.
    // Best-effort — never fail a check-in over inventory bookkeeping.
    if (dto.installedApps && dto.installedApps.length > 0) {
      void this.persistInstalledApps(
        dto.deviceId,
        dto.installedApps,
        checkInTimestamp,
      ).catch((err) => {
        this.logger.error(
          `Failed to persist installed apps for device ${dto.deviceId}: ${err}`,
        );
      });
    }

    return {
      isCompliant,
      nextCheckIn: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      ...(upgradedSessionToken ? { upgradedSessionToken } : {}),
    };
  }

  async revokeAgentAccess({
    organizationId,
    deviceId,
  }: {
    organizationId: string;
    deviceId: string;
  }): Promise<void> {
    const device = await db.device.findFirst({
      where: { id: deviceId, organizationId },
      select: { id: true, agentSessionId: true },
    });

    if (!device) {
      throw new NotFoundException('Device not found');
    }

    if (!device.agentSessionId) {
      return;
    }

    try {
      await db.session.delete({ where: { id: device.agentSessionId } });
    } catch (err) {
      if ((err as { code?: string }).code !== 'P2025') {
        this.logger.error(
          `Failed to revoke agent session ${device.agentSessionId} for device ${device.id}: ${err}`,
        );
        throw err;
      }
    }
  }

  async getDeviceStatus({
    userId,
    deviceId,
    organizationId,
  }: {
    userId: string;
    deviceId?: string;
    organizationId?: string;
  }) {
    if (!deviceId) {
      const devices = await db.device.findMany({
        where: {
          member: { userId, deactivated: false },
          ...(organizationId ? { organizationId } : {}),
        },
        orderBy: { installedAt: 'desc' },
      });

      return { devices };
    }

    const device = await db.device.findFirst({
      where: {
        id: deviceId,
        member: { userId, deactivated: false },
      },
    });

    if (!device) {
      throw new NotFoundException('Device not found');
    }

    return { device };
  }

  /**
   * Returns per-device evidence rows for a framework requirement, scoped
   * to one organisation. The list reflects only devices that have ever
   * produced auto-evidence for that requirement; devices that have never
   * been pinged by the agent for a relevant check are absent.
   */
  async getControlCoverage({
    organizationId,
    requirementId,
  }: {
    organizationId: string;
    requirementId: string;
  }) {
    if (!requirementId) {
      throw new ForbiddenException('requirementId is required');
    }

    const evidence = await db.deviceControlEvidence.findMany({
      where: {
        requirementId,
        device: { organizationId },
      },
      include: {
        device: {
          select: {
            id: true,
            name: true,
            hostname: true,
            isCompliant: true,
            lastCheckIn: true,
            member: {
              select: { id: true, user: { select: { email: true, name: true } } },
            },
          },
        },
      },
      orderBy: { lastCheckIn: 'desc' },
    });

    const passing = evidence.filter((e) => e.passed).length;
    const failing = evidence.length - passing;

    return {
      requirementId,
      total: evidence.length,
      passing,
      failing,
      coveragePct:
        evidence.length === 0 ? null : Math.round((passing / evidence.length) * 100),
      devices: evidence.map((e) => ({
        deviceId: e.device.id,
        name: e.device.name,
        hostname: e.device.hostname,
        memberEmail: e.device.member?.user?.email ?? null,
        memberName: e.device.member?.user?.name ?? null,
        passed: e.passed,
        checkType: e.checkType,
        lastCheckIn: e.lastCheckIn,
      })),
    };
  }

  /**
   * Tier 2: for each check the agent reported, look up the framework
   * requirements that map to that check (see control-mapping.ts) and upsert
   * a `DeviceControlEvidence` row per (device, requirement, checkType).
   *
   * Runs as fire-and-forget after the main check-in update. A miss in the
   * mapping or a missing requirement just skips that mapping entry — the
   * worst case is "no auto-evidence for that control yet", never a failed
   * check-in.
   */
  private async populateControlEvidence(
    deviceId: string,
    checks: CheckInDto['checks'],
    checkInTimestamp: Date,
  ): Promise<void> {
    for (const check of checks) {
      // installed_apps evidence is owned by the device-match-cves task —
      // its pass criterion is "vulnerableAppsCount === 0", which can't be
      // computed inline at check-in time.
      if (check.checkType === 'installed_apps') continue;

      const matchers = CHECK_TYPE_TO_REQUIREMENTS[check.checkType];
      if (!matchers || matchers.length === 0) continue;

      const requirements = await db.frameworkEditorRequirement.findMany({
        where: buildRequirementWhere(matchers),
        select: { id: true },
      });

      if (requirements.length === 0) continue;

      // Fan out one upsert per matched requirement. Sequential is fine —
      // matchers are small (<10 per check) and we're already off the
      // critical path of the check-in response.
      for (const { id: requirementId } of requirements) {
        try {
          await db.deviceControlEvidence.upsert({
            where: {
              deviceId_requirementId_checkType: {
                deviceId,
                requirementId,
                checkType: check.checkType,
              },
            },
            update: {
              passed: check.passed,
              details:
                (check.details as unknown as Prisma.InputJsonValue) ??
                Prisma.JsonNull,
              lastCheckIn: checkInTimestamp,
            },
            create: {
              deviceId,
              requirementId,
              checkType: check.checkType,
              passed: check.passed,
              details:
                (check.details as unknown as Prisma.InputJsonValue) ??
                Prisma.JsonNull,
              lastCheckIn: checkInTimestamp,
            },
          });
        } catch (err) {
          this.logger.warn(
            `populateControlEvidence upsert failed for device=${deviceId} requirement=${requirementId} checkType=${check.checkType}: ${err}`,
          );
        }
      }
    }
  }

  /**
   * Tier 3A: upsert one DeviceInstalledApp row per inventory entry. Apps
   * in this batch get their lastSeenAt bumped; apps the device used to
   * report but didn't this round are left in place (the device-match-cves
   * task can prune stale rows on a longer cadence). The unique constraint
   * (deviceId, name, version) means version bumps create new rows rather
   * than updating in place — which is what we want, so that CVE matches
   * are version-keyed.
   */
  private async persistInstalledApps(
    deviceId: string,
    apps: NonNullable<CheckInDto['installedApps']>,
    checkInTimestamp: Date,
  ): Promise<void> {
    // Privacy gate: browser extensions are only stored for orgs entitled to
    // Shadow-AI Discovery. Native apps are always stored (they drive CVE
    // matching). Resolve the org once; if it lacks the module, drop the
    // extension rows before they ever hit the database.
    const hasExtensions = apps.some((a) => a.kind === 'browser_extension');
    let storeExtensions = false;
    if (hasExtensions) {
      const device = await db.device.findUnique({
        where: { id: deviceId },
        select: { organizationId: true },
      });
      storeExtensions = device
        ? await hasModule(db, device.organizationId, 'shadow-ai-discovery')
        : false;
    }

    for (const app of apps) {
      const kind = app.kind ?? 'app';
      if (kind === 'browser_extension' && !storeExtensions) continue;
      try {
        await db.deviceInstalledApp.upsert({
          where: {
            deviceId_name_version_kind: {
              deviceId,
              name: app.name,
              version: app.version,
              kind,
            },
          },
          update: {
            bundleId: app.bundleId ?? null,
            path: app.path ?? null,
            extensionId: app.extensionId ?? null,
            browser: app.browser ?? null,
            lastSeenAt: checkInTimestamp,
          },
          create: {
            deviceId,
            name: app.name,
            version: app.version,
            kind,
            bundleId: app.bundleId ?? null,
            path: app.path ?? null,
            extensionId: app.extensionId ?? null,
            browser: app.browser ?? null,
            lastSeenAt: checkInTimestamp,
          },
        });
      } catch (err) {
        this.logger.warn(
          `persistInstalledApps upsert failed for device=${deviceId} app=${app.name}@${app.version}: ${err}`,
        );
      }
    }
  }
}
