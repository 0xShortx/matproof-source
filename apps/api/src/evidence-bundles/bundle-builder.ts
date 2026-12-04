import { createHash, randomBytes } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import archiver from 'archiver';
import { configure as configureStringify } from 'safe-stable-stringify';
import {
  BUNDLE_FORMAT,
  BUNDLE_FORMAT_VERSION,
  BUNDLE_SPEC_URL,
  MANIFEST_PATH,
  RESERVED_BUNDLE_PATHS,
  SHA256SUMS_PATH,
  SIGNATURE_PATH,
  type BundleFileEntry,
  type BundleManifest,
  type BundleScope,
  type BundleSignature,
} from './bundle-manifest.types';

/**
 * Deterministic JSON. The manifest must serialise identically for identical
 * input, otherwise its own bytes differ between two runs and a reader cannot
 * tell a real change from key reordering.
 */
const stableStringify = configureStringify({
  bigint: true,
  circularValue: '[Circular]',
  deterministic: true,
});

export function sha256Hex(buffer: Buffer | string): string {
  return createHash('sha256').update(buffer).digest('hex');
}

export function renderSha256Sums(entries: BundleFileEntry[]): string {
  return sortEntries(entries)
    .map((entry) => `${entry.sha256}  ${entry.path}\n`)
    .join('');
}

/**
 * Canonical digest over the file list.
 *
 * The line format is `<sha256><two spaces><path>\n`, which is exactly what
 * `sha256sum` prints. An auditor can therefore reproduce it with coreutils
 * alone. It is computed from the file list rather than the ZIP container, so
 * compression level and archive metadata cannot change it.
 */
export function computeBundleDigest(entries: BundleFileEntry[]): string {
  return `sha256:${sha256Hex(Buffer.from(renderSha256Sums(entries), 'utf-8'))}`;
}

export function sortEntries(entries: BundleFileEntry[]): BundleFileEntry[] {
  return [...entries].sort((a, b) =>
    Buffer.compare(Buffer.from(a.path, 'utf-8'), Buffer.from(b.path, 'utf-8')),
  );
}

export function generateBundleId(): string {
  return `eb_${randomBytes(16).toString('hex')}`;
}

/** Product version stamped into the manifest. Kamal injects `GIT_SHA`. */
export function generatorVersion(): string {
  return process.env.GIT_SHA ?? process.env.GITHUB_SHA ?? 'dev';
}

export class BundlePathError extends Error {}

/**
 * Rejects paths that would escape the extraction directory or that a verifier
 * cannot address unambiguously.
 */
export function assertSafeBundlePath(path: string): void {
  if (path.length === 0) {
    throw new BundlePathError('Bundle path must not be empty');
  }
  if (path.startsWith('/') || /^[a-zA-Z]:/.test(path)) {
    throw new BundlePathError(`Bundle path must be relative: ${path}`);
  }
  if (path.includes('\\')) {
    throw new BundlePathError(`Bundle path must use forward slashes: ${path}`);
  }
  if (path.split('/').some((segment) => segment === '..' || segment === '.')) {
    throw new BundlePathError(`Bundle path must not traverse: ${path}`);
  }
  // A NUL byte truncates the name in some unzip implementations, which would
  // let one file masquerade as another after verification.
  if (path.includes('\0')) {
    throw new BundlePathError(`Bundle path must not contain NUL: ${path}`);
  }
}

export interface BuiltBundle {
  /** Path to the finished ZIP on local disk. Caller must call `dispose()`. */
  zipPath: string;
  zipBytes: number;
  manifest: BundleManifest;
  signature: BundleSignature | null;
  /** Removes the temporary directory holding the ZIP. Safe to call twice. */
  dispose: () => Promise<void>;
}

export interface FinalizeOptions {
  bundleId?: string;
  createdAt: Date;
  organization: { id: string; name: string };
  scope: Omit<BundleScope, 'fileCount' | 'totalBytes' | 'integrityWarnings'> & {
    integrityWarnings?: string[];
  };
  /** Injected so the builder stays free of NestJS wiring and easy to unit test. */
  sign?: (bundleDigest: string) => BundleSignature;
}

export interface BundleBuilderOptions {
  /**
   * Timestamp written into every ZIP entry header. Pinning it makes the
   * archive itself reproducible, which the bundle digest does not require but
   * which makes two exports easier to compare byte for byte.
   */
  entryDate?: Date;
  compressionLevel?: number;
}

/**
 * Accumulates files, hashes each one, and emits a Sealed Evidence Bundle.
 *
 * The archive streams to a temporary file rather than accumulating in memory.
 * `add()` awaits each entry before returning, so only one file is held at a
 * time: the previous implementation kept the whole ZIP in RAM, which put the
 * API container one large export away from an out-of-memory kill.
 *
 * `manifest.json`, `SHA256SUMS` and `signature.json` are written last and are
 * never listed inside `manifest.files` — a list cannot contain its own hash.
 */
export class BundleBuilder {
  private readonly entries: BundleFileEntry[] = [];
  private readonly seenPaths = new Set<string>();
  private readonly warnings: string[] = [];
  private readonly entryDate?: Date;

  private archive: archiver.Archiver | null = null;
  private dir: string | null = null;
  private zipPath: string | null = null;
  private closed: Promise<void> | null = null;
  private failure: Error | null = null;

  constructor(private readonly options: BundleBuilderOptions = {}) {
    this.entryDate = options.entryDate;
  }

  private async ensureOpen(): Promise<archiver.Archiver> {
    if (this.archive) {
      return this.archive;
    }

    this.dir = await mkdtemp(join(tmpdir(), 'matproof-bundle-'));
    this.zipPath = join(this.dir, 'bundle.zip');

    const archive = archiver('zip', {
      zlib: { level: this.options.compressionLevel ?? 6 },
    });
    // A ZIP-level warning (a vanished file, an ENOENT) must not be swallowed:
    // the manifest would then promise a file the archive does not contain.
    archive.on('warning', (err) => {
      this.failure ??= err;
    });
    archive.on('error', (err) => {
      this.failure ??= err;
    });

    const output = createWriteStream(this.zipPath);
    this.closed = new Promise<void>((resolve, reject) => {
      output.on('close', resolve);
      output.on('error', reject);
      archive.on('error', reject);
    });
    archive.pipe(output);

    this.archive = archive;
    return archive;
  }

  /**
   * Appends one entry and waits for the archiver to consume it.
   *
   * Without the wait, archiver queues every pending buffer and the whole
   * export sits in memory again — the exact problem this class exists to fix.
   */
  private async append(name: string, buffer: Buffer): Promise<void> {
    const archive = await this.ensureOpen();

    await new Promise<void>((resolve, reject) => {
      const onEntry = (entry: archiver.EntryData) => {
        if (entry.name === name) {
          archive.removeListener('entry', onEntry);
          archive.removeListener('error', onError);
          resolve();
        }
      };
      const onError = (err: Error) => {
        archive.removeListener('entry', onEntry);
        archive.removeListener('error', onError);
        reject(err);
      };
      archive.on('entry', onEntry);
      archive.on('error', onError);
      archive.append(buffer, { name, date: this.entryDate });
    });
  }

  async add(
    path: string,
    buffer: Buffer,
    meta: Omit<BundleFileEntry, 'path' | 'sha256' | 'bytes'>,
  ): Promise<BundleFileEntry> {
    assertSafeBundlePath(path);
    if (RESERVED_BUNDLE_PATHS.includes(path)) {
      throw new BundlePathError(`${path} is reserved`);
    }
    if (this.seenPaths.has(path)) {
      // Two entries with one name make the bundle unverifiable: the verifier
      // reads one file and compares it to two different hashes.
      throw new BundlePathError(`Duplicate bundle path: ${path}`);
    }

    const entry: BundleFileEntry = {
      path,
      sha256: sha256Hex(buffer),
      bytes: buffer.length,
      ...meta,
    };

    if (entry.integrity === 'mismatch') {
      this.warnings.push(path);
    }

    await this.append(path, buffer);
    this.seenPaths.add(path);
    this.entries.push(entry);
    return entry;
  }

  async addJson(
    path: string,
    value: unknown,
    meta: Omit<BundleFileEntry, 'path' | 'sha256' | 'bytes'>,
  ): Promise<BundleFileEntry> {
    const json = stableStringify(value, null, 2) ?? '{}';
    const buffer = Buffer.from(json, 'utf-8');
    // JSON is byte-stable across re-exports, so its content hash is its hash.
    return this.add(path, buffer, {
      contentSha256: sha256Hex(buffer),
      ...meta,
    });
  }

  async addText(
    path: string,
    text: string,
    meta: Omit<BundleFileEntry, 'path' | 'sha256' | 'bytes'>,
  ): Promise<BundleFileEntry> {
    return this.add(path, Buffer.from(text, 'utf-8'), meta);
  }

  get fileCount(): number {
    return this.entries.length;
  }

  get totalBytes(): number {
    return this.entries.reduce((sum, entry) => sum + entry.bytes, 0);
  }

  get integrityWarnings(): string[] {
    return [...this.warnings];
  }

  async finalize(options: FinalizeOptions): Promise<BuiltBundle> {
    const archive = await this.ensureOpen();
    const files = sortEntries(this.entries);
    const sha256Sums = renderSha256Sums(files);
    const bundleDigest = computeBundleDigest(files);

    const manifest: BundleManifest = {
      format: BUNDLE_FORMAT,
      formatVersion: BUNDLE_FORMAT_VERSION,
      spec: BUNDLE_SPEC_URL,
      bundleId: options.bundleId ?? generateBundleId(),
      createdAt: options.createdAt.toISOString(),
      generator: { product: 'Matproof', version: generatorVersion() },
      organization: options.organization,
      scope: {
        ...options.scope,
        fileCount: files.length,
        totalBytes: this.totalBytes,
        integrityWarnings:
          options.scope.integrityWarnings ?? this.integrityWarnings,
      },
      files,
      bundleDigest,
    };

    await this.append(SHA256SUMS_PATH, Buffer.from(sha256Sums, 'utf-8'));
    await this.append(
      MANIFEST_PATH,
      Buffer.from(stableStringify(manifest, null, 2) ?? '{}', 'utf-8'),
    );

    const signature = options.sign ? options.sign(bundleDigest) : null;
    if (signature) {
      await this.append(
        SIGNATURE_PATH,
        Buffer.from(stableStringify(signature, null, 2) ?? '{}', 'utf-8'),
      );
    }

    await archive.finalize();
    await this.closed;

    if (this.failure) {
      // Never hand back a bundle whose manifest might not match its contents.
      await this.dispose();
      throw this.failure;
    }

    const zipPath = this.zipPath as string;
    const { size } = await stat(zipPath);

    return {
      zipPath,
      zipBytes: size,
      manifest,
      signature,
      dispose: () => this.dispose(),
    };
  }

  /** Removes the temporary directory. Safe to call more than once. */
  async dispose(): Promise<void> {
    const dir = this.dir;
    this.dir = null;
    if (dir) {
      await rm(dir, { recursive: true, force: true }).catch(() => undefined);
    }
  }
}
