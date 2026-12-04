import { auth } from '@/utils/auth';
import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { AVAILABLE_MODELS } from './model-catalog';

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return NextResponse.json({ models: AVAILABLE_MODELS });
}
