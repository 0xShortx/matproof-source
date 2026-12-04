import { auth } from '@/utils/auth';
import { runs } from '@trigger.dev/sdk';
import { headers } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ runId: string }> },
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { runId } = await params;
    const run = await runs.retrieve(runId);
    if (!run) {
      return NextResponse.json({ error: 'Run not found' }, { status: 404 });
    }

    return NextResponse.json({
      id: run.id,
      status: run.status,
      output: run.output,
      error: run.error,
      createdAt: run.createdAt,
      isCompleted: run.isCompleted,
    });
  } catch (error) {
    console.error('[tasks-automations/runs] Error fetching run status:', error);
    return NextResponse.json({ error: 'Failed to fetch run status' }, { status: 500 });
  }
}
