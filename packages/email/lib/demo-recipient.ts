/**
 * Demo sandbox users and their fake team members get addresses on this
 * domain. `.invalid` is reserved by RFC 2606, so nothing at this domain can
 * ever receive mail, and nobody can sign in to one of these accounts by
 * magic link or OAuth. The sandbox flow mints their sessions server-side.
 *
 * Both `sendEmail` implementations (this package and apps/api/src/email)
 * drop any message whose recipients are all on this domain, so a demo
 * sandbox can never send outbound email, whatever code path tries.
 */
export const DEMO_SANDBOX_EMAIL_DOMAIN = 'demo.matproof.invalid';

export function isDemoSandboxEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase().endsWith(`@${DEMO_SANDBOX_EMAIL_DOMAIN}`);
}

/** True when every recipient in `to` (and `cc`, if given) is a demo address. */
export function isDemoOnlyRecipientList(
  to: string | string[] | null | undefined,
  cc?: string | string[] | null,
): boolean {
  const list = [to, cc]
    .flatMap((v) => (Array.isArray(v) ? v : v ? v.split(',') : []))
    .map((v) => v.trim())
    .filter(Boolean);
  return list.length > 0 && list.every((addr) => isDemoSandboxEmail(addr));
}
