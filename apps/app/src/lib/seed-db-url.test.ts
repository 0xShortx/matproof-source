import { describe, expect, it } from 'vitest';
import { stripSslMode } from '../../../../packages/db/prisma/seed/db-url';

/**
 * Regression cover for the corruption that broke every seed script run against
 * Neon. The old implementation was
 * `url.replace(/[?&]sslmode=[^&]+/, '')`.
 */
describe('stripSslMode', () => {
  it('removes sslmode when it is the only parameter', () => {
    expect(stripSslMode('postgresql://u:p@host/neondb?sslmode=require')).toBe(
      'postgresql://u:p@host/neondb',
    );
  });

  it('keeps the database name intact when a parameter follows sslmode', () => {
    // The regex version produced ".../neondb&channel_binding=require", making
    // the database name "neondb&channel_binding=require" and failing with
    // P1003 DatabaseDoesNotExist. Neon always hands out this shape.
    const out = stripSslMode(
      'postgresql://u:p@host/neondb?sslmode=require&channel_binding=require',
    );
    expect(out).toBe('postgresql://u:p@host/neondb?channel_binding=require');
    expect(new URL(out).pathname).toBe('/neondb');
    expect(out).not.toContain('neondb&');
  });

  it('removes sslmode from the middle of a parameter list', () => {
    expect(stripSslMode('postgresql://u:p@host/db?application_name=x&sslmode=require&pool=5')).toBe(
      'postgresql://u:p@host/db?application_name=x&pool=5',
    );
  });

  it('leaves a url without sslmode unchanged in its meaningful parts', () => {
    const out = stripSslMode('postgresql://u:p@host/db?channel_binding=require');
    expect(new URL(out).pathname).toBe('/db');
    expect(new URL(out).searchParams.get('channel_binding')).toBe('require');
  });

  it('hands back an unparseable value rather than throwing', () => {
    expect(stripSslMode('not a url')).toBe('not a url');
  });
});
