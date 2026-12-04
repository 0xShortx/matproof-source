import { db } from '@db/server';
import type { UnifiedFinding } from '../types';

const STATUS_MAP = {
  open: 'open',
  ready_for_review: 'in_progress',
  needs_revision: 'in_progress',
  closed: 'resolved',
} as const;

export async function getAuditFindings(orgId: string): Promise<UnifiedFinding[]> {
  const findings = await db.finding.findMany({
    where: { organizationId: orgId },
    orderBy: { createdAt: 'desc' },
    take: 500,
  });

  if (findings.length === 0) return [];

  const taskIds = Array.from(
    new Set(findings.map((f) => f.taskId).filter((id): id is string => !!id)),
  );
  const memberIds = Array.from(new Set(findings.map((f) => f.createdById)));

  const [tasks, members] = await Promise.all([
    taskIds.length
      ? db.task.findMany({
          where: { id: { in: taskIds } },
          select: { id: true, title: true },
        })
      : Promise.resolve([]),
    memberIds.length
      ? db.member.findMany({
          where: { id: { in: memberIds } },
          select: { id: true, user: { select: { name: true, email: true } } },
        })
      : Promise.resolve([]),
  ]);

  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const memberById = new Map(members.map((m) => [m.id, m]));

  return findings.map((f) => {
    const task = f.taskId ? taskById.get(f.taskId) : undefined;
    const member = memberById.get(f.createdById);
    const ownerName = member?.user?.name ?? member?.user?.email ?? undefined;
    const entityLabel = task?.title ?? 'Audit finding';
    const entityId = task?.id ?? f.id;
    return {
      id: `audit:${f.id}`,
      source: 'audit',
      title: f.content.length > 80 ? `${f.content.slice(0, 77)}...` : f.content,
      description: f.revisionNote ?? undefined,
      severity: f.severity,
      status: STATUS_MAP[f.status],
      entityType: 'Task',
      entityId,
      entityLabel,
      createdAt: f.createdAt,
      ownerName,
      detailHref: task?.id ? `/tasks/${task.id}` : `/audit-trail`,
    };
  });
}
