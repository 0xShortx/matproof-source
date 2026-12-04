import { db } from '@db/server';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

// Public health endpoint. Returns `{status:ok}` when the DB is reachable,
// 503 otherwise. Nothing else — probes that confirm tech stack / user count /
// env-var presence help attackers and leak business info.
export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: 'ok' });
  } catch {
    return NextResponse.json({ status: 'error' }, { status: 503 });
  }
}
