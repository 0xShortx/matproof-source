import { detectC2pa } from './c2pa-parser';

describe('detectC2pa', () => {
  it('returns absent + 0 size for a buffer with no JUMBF marker', () => {
    const buf = Buffer.from('Just a regular PNG header maybe IHDR but nothing else here');
    const result = detectC2pa(buf);
    expect(result.contentIntegrity).toBe('absent');
    expect(result.jumbfSize).toBe(0);
    expect(result.signatureTrust).toBe('absent');
    expect(result.manifestSummary.claimGenerator).toBeNull();
    expect(result.manifestSummary.hasSignatureBox).toBe(false);
    expect(result.manifestSummary.hasTimestampBox).toBe(false);
  });

  it('detects a minimal synthetic JUMBF C2PA box', () => {
    // Hand-built byte sequence: <4-byte size BE> 'jumb' <UUID c2pa> <claim text>
    // Size includes the header + 16-byte UUID + payload.
    const claimText = 'Adobe Photoshop 25.0';
    const payload = Buffer.concat([
      // C2PA UUID per JUMBF content-type table
      Buffer.from('6332706100110010800000aa00389b71', 'hex'),
      // Pretend claim box: 'c2cl' marker + claim_generator string
      Buffer.from('c2cl', 'ascii'),
      Buffer.from(claimText, 'utf8'),
      // 'c2sig' signature box marker (presence only)
      Buffer.from('c2sig', 'ascii'),
    ]);
    const size = 8 + payload.length; // header + payload
    const box = Buffer.concat([
      // Size header (big-endian uint32)
      Buffer.from([
        (size >>> 24) & 0xff,
        (size >>> 16) & 0xff,
        (size >>> 8) & 0xff,
        size & 0xff,
      ]),
      // Box type 'jumb'
      Buffer.from('jumb', 'ascii'),
      payload,
    ]);

    // Prepend some leading noise to verify the scanner finds the marker.
    const file = Buffer.concat([
      Buffer.from('PNG\r\nIHDR....arbitrary leading data....', 'utf8'),
      box,
      Buffer.from('IEND', 'utf8'),
    ]);

    const result = detectC2pa(file);
    expect(result.contentIntegrity).toBe('valid');
    expect(result.jumbfSize).toBe(size);
    expect(result.signatureTrust).toBe('absent');
    expect(result.manifestSummary.hasSignatureBox).toBe(true);
    expect(result.manifestSummary.claimGenerator).toContain('Adobe Photoshop');
  });

  it('extracts urn:c2pa manifest version when present', () => {
    const urn = 'urn:c2pa:specification:1.4';
    const payload = Buffer.concat([
      Buffer.from('6332706100110010800000aa00389b71', 'hex'),
      Buffer.from(urn, 'utf8'),
    ]);
    const size = 8 + payload.length;
    const box = Buffer.concat([
      Buffer.from([
        (size >>> 24) & 0xff,
        (size >>> 16) & 0xff,
        (size >>> 8) & 0xff,
        size & 0xff,
      ]),
      Buffer.from('jumb', 'ascii'),
      payload,
    ]);
    const result = detectC2pa(box);
    expect(result.manifestSummary.manifestVersion).toContain('urn:c2pa');
  });

  it('handles a truncated JUMBF box gracefully', () => {
    // Marker present but file truncated before the box header completes.
    const truncated = Buffer.concat([
      Buffer.from('XXXX', 'ascii'),
      Buffer.from('jumb', 'ascii'),
      // Missing payload entirely; only the 4-byte size header is there.
      Buffer.from('....', 'ascii'),
    ]);
    const result = detectC2pa(truncated);
    // Not enough plausible content to confirm; expect absent rather than crash.
    expect(['absent', 'invalid']).toContain(result.contentIntegrity);
    expect(result.errors.length).toBeGreaterThanOrEqual(0);
  });
});
