import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { tasks } from '@trigger.dev/sdk';
import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import type { executeAutomationScript } from '@/jobs/tasks/automation/execute-script';

const bodySchema = z.object({
  automationId: z.string().min(1),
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

  const { automationId } = parsed.data;

  const automation = await db.evidenceAutomation.findFirst({
    where: { id: automationId },
    select: {
      id: true,
      taskId: true,
      task: { select: { organizationId: true } },
    },
  });
  if (!automation) {
    return NextResponse.json({ error: 'Automation not found' }, { status: 404 });
  }

  const orgId = automation.task.organizationId;
  const member = await db.member.findFirst({
    where: { organizationId: orgId, userId: session.user.id, deactivated: false },
    select: { id: true },
  });
  if (!member) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const run = await db.evidenceAutomationRun.create({
    data: {
      evidenceAutomationId: automation.id,
      taskId: automation.taskId,
      status: 'pending',
      triggeredBy: 'manual',
    },
    select: { id: true },
  });

  try {
    const handle = await tasks.trigger<typeof executeAutomationScript>(
      'execute-automation-script',
      {
        orgId,
        taskId: automation.taskId,
        automationId: automation.id,
        runId: run.id,
      },
    );
    return NextResponse.json({
      success: true,
      runId: handle.id,
      automationRunId: run.id,
    });
  } catch (error) {
    console.error('[tasks-automations/trigger/execute] Failed:', error);
    await db.evidenceAutomationRun
      .update({
        where: { id: run.id },
        data: {
          status: 'failed',
          error: error instanceof Error ? error.message : 'Failed to enqueue task',
        },
      })
      .catch(() => {});
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to enqueue task',
      },
      { status: 500 },
    );
  }
}
