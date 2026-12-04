import { headers } from 'next/headers';
import { auth } from './auth';

export function formatEnumValue(value: string | null | undefined): string {
  if (!value) return '';
  return value
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

const ALLOWED_DOMAINS = (process.env.ALLOWED_ADMIN_DOMAINS || 'matproof.com,example.com').split(',').map(d => d.trim());

export function isInternalUser(email: string): boolean {
  const parts = email.split('@');
  return parts.length === 2 && ALLOWED_DOMAINS.includes(parts[1]);
}

export async function isAuthorized(): Promise<boolean> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) return false;

  return isInternalUser(session.user.email);
}
