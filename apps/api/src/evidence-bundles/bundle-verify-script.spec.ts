import { execFileSync } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import AdmZip from 'adm-zip';
import { renderReadme, VERIFY_SCRIPT } from './bundle-assets';
import { BundleBuilder } from './bundle-builder';
import { BundleSignerService } from './bundle-signer.service';

/**
 * Proves that the verifier we ship inside every bundle actually works.
 *
 * The offline path is the one that matters: an auditor unpacks the ZIP years
 * from now, on a machine with no network and no Matproof software, and runs
 * `sh verify.sh`. If that breaks, the whole format is a claim we cannot back.
 * Unit tests on the builder cannot catch a broken shell script, so this test
 * runs the real thing against a real bundle.
 */

const CREATED_AT = new Date('2026-08-13T09:00:00.000Z');

function hasShellTools(): boolean {
  try {
    execFileSync('sh', ['-c', 'command -v sha256sum || command -v shasum'], {
      stdio: 'ignore',
    });
    return true;
  } catch {
    return false;
  }
}

const maybe = hasShellTools() ? describe : describe.skip;

maybe('verify.sh (shipped inside every bundle)', () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'seal-'));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  async function buildAndExtract(sign = false) {
    const builder = new BundleBuilder();
    await builder.add('reports/00-summary.pdf', Buffer.from('%PDF-1.3 summary'), {
      kind: 'report',
    });
    // Non-ASCII and spaces are the classic way a checksum file breaks.
    await builder.add('artifacts/Ümläut policy.pdf', Buffer.from('policy bytes'), {
      kind: 'artifact',
      integrity: 'verified',
    });
    await builder.addJson('data/run.json', { b: 1, a: 2 }, { kind: 'data' });
    await builder.addText(
      'README.txt',
      renderReadme({
        organizationName: 'Acme GmbH',
        createdAt: CREATED_AT,
        bundleId: 'eb_test',
      }),
      { kind: 'meta' },
    );
    await builder.addText('verify.sh', VERIFY_SCRIPT, { kind: 'meta' });

    let signer: BundleSignerService | undefined;
    if (sign) {
      const { privateKey } = generateKeyPairSync('ed25519');
      process.env.EVIDENCE_SIGNING_KEY_ED25519_B64 = privateKey
        .export({ format: 'der', type: 'pkcs8' })
        .toString('base64');
      process.env.EVIDENCE_SIGNING_KEY_ID = 'mp-test';
      signer = new BundleSignerService();
    }

    const built = await builder.finalize({
      bundleId: 'eb_test',
      createdAt: CREATED_AT,
      organization: { id: 'org_1', name: 'Acme GmbH' },
      scope: {
        kind: 'organization',
        taskCount: 1,
        automationCount: 1,
        redacted: true,
        heldRuns: 3,
      },
      sign: signer ? (d) => signer!.signDigest(d, CREATED_AT)! : undefined,
    });

    new AdmZip(built.zipPath).extractAllTo(dir, true);
    // The extracted copy is what the verifier runs against, so the builder's
    // temp file has done its job.
    await built.dispose();
    chmodSync(join(dir, 'verify.sh'), 0o755);
    return { built, signer };
  }

  function runVerify(): { code: number; output: string } {
    try {
      const output = execFileSync('sh', ['verify.sh'], {
        cwd: dir,
        encoding: 'utf-8',
      });
      return { code: 0, output };
    } catch (error) {
      const err = error as { status?: number; stdout?: string; stderr?: string };
      return {
        code: err.status ?? 1,
        output: `${err.stdout ?? ''}${err.stderr ?? ''}`,
      };
    }
  }

  it('passes on an untouched bundle', async () => {
    await buildAndExtract();

    const { code, output } = runVerify();

    expect(output).toContain('Every file matches');
    expect(code).toBe(0);
  });

  it('fails when a file is edited after the export', async () => {
    await buildAndExtract();
    writeFileSync(join(dir, 'reports/00-summary.pdf'), '%PDF-1.3 tampered');

    expect(runVerify().code).not.toBe(0);
  });

  it('fails when a file is deleted after the export', async () => {
    await buildAndExtract();
    rmSync(join(dir, 'data/run.json'));

    expect(runVerify().code).not.toBe(0);
  });

  it('handles paths with spaces and non-ASCII characters', async () => {
    await buildAndExtract();

    // Guards the exact file that a naive checksum format would mangle.
    expect(runVerify().code).toBe(0);
  });

  it('reproduces manifest.bundleDigest from SHA256SUMS alone', async () => {
    const { built } = await buildAndExtract();

    const digest = execFileSync(
      'sh',
      [
        '-c',
        'if command -v sha256sum >/dev/null 2>&1; then sha256sum SHA256SUMS; else shasum -a 256 SHA256SUMS; fi',
      ],
      { cwd: dir, encoding: 'utf-8' },
    )
      .trim()
      .split(/\s+/)[0];

    expect(`sha256:${digest}`).toBe(built.manifest.bundleDigest);
  });

  it('embeds a signature that verifies against the published key', async () => {
    const { built, signer } = await buildAndExtract(true);

    expect(built.signature).not.toBeNull();
    expect(signer!.verifySignature(built.signature!)).toBe(true);
    expect(runVerify().code).toBe(0);
  });
});
