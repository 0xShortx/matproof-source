import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { headers } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const automationId = req.nextUrl.searchParams.get('automationId');
  const offset = Math.max(parseInt(req.nextUrl.searchParams.get('offset') ?? '0', 10), 0);
  const limit = Math.min(
    Math.max(parseInt(req.nextUrl.searchParams.get('limit') ?? '50', 10), 1),
    500,
  );

  if (!automationId) {
    return NextResponse.json({ error: 'Missing automationId' }, { status: 400 });
  }

  const automation = await db.evidenceAutomation.findFirst({
    where: { id: automationId },
    select: {
      chatHistory: true,
      task: {
        select: {
          organizationId: true,
        },
      },
    },
  });

  if (!automation) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const member = await db.member.findFirst({
    where: {
      organizationId: automation.task.organizationId,
      userId: session.user.id,
      deactivated: false,
    },
    select: { id: true },
  });
  if (!member) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let all: any[] = [];
  if (automation.chatHistory) {
    try {
      const parsed = JSON.parse(automation.chatHistory);
      if (Array.isArray(parsed)) all = parsed;
    } catch {
      all = [];
    }
  }

  const slice = all.slice(offset, offset + limit);
  return NextResponse.json({
    messages: slice,
    total: all.length,
    hasMore: offset + slice.length < all.length,
  });
}
