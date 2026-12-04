import { Injectable } from '@nestjs/common';
import { db } from '@matproof/db';

@Injectable()
export class AiAgentCredentialRepository {
  async upsert(
    organizationId: string,
    integrationId: string,
    encryptedPayload: object,
    label?: string,
  ) {
    return db.aiAgentCredential.upsert({
      where: {
        organizationId_integrationId: {
          organizationId,
          integrationId,
        },
      },
      create: {
        organizationId,
        integrationId,
        encryptedPayload,
        label,
      },
      update: {
        encryptedPayload,
        label,
      },
    });
  }

  async findByOrgAndIntegration(
    organizationId: string,
    integrationId: string,
  ) {
    return db.aiAgentCredential.findUnique({
      where: {
        organizationId_integrationId: {
          organizationId,
          integrationId,
        },
      },
    });
  }

  async delete(organizationId: string, integrationId: string) {
    return db.aiAgentCredential.delete({
      where: {
        organizationId_integrationId: {
          organizationId,
          integrationId,
        },
      },
    });
  }

  async listByOrganization(organizationId: string) {
    const credentials = await db.aiAgentCredential.findMany({
      where: { organizationId },
      select: {
        integrationId: true,
        label: true,
        updatedAt: true,
      },
    });
    return credentials;
  }
}
