const LOGO_DEV_TOKEN = process.env.NEXT_PUBLIC_LOGO_DEV_TOKEN || 'pk_AZatYxV5QDSfWpRDaBxzRQ';

export function getLogoDev(domain: string, options?: { format?: string; retina?: boolean }): string {
  const params = new URLSearchParams({ token: LOGO_DEV_TOKEN });
  if (options?.format) params.set('format', options.format);
  if (options?.retina) params.set('retina', 'true');
  return `https://img.logo.dev/${domain}?${params.toString()}`;
}
