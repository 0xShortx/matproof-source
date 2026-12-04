import axios from 'axios';

const ALLOWED_HOSTS = [
  'api.matproof.com',
  'app.matproof.com',
  'portal.matproof.com',
  'localhost',
];

export async function fetcher(url: string) {
  // Validate URL to prevent SSRF
  const parsed = new URL(url, process.env.NEXT_PUBLIC_APP_URL || 'https://app.matproof.com');
  if (!ALLOWED_HOSTS.some((host) => parsed.hostname === host || parsed.hostname.endsWith(`.${host}`))) {
    throw new Error(`Fetcher blocked: disallowed host "${parsed.hostname}"`);
  }

  try {
    const response = await axios.get(parsed.toString());
    return response.data;
  } catch (error) {
    throw new Error('Failed to fetch data');
  }
}
