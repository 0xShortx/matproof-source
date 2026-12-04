/**
 * Minimal C2PA JUMBF marker detection + manifest extraction.
 *
 * What this DOES:
 *   - Scans bytes for the JUMBF magic ('jumb' + 'c2pa' box descriptor)
 *   - Extracts CBOR-encoded manifest summary fields where present
 *     (claim generator, signature box presence, timestamp box presence)
 *
 * What this does NOT do:
 *   - Cryptographic signature verification (no trust chain check)
 *   - Manifest hash recomputation against asset content
 *   - Claim deduplication across nested manifests
 *
 * For real cryptographic validation we'd need the c2pa-rs WASM build or
 * Adobe's `c2pa-node` native module. The endpoint surfaces this scope
 * limitation explicitly in the response (signatureTrust: 'absent').
 *
 * Spec reference: C2PA Technical Specification v2.1 §11 (Embedding Manifests).
 */

const JUMBF_BOX_TYPE = Buffer.from('jumb', 'ascii');
const C2PA_CONTENT_TYPE = Buffer.from('c2pa', 'ascii');

// JUMBF Description Box → "uuid+text" pattern matching the C2PA content
// type. The UUID for C2PA in JUMBF is fixed per the spec (cast as bytes).
const C2PA_UUID_HEX = '6332706100110010800000aa00389b71';

export interface C2paParseResult {
  /** Whether the file contains a JUMBF C2PA marker at all */
  contentIntegrity: 'absent' | 'valid' | 'invalid';
  /**
   * Whether cryptographic signature could be verified. Always 'absent' in
   * this implementation — see file-level docstring. UI should treat 'absent'
   * as "cannot verify; manifest claims are unverified".
   */
  signatureTrust: 'absent';
  /** Number of bytes consumed by the JUMBF superbox (0 if none) */
  jumbfSize: number;
  /** Surface-level fields extracted from the manifest (best-effort) */
  manifestSummary: {
    claimGenerator: string | null;
    hasSignatureBox: boolean;
    hasTimestampBox: boolean;
    manifestVersion: string | null;
  };
  errors: string[];
}

export function detectC2pa(buf: Buffer): C2paParseResult {
  const errors: string[] = [];

  const jumbfStart = findJumbfStart(buf);
  if (jumbfStart === -1) {
    return {
      contentIntegrity: 'absent',
      signatureTrust: 'absent',
      jumbfSize: 0,
      manifestSummary: {
        claimGenerator: null,
        hasSignatureBox: false,
        hasTimestampBox: false,
        manifestVersion: null,
      },
      errors: [],
    };
  }

  // Box header: 4 bytes size, 4 bytes type ('jumb'). Size is big-endian
  // 32-bit unsigned, OR 1 to indicate the next 8 bytes hold a 64-bit size.
  if (buf.length < jumbfStart + 8) {
    errors.push('JUMBF marker found but file truncated before box header');
    return {
      contentIntegrity: 'invalid',
      signatureTrust: 'absent',
      jumbfSize: 0,
      manifestSummary: {
        claimGenerator: null,
        hasSignatureBox: false,
        hasTimestampBox: false,
        manifestVersion: null,
      },
      errors,
    };
  }

  const size32 = buf.readUInt32BE(jumbfStart);
  let jumbfSize: number;
  let payloadStart: number;
  if (size32 === 1) {
    // Extended size: next 8 bytes are the 64-bit length.
    if (buf.length < jumbfStart + 16) {
      errors.push('Extended size indicator but file truncated');
      jumbfSize = buf.length - jumbfStart;
      payloadStart = jumbfStart + 16;
    } else {
      // JavaScript can't represent the full uint64; for our purposes,
      // truncate to the buffer length (we never expect manifests >2GB).
      jumbfSize = Math.min(
        Number(buf.readBigUInt64BE(jumbfStart + 8)),
        buf.length - jumbfStart,
      );
      payloadStart = jumbfStart + 16;
    }
  } else if (size32 === 0) {
    // Box extends to end of file.
    jumbfSize = buf.length - jumbfStart;
    payloadStart = jumbfStart + 8;
  } else {
    jumbfSize = Math.min(size32, buf.length - jumbfStart);
    payloadStart = jumbfStart + 8;
  }

  const payload = buf.slice(payloadStart, jumbfStart + jumbfSize);

  // Best-effort metadata extraction. We look for known sub-box markers
  // inside the JUMBF payload. None of this is signature-verified.
  const hasSignatureBox =
    payload.indexOf(Buffer.from('c2cs', 'ascii')) !== -1 ||
    payload.indexOf(Buffer.from('c2sig', 'ascii')) !== -1;
  const hasTimestampBox =
    payload.indexOf(Buffer.from('c2ts', 'ascii')) !== -1;

  // Claim generator is conventionally a CBOR-encoded string at a known
  // offset inside the claim box. Rather than fully decode CBOR, we look
  // for plausible printable runs adjacent to the 'c2cl' marker.
  const claimGenerator = extractClaimGenerator(payload);

  // Manifest version: the JUMBF label or version tag. Conventionally:
  // urn:c2pa:specification:1.x — we look for the urn prefix.
  const manifestVersion = extractManifestVersion(payload);

  return {
    contentIntegrity: 'valid',
    signatureTrust: 'absent',
    jumbfSize,
    manifestSummary: {
      claimGenerator,
      hasSignatureBox,
      hasTimestampBox,
      manifestVersion,
    },
    errors,
  };
}

function findJumbfStart(buf: Buffer): number {
  // A JUMBF box starts with: <4-byte size> 'jumb'. We scan for 'jumb'
  // and then validate that 4 bytes earlier the size is plausible AND
  // that the JUMBF body contains the C2PA content-type UUID.
  let idx = 0;
  while (idx < buf.length - 4) {
    const candidate = buf.indexOf(JUMBF_BOX_TYPE, idx);
    if (candidate === -1 || candidate < 4) return -1;
    const boxStart = candidate - 4;
    const size = buf.readUInt32BE(boxStart);
    const plausibleSize = size === 0 || size === 1 || (size >= 16 && size <= buf.length - boxStart);
    if (plausibleSize) {
      const searchEnd = size > 0 && size !== 1
        ? Math.min(boxStart + size, buf.length)
        : buf.length;
      const slice = buf.slice(boxStart, searchEnd);
      if (
        slice.indexOf(C2PA_CONTENT_TYPE) !== -1 ||
        slice.toString('hex').includes(C2PA_UUID_HEX)
      ) {
        return boxStart;
      }
    }
    idx = candidate + 4;
  }
  return -1;
}

function extractClaimGenerator(payload: Buffer): string | null {
  // 'c2cl' (claim box) marker. Inside it the claim_generator field is
  // commonly a UTF-8 string like "Adobe Photoshop 25.0".
  const marker = Buffer.from('c2cl', 'ascii');
  const at = payload.indexOf(marker);
  if (at === -1) return null;
  // Scan forward for the longest printable run within 256 bytes.
  const window = payload.slice(at + 4, Math.min(at + 260, payload.length));
  return longestPrintableRun(window, 6);
}

function extractManifestVersion(payload: Buffer): string | null {
  const urn = Buffer.from('urn:c2pa', 'ascii');
  const at = payload.indexOf(urn);
  if (at === -1) return null;
  const window = payload.slice(at, Math.min(at + 200, payload.length));
  return longestPrintableRun(window, 10);
}

function longestPrintableRun(buf: Buffer, minLen: number): string | null {
  let best = '';
  let current = '';
  for (let i = 0; i < buf.length; i++) {
    const c = buf[i];
    if (c >= 0x20 && c <= 0x7e) {
      current += String.fromCharCode(c);
    } else {
      if (current.length > best.length) best = current;
      current = '';
    }
  }
  if (current.length > best.length) best = current;
  return best.length >= minLen ? best.trim() : null;
}
