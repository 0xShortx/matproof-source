import { BUNDLE_SPEC_URL } from './bundle-manifest.types';

/**
 * Offline verifier shipped inside every bundle.
 *
 * It uses `sha256sum` or `shasum` only. No Python, no Node, no network. That
 * matters: an auditor must be able to check the bundle on a locked-down
 * machine, years from now, without trusting anything we host.
 */
export const VERIFY_SCRIPT = `#!/bin/sh
# Verify a Matproof Sealed Evidence Bundle.
# Usage: sh verify.sh
# Exit code 0 means every file matches. Anything else means do not trust it.
set -e
cd "$(dirname "$0")"

if command -v sha256sum >/dev/null 2>&1; then
  SUM="sha256sum"
elif command -v shasum >/dev/null 2>&1; then
  SUM="shasum -a 256"
else
  echo "ERROR: neither sha256sum nor shasum found." >&2
  exit 2
fi

echo "Step 1 of 2: check every file against SHA256SUMS"
$SUM -c SHA256SUMS
echo ""

echo "Step 2 of 2: compute the bundle digest"
DIGEST=$($SUM SHA256SUMS | cut -d' ' -f1)
echo "  computed : sha256:$DIGEST"
echo "  manifest : (compare with \\"bundleDigest\\" in manifest.json)"
grep -o '"bundleDigest"[^,]*' manifest.json || true
echo ""
echo "OK. Every file matches the list it was exported with."
`;

export function renderReadme(params: {
  organizationName: string;
  createdAt: Date;
  bundleId: string;
}): string {
  return `SEALED EVIDENCE BUNDLE
======================

Organisation : ${params.organizationName}
Created      : ${params.createdAt.toISOString()}
Bundle ID    : ${params.bundleId}
Format       : sealed-evidence-bundle/v1
Specification: ${BUNDLE_SPEC_URL}


WHAT THIS IS
------------
A ZIP file with compliance evidence and a list of cryptographic hashes.
The hashes let you prove that nobody changed the files after the export.


HOW TO VERIFY IT
----------------
1. Unpack the ZIP.
2. Run:  sh verify.sh
   The script only uses sha256sum or shasum. It needs no network.

You can also do it by hand:

   sha256sum -c SHA256SUMS     # every file still matches its hash
   sha256sum SHA256SUMS        # this value is the bundle digest

Compare that value with "bundleDigest" in manifest.json. They must match.


WHO ISSUED IT
-------------
signature.json holds an Ed25519 signature over the bundle digest.
The matching public key is published at the URL in that file.
Check the key ID and the validity dates before you trust a signature.

You can also confirm that Matproof issued this bundle. Send only the
bundle digest to:

   https://matproof.com/verify

We never need the files themselves.


WHAT IS INSIDE
--------------
manifest.json   The file list, hashes, scope, and the bundle digest.
SHA256SUMS      The same list in sha256sum format.
signature.json  The issuer signature over the bundle digest.
artifacts/      Evidence files as uploaded.
reports/        PDF reports generated from stored records.
data/           The same records as JSON.


WHAT THIS IS NOT
----------------
This is not a qualified electronic signature and not a qualified
timestamp under eIDAS. Matproof is not a trust service provider.
It is an issuer signature: it shows that Matproof produced this bundle
at the stated time, and that the files have not changed since.

Read "scope" in manifest.json before you draw conclusions:

 - "redacted": true means we removed secrets from the JSON payloads.
 - "heldRuns" counts automated checks that returned no usable result.
   A held run is not a pass and not a failure. It is missing evidence.
 - "integrityWarnings" lists files whose stored hash did not match the
   exported bytes. We keep those files in the bundle on purpose so that
   you can see the problem.
`;
}
