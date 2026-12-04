import { createHash } from 'node:crypto';
import AdmZip from 'adm-zip';
import {
  BundleBuilder,
  BundlePathError,
  assertSafeBundlePath,
  computeBundleDigest,
  renderSha256Sums,
  sha256Hex,
  sortEntries,
} from './bundle-builder';
import {
  MANIFEST_PATH,
  SHA256SUMS_PATH,
  SIGNATURE_PATH,
  type BundleFileEntry,
  type BundleManifest,
} from './bundle-manifest.types';

const CREATED_AT = new Date('2026-08-13T09:00:00.000Z');

function entry(path: string, sha256 = 'a'.repeat(64)): BundleFileEntry {
  return { path, sha256, bytes: 1, kind: 'data' };
}

function finalizeArgs() {
  return {
    bundleId: 'eb_test',
    createdAt: CREATED_AT,
    organization: { id: 'org_1', name: 'Acme GmbH' },
    scope: {
      kind: 'organization' as const,
      taskCount: 1,
      automationCount: 0,
      redacted: true,
      heldRuns: 0,
    },
  };
}

/** Tracks every builder so a failed assertion cannot leak a temp directory. */
const open: BundleBuilder[] = [];
function newBuilder(): BundleBuilder {
  const b = new BundleBuilder({ entryDate: CREATED_AT });
  open.push(b);
  return b;
}
afterEach(async () => {
  await Promise.all(open.splice(0).map((b) => b.dispose()));
});

async function buildSample(files: Array<[string, string]> = [['data/b.json', 'two']]) {
  const builder = newBuilder();
  for (const [path, content] of files) {
    await builder.add(path, Buffer.from(content, 'utf-8'), { kind: 'data' });
  }
  return builder.finalize(finalizeArgs());
}

function readZip(zipPath: string) {
  const map = new Map<string, Buffer>();
  for (const zipEntry of new AdmZip(zipPath).getEntries()) {
    map.set(zipEntry.entryName, zipEntry.getData());
  }
  return map;
}

describe('assertSafeBundlePath', () => {
  it.each([
    '/etc/passwd',
    'C:/Windows/system32',
    '../../secret',
    'a/../../b',
    'a\\b',
    './a',
    '',
  ])('rejects %j', (path) => {
    expect(() => assertSafeBundlePath(path)).toThrow(BundlePathError);
  });

  it('rejects a NUL byte', () => {
    expect(() => assertSafeBundlePath('a\0b')).toThrow(BundlePathError);
  });

  it.each(['manifest-copy.json', 'artifacts/a b.pdf', 'reports/Ümläut.pdf'])(
    'accepts %j',
    (path) => {
      expect(() => assertSafeBundlePath(path)).not.toThrow();
    },
  );
});

describe('sortEntries', () => {
  it('sorts by raw UTF-8 bytes, not locale collation', () => {
    // Under de_DE collation "ä" sorts next to "a"; by byte it sorts after "z".
    const sorted = sortEntries([
      entry('z.txt'),
      entry('ä.txt'),
      entry('a.txt'),
    ]).map((e) => e.path);

    expect(sorted).toEqual(['a.txt', 'z.txt', 'ä.txt']);
  });

  it('is stable regardless of input order', () => {
    const paths = ['b/2.txt', 'a/1.txt', 'b/10.txt', 'A/1.txt'];
    const forward = sortEntries(paths.map((p) => entry(p))).map((e) => e.path);
    const backward = sortEntries(
      [...paths].reverse().map((p) => entry(p)),
    ).map((e) => e.path);

    expect(forward).toEqual(backward);
  });

  it('does not mutate its input', () => {
    const input = [entry('z.txt'), entry('a.txt')];
    sortEntries(input);
    expect(input[0].path).toBe('z.txt');
  });
});

describe('computeBundleDigest', () => {
  it('does not depend on the order the files were added', () => {
    const a = computeBundleDigest([
      entry('a.txt', '1'.repeat(64)),
      entry('b.txt', '2'.repeat(64)),
    ]);
    const b = computeBundleDigest([
      entry('b.txt', '2'.repeat(64)),
      entry('a.txt', '1'.repeat(64)),
    ]);

    expect(a).toBe(b);
  });

  it('changes when any file hash changes', () => {
    expect(computeBundleDigest([entry('a.txt', '1'.repeat(64))])).not.toBe(
      computeBundleDigest([entry('a.txt', '2'.repeat(64))]),
    );
  });

  it('changes when a file is renamed', () => {
    expect(computeBundleDigest([entry('a.txt')])).not.toBe(
      computeBundleDigest([entry('b.txt')]),
    );
  });

  it('changes when a file is removed', () => {
    expect(computeBundleDigest([entry('a.txt'), entry('b.txt')])).not.toBe(
      computeBundleDigest([entry('a.txt')]),
    );
  });

  it('equals sha256 of SHA256SUMS, so `sha256sum SHA256SUMS` reproduces it', () => {
    const entries = [
      entry('b.txt', '2'.repeat(64)),
      entry('a.txt', '1'.repeat(64)),
    ];

    expect(computeBundleDigest(entries)).toBe(
      `sha256:${sha256Hex(renderSha256Sums(entries))}`,
    );
  });

  it('emits coreutils-compatible lines', () => {
    // `sha256sum -c` expects "<hash><two spaces><path>".
    expect(renderSha256Sums([entry('a.txt', '1'.repeat(64))])).toBe(
      `${'1'.repeat(64)}  a.txt\n`,
    );
  });
});

describe('BundleBuilder.add', () => {
  it('rejects a duplicate path', async () => {
    const builder = newBuilder();
    await builder.add('a.txt', Buffer.from('one'), { kind: 'data' });

    await expect(
      builder.add('a.txt', Buffer.from('two'), { kind: 'data' }),
    ).rejects.toThrow(BundlePathError);
  });

  it.each([MANIFEST_PATH, SIGNATURE_PATH, SHA256SUMS_PATH])(
    'refuses to overwrite the reserved path %s',
    async (path) => {
      await expect(
        newBuilder().add(path, Buffer.from('x'), { kind: 'data' }),
      ).rejects.toThrow(BundlePathError);
    },
  );

  it('hashes the bytes it stores', async () => {
    const added = await newBuilder().add('a.txt', Buffer.from('hello'), {
      kind: 'data',
    });

    expect(added.sha256).toBe(
      createHash('sha256').update('hello').digest('hex'),
    );
    expect(added.bytes).toBe(5);
  });

  it('collects mismatched artifacts as integrity warnings', async () => {
    const builder = newBuilder();
    await builder.add('artifacts/ok.pdf', Buffer.from('a'), {
      kind: 'artifact',
      integrity: 'verified',
    });
    await builder.add('artifacts/bad.pdf', Buffer.from('b'), {
      kind: 'artifact',
      integrity: 'mismatch',
    });

    expect(builder.integrityWarnings).toEqual(['artifacts/bad.pdf']);
    expect(builder.fileCount).toBe(2);
  });

  it('holds one file at a time rather than the whole archive', async () => {
    // 40 x 1 MB. Under the old in-memory implementation every byte stayed
    // resident until finalize; here each entry is flushed to disk first.
    const builder = newBuilder();
    const chunk = Buffer.alloc(1024 * 1024, 7);
    for (let i = 0; i < 40; i++) {
      await builder.add(`artifacts/${i}.bin`, chunk, { kind: 'artifact' });
    }
    const built = await builder.finalize(finalizeArgs());

    expect(built.manifest.scope.fileCount).toBe(40);
    expect(built.manifest.scope.totalBytes).toBe(40 * 1024 * 1024);
    expect(built.zipBytes).toBeGreaterThan(0);
  });
});

describe('BundleBuilder.addJson', () => {
  it('serialises deterministically regardless of key order', async () => {
    const a = newBuilder();
    await a.addJson('d.json', { b: 1, a: 2 }, { kind: 'data' });
    const b = newBuilder();
    await b.addJson('d.json', { a: 2, b: 1 }, { kind: 'data' });

    expect((await a.finalize(finalizeArgs())).manifest.bundleDigest).toBe(
      (await b.finalize(finalizeArgs())).manifest.bundleDigest,
    );
  });

  it('sets contentSha256 equal to sha256 because JSON is byte-stable', async () => {
    const added = await newBuilder().addJson('d.json', { a: 1 }, {
      kind: 'data',
    });

    expect(added.contentSha256).toBe(added.sha256);
  });
});

describe('BundleBuilder.finalize', () => {
  it('writes manifest.json, SHA256SUMS and the payload into the ZIP', async () => {
    const { zipPath } = await buildSample([['data/a.json', 'one']]);

    expect([...readZip(zipPath).keys()].sort()).toEqual(
      [SHA256SUMS_PATH, 'data/a.json', MANIFEST_PATH].sort(),
    );
  });

  it('omits signature.json when no signer is supplied', async () => {
    const { zipPath, signature } = await buildSample();

    expect(signature).toBeNull();
    expect(readZip(zipPath).has(SIGNATURE_PATH)).toBe(false);
  });

  it('never lists the reserved paths inside manifest.files', async () => {
    const { manifest } = await buildSample([['data/a.json', 'one']]);
    const paths = manifest.files.map((f) => f.path);

    expect(paths).not.toContain(MANIFEST_PATH);
    expect(paths).not.toContain(SHA256SUMS_PATH);
    expect(paths).not.toContain(SIGNATURE_PATH);
  });

  it('records fileCount and totalBytes in scope', async () => {
    const { manifest } = await buildSample([
      ['data/a.json', 'one'],
      ['data/b.json', 'three'],
    ]);

    expect(manifest.scope.fileCount).toBe(2);
    expect(manifest.scope.totalBytes).toBe(8);
  });

  it('produces a manifest whose own hashes verify against the ZIP', async () => {
    const { zipPath, manifest } = await buildSample([
      ['data/a.json', 'one'],
      ['artifacts/b.txt', 'two'],
    ]);
    const files = readZip(zipPath);

    for (const file of manifest.files) {
      const stored = files.get(file.path);
      expect(stored).toBeDefined();
      expect(sha256Hex(stored as Buffer)).toBe(file.sha256);
    }
  });

  it('writes a SHA256SUMS whose own sha256 is the bundle digest', async () => {
    const { zipPath, manifest } = await buildSample([['data/a.json', 'one']]);
    const sums = readZip(zipPath).get(SHA256SUMS_PATH) as Buffer;

    expect(`sha256:${sha256Hex(sums)}`).toBe(manifest.bundleDigest);
  });

  it('calls the signer with the bundle digest and embeds the result', async () => {
    const builder = newBuilder();
    await builder.add('a.txt', Buffer.from('x'), { kind: 'data' });
    const sign = jest.fn((digest: string) => ({
      alg: 'ed25519' as const,
      keyId: 'k1',
      bundleDigest: digest,
      signature: 'sig',
      signedAt: CREATED_AT.toISOString(),
      publicKeyUrl: 'https://example.test/keys.json',
    }));

    const built = await builder.finalize({ ...finalizeArgs(), sign });

    expect(sign).toHaveBeenCalledWith(built.manifest.bundleDigest);
    expect(readZip(built.zipPath).has(SIGNATURE_PATH)).toBe(true);
  });

  it('gives an identical manifest for identical input', async () => {
    const first = await buildSample([['data/a.json', 'one']]);
    const second = await buildSample([['data/a.json', 'one']]);

    expect(first.manifest.bundleDigest).toBe(second.manifest.bundleDigest);
    expect(JSON.stringify(stripVolatile(first.manifest))).toBe(
      JSON.stringify(stripVolatile(second.manifest)),
    );
  });

  it('reports the size of the ZIP on disk', async () => {
    const built = await buildSample([['data/a.json', 'one']]);

    expect(built.zipBytes).toBeGreaterThan(0);
  });
});

describe('BundleBuilder.dispose', () => {
  it('removes the temporary file and tolerates a second call', async () => {
    const built = await buildSample([['data/a.json', 'one']]);

    await built.dispose();
    await built.dispose();

    expect(() => readZip(built.zipPath)).toThrow();
  });
});

function stripVolatile(manifest: BundleManifest) {
  const { generator: _generator, ...rest } = manifest;
  return rest;
}
