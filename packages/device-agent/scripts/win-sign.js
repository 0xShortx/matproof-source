/**
 * Custom Windows signing hook (Azure Trusted Signing).
 *
 * Why not electron-builder's built-in `azureSignOptions`: it builds the
 * Invoke-TrustedSigning command line by string concatenation and does not quote
 * the file path. Our product is "Matproof Device Agent", so the artefact is
 * "Matproof Device Agent.exe" — PowerShell then splits the -Files argument on
 * its spaces and SignTool is handed three nonexistent paths:
 *
 *   SignTool Error: File not found: ...\win-unpacked\Matproof
 *   Get-ChildItem : Cannot find path '...\device-agent\Device'
 *
 * This hook passes the path as a single argument, so the spaces survive.
 * electron-builder calls it once per file it wants signed.
 *
 * Auth comes from the Entra service principal in the environment
 * (AZURE_TENANT_ID / AZURE_CLIENT_ID / AZURE_CLIENT_SECRET); the TrustedSigning
 * PowerShell module picks those up itself.
 */
exports.default = async function sign(configuration) {
  const { execFileSync } = require('node:child_process');

  const file = configuration.path;
  const profile = process.env.AZURE_CODE_SIGNING_PROFILE;
  const account = process.env.AZURE_CODE_SIGNING_ACCOUNT || 'DM-Matproof';
  const endpoint =
    process.env.AZURE_CODE_SIGNING_ENDPOINT || 'https://neu.codesigning.azure.net/';

  if (!profile) {
    // Refuse rather than silently ship unsigned: an unsigned exe is
    // indistinguishable from a signed one until a user hits SmartScreen.
    throw new Error('AZURE_CODE_SIGNING_PROFILE is not set — refusing to skip signing');
  }

  // Single-quoted PowerShell literal; escape any embedded quote by doubling it.
  const ps = (s) => `'${String(s).replace(/'/g, "''")}'`;

  execFileSync(
    'powershell.exe',
    [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      `Invoke-TrustedSigning -Endpoint ${ps(endpoint)} ` +
        `-CodeSigningAccountName ${ps(account)} ` +
        `-CertificateProfileName ${ps(profile)} ` +
        `-Files ${ps(file)} ` +
        `-FileDigest SHA256 -TimestampRfc3161 'http://timestamp.acs.microsoft.com' ` +
        `-TimestampDigest SHA256`,
    ],
    { stdio: 'inherit' },
  );
};
