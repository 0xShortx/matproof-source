import { headers } from 'next/headers';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333';
const AUTH_URL = process.env.NEXT_PUBLIC_BETTER_AUTH_URL || 'http://localhost:3000';
const BASE_PATH = `${API_URL}/v1/framework-editor`;

/**
 * Get a JWT from Better Auth using the session cookies.
 * Calls get-session which returns the set-auth-jwt header.
 */
async function getJwtFromSession(cookieHeader: string): Promise<string | null> {
  try {
    const res = await fetch(`${AUTH_URL}/api/auth/get-session`, {
      method: 'GET',
      headers: {
        Cookie: cookieHeader,
        'Content-Type': 'application/json',
      },
      cache: 'no-store',
    });

    if (!res.ok) return null;

    // Better Auth's JWT plugin sets this header on session responses
    return res.headers.get('set-auth-jwt');
  } catch {
    return null;
  }
}

export async function serverApi<T>(path: string): Promise<T> {
  const headerStore = await headers();
  const cookieHeader = headerStore.get('cookie');

  const requestHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (cookieHeader) {
    requestHeaders['Cookie'] = cookieHeader;

    // If no matproof-jwt cookie present, get a JWT from Better Auth
    if (!cookieHeader.includes('matproof-jwt=')) {
      const jwt = await getJwtFromSession(cookieHeader);
      if (jwt) {
        requestHeaders['Authorization'] = `Bearer ${jwt}`;
      }
    }
  }

  const res = await fetch(`${BASE_PATH}${path}`, {
    headers: requestHeaders,
    cache: 'no-store',
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `API error: ${res.status}`);
  }

  return res.json();
}
