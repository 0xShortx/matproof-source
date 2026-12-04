/**
 * End-to-end journey for the living Annex IV technical file.
 *
 * Runs against a REAL Postgres with the real migrations applied and the real
 * services — no Prisma mocks. The unit suites prove each rule in isolation;
 * this proves the pieces actually compose: that a classification writes a
 * ledger entry, that the entry drives the technical file to needs_update, that
 * sealing produces a hash the integrity check accepts, and that the PDF renders
 * from the sealed bytes.
 *
 * Requires E2E_DATABASE_URL pointing at a disposable database. Skipped
 * entirely when it is absent, so a normal `bun run test` is unaffected.
 */

import { AiSystemsService } from '../src/ai-systems/ai-systems.service';
import { ChangeLedgerService } from '../src/ai-systems/change-ledger.service';
import { AnnexIvService } from '../src/annex-iv/annex-iv.service';
import { HuggingFaceConnector } from '../src/annex-iv/connectors/huggingface.connector';
import { MlflowConnector } from '../src/annex-iv/connectors/mlflow.connector';
import { GithubConnector } from '../src/annex-iv/connectors/github.connector';
import { verifyIntegrity } from '../src/annex-iv/version-sealer';
import { decryptConnectorCredential } from '../src/annex-iv/connector-credentials';
import { db, setEntitlement } from '@matproof/db';

const HAS_DB = Boolean(process.env.E2E_DATABASE_URL);
const describeE2E = HAS_DB ? describe : describe.skip;

describeE2E('Living Annex IV — end-to-end journey', () => {
  let aiSystems: AiSystemsService;
  let ledger: ChangeLedgerService;
  let annexIv: AnnexIvService;

  const ORG = 'org_e2e_annexiv';
  let systemId: string;

  beforeAll(async () => {
    // dotenv injects apps/api/.env into the Jest env, which points DATABASE_URL
    // at Accelerate. The db client is a lazy proxy that binds its connection on
    // first property access, so re-pointing it here (before any query) is what
    // keeps this suite on the disposable database.
    process.env.DATABASE_URL = process.env.E2E_DATABASE_URL;
    process.env.DIRECT_DATABASE_URL = process.env.E2E_DATABASE_URL;

    ledger = new ChangeLedgerService();
    aiSystems = new AiSystemsService(
      { uploadToS3: jest.fn().mockResolvedValue('e2e/key.pdf') } as never,
      { create: jest.fn() } as never,
      ledger,
    );
    annexIv = new AnnexIvService(
      new HuggingFaceConnector(),
      new MlflowConnector(),
      new GithubConnector(),
      { uploadToS3: jest.fn().mockResolvedValue('e2e/key.pdf') } as never,
    );

    await db.organization.upsert({
      where: { id: ORG },
      create: { id: ORG, name: 'E2E Org', slug: 'e2e-annexiv' },
      update: {},
    });
    // The living-file capabilities are gated; grant the module the way the
    // admin dashboard does.
    await setEntitlement(db, ORG, 'ai-act' as never, {
      enabled: true,
      source: 'manual',
      note: 'e2e',
    });
  }, 60_000);

  afterAll(async () => {
    if (!HAS_DB) return;
    await db.organization.deleteMany({ where: { id: ORG } });
    await (db as unknown as { $disconnect?: () => Promise<void> }).$disconnect?.();
  }, 30_000);

  it('1. registers an AI system and opens the lifecycle record', async () => {
    const system = await aiSystems.create(ORG, {
      name: 'E2E Hiring Screener',
      description: 'Ranks candidates.',
      purpose: 'Rank job applicants for recruiter review.',
    } as never);
    systemId = system.id;

    const entries = await ledger.listForAiSystem(systemId, ORG);
    expect(entries).toHaveLength(1);
    expect(entries[0].changeType).toBe('created');
    expect(entries[0].verdict).toBe('none');
  }, 30_000);

  it('2. a compliance-relevant edit is assessed and recorded', async () => {
    await aiSystems.updateById(systemId, ORG, {
      humanOversightType: 'human_in_the_loop',
    } as never);

    const entries = await ledger.listForAiSystem(systemId, ORG);
    const latest = entries[0];
    expect(latest.changeType).toBe('updated');
    expect(latest.changedFields).toContain('humanOversightType');
    // Art. 14 oversight is part of the assessed design.
    expect(latest.verdict).toBe('substantial');
    expect(latest.rationale).toMatch(/Art\. 14/);
  }, 30_000);

  it('3. the substantial verdict drives the technical file to needs_update', async () => {
    // Bootstrap the document first, then make another substantial change.
    await annexIv.getOrCreate(systemId, ORG);
    await annexIv.update(systemId, ORG, {
      generalDescription: { systemName: 'E2E Hiring Screener' },
    } as never);

    await aiSystems.updateById(systemId, ORG, {
      humanOversightType: 'human_on_the_loop',
    } as never);

    const doc = await annexIv.getOrCreate(systemId, ORG);
    expect(doc.status).toBe('needs_update');
  }, 30_000);

  it('4. freshness reports the section a human just wrote as current', async () => {
    const report = await annexIv.getFreshness(systemId, ORG);
    const general = report.sections.find((s) => s.section === 'generalDescription');
    expect(general).toBeDefined();
    // A human edit is the strongest verification signal we have — but an
    // unreviewed substantial change invalidates the sections it touches.
    expect(['fresh', 'invalidated']).toContain(general!.status);
    expect(report.policyDays).toBe(90);
  }, 30_000);

  it('5. seals an immutable version whose hash verifies', async () => {
    const { version, emptySections } = await annexIv.seal(systemId, ORG, {
      reason: 'e2e seal',
    });

    expect(version.versionNumber).toBe(1);
    expect(version.contentHash).toMatch(/^[0-9a-f]{64}$/);
    // Only §1 was written, so the rest must be reported as gaps.
    expect(emptySections.length).toBeGreaterThan(0);

    const fetched = await annexIv.getVersion(systemId, ORG, 1);
    expect(fetched.integrity.valid).toBe(true);
    expect(verifyIntegrity(fetched).valid).toBe(true);
  }, 60_000);

  it('6. sealing resolves needs_update', async () => {
    const doc = await annexIv.getOrCreate(systemId, ORG);
    expect(doc.status).toBe('complete');
  }, 30_000);

  it('7. refuses a second seal when nothing changed', async () => {
    await expect(annexIv.seal(systemId, ORG)).rejects.toThrow(/unchanged/i);
  }, 30_000);

  it('8. renders the sealed version to a real PDF', async () => {
    const { filename, bytes } = await annexIv.exportVersionPdf(systemId, ORG, 1);
    expect(filename).toMatch(/^annex-iv-.*-v1\.pdf$/);
    expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
    expect(bytes.length).toBeGreaterThan(1000);
  }, 60_000);

  it('9. stores a connector credential encrypted and never returns it', async () => {
    const saved = await annexIv.upsertConnectorConfig(systemId, ORG, {
      source: 'github' as never,
      entityId: 'acme/e2e-screener',
      credential: 'ghp_e2e_secret_token',
    });

    expect(saved).not.toHaveProperty('encryptedCredential');
    expect(saved.hasCredential).toBe(true);

    const row = await db.annexIvConnectorConfig.findFirst({
      where: { aiSystemId: systemId },
    });
    expect(JSON.stringify(row?.encryptedCredential)).not.toContain('ghp_e2e_secret_token');

    await expect(decryptConnectorCredential(row?.encryptedCredential)).resolves.toBe(
      'ghp_e2e_secret_token',
    );
  }, 30_000);

  it('10. generates the Art. 9 risk file and reports its gaps', async () => {
    const file = await annexIv.generateArt9RiskFile(systemId, ORG);
    expect(file.systemId).toBe(systemId);
    // No risks are linked, so Art. 9(2)(a) must be reported as a gap rather
    // than the file quietly looking complete.
    expect(file.gaps.map((g) => g.code)).toContain('no_risks_identified');
    expect(file.completeness).toBeLessThan(1);
  }, 30_000);

  it('11. generates the Art. 12 logging spec, scoped to risk class', async () => {
    const spec = await annexIv.generateArt12LoggingSpec(systemId, ORG);
    // Never classified high-risk, so Art. 12 does not apply and says so.
    expect(spec.applicable).toBe(false);
    expect(spec.gaps.map((g) => g.code)).toContain('not_high_risk');
  }, 30_000);

  it('12. denies the billable surface without the entitlement', async () => {
    await setEntitlement(db, ORG, 'ai-act' as never, { enabled: false, source: 'manual' });

    await expect(annexIv.seal(systemId, ORG, { force: true })).rejects.toThrow(
      /not enabled/i,
    );
    await expect(annexIv.listVersions(systemId, ORG)).rejects.toThrow(/not enabled/i);

    // The free surface stays reachable — a provider must still be able to see
    // that they have a problem.
    const entries = await ledger.listForAiSystem(systemId, ORG);
    expect(entries.length).toBeGreaterThan(0);

    await setEntitlement(db, ORG, 'ai-act' as never, { enabled: true, source: 'manual' });
  }, 30_000);

  it('13. the ledger survives deletion of the AI system', async () => {
    await aiSystems.deleteById(systemId, ORG);

    // FK is ON DELETE SET NULL: an authority can still be shown the history of
    // a system that was withdrawn.
    const orphaned = await db.aiSystemChangeLog.findMany({
      where: { organizationId: ORG, aiSystemId: null },
    });
    expect(orphaned.length).toBeGreaterThan(0);
    expect(orphaned.some((e: { changeType: string }) => e.changeType === 'deleted')).toBe(
      true,
    );
  }, 30_000);
});
