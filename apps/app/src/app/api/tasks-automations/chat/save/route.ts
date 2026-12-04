import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { z } from 'zod';

const bodySchema = z.object({
  automationId: z.string().min(1),
  messages: z.array(z.any()),
});

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
  }

  const { automationId, messages } = parsed.data;

  const automation = await db.evidenceAutomation.findFirst({
    where: { id: automationId },
    select: {
      id: true,
      task: { select: { organizationId: true } },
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

  await db.evidenceAutomation.update({
    where: { id: automation.id },
    data: { chatHistory: JSON.stringify(messages) },
  });

  return NextResponse.json({ success: true });
}
