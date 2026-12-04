'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useMemo } from 'react';

import type { Member, Task, User } from '@db';
import { Checkbox } from '@matproof/ui/checkbox';
import Image from 'next/image';
import { AutomationIndicator } from './AutomationIndicator';
import { TaskStatusSelector } from './TaskStatusSelector';

interface ModernTaskListItemProps {
  task: Task & {
    controls?: { id: string; name: string }[];
    evidenceAutomations?: Array<{
      id: string;
      isEnabled: boolean;
      name: string;
      runs?: Array<{
        status: string;
        success: boolean | null;
        evaluationStatus: string | null;
        createdAt: Date;
        triggeredBy: string;
        runDuration: number | null;
      }>;
    }>;
  };
  members: (Member & { user: User })[];
  onClick: (taskId: string) => void;
  selectable?: boolean;
  selected?: boolean;
  onSelectChange?: (taskId: string, checked: boolean) => void;
}

export function ModernTaskListItem({
  task,
  members,
  onClick,
  selectable = false,
  selected = false,
  onSelectChange,
}: ModernTaskListItemProps) {
  const t = useTranslations('tasks');
  const te = useTranslations('evidence');
  const format = useFormatter();
  const member = useMemo(() => {
    if (!task.assigneeId) return null;
    return members.find((m) => m.id === task.assigneeId) ?? null;
  }, [members, task.assigneeId]);
  const isNotRelevant = task.status === 'not_relevant';
  const isClosed = task.status === 'done' || isNotRelevant;

  // The list could already filter and sort by due date, but never showed one:
  // the row carried a title, a description and an avatar, so "which tasks are
  // late, and who owns them" was a question you could ask the filters and not
  // read off the answer. `reviewDate` is the field those filters use.
  const due = task.reviewDate ? new Date(task.reviewDate) : null;
  const isOverdue = useMemo(() => {
    if (!due || isClosed) return false;
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return due.getTime() < startOfToday.getTime();
  }, [due, isClosed]);

  const containerClasses = [
    'group relative flex items-center gap-4 p-4 transition-colors cursor-pointer',
    isNotRelevant
      ? 'opacity-50 bg-muted/50 backdrop-blur-md hover:bg-muted/60'
      : 'hover:bg-muted/30',
    selected ? 'bg-primary/5 ring-1 ring-primary/30' : '',
  ].join(' ');

  return (
    <div
      className={containerClasses}
      onClick={() => {
        if (selectable) {
          onSelectChange?.(task.id, !selected);
        } else {
          onClick(task.id);
        }
      }}
    >
      {isNotRelevant && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="text-sm font-bold uppercase tracking-[0.15em] text-muted-foreground">
            {t('notRelevant')}
          </span>
        </div>
      )}
      {selectable ? (
        <div
          className="flex shrink-0 items-center"
          onClick={(e) => {
            e.stopPropagation();
          }}
        >
          <Checkbox
            checked={selected}
            onCheckedChange={(checked) => {
              onSelectChange?.(task.id, Boolean(checked));
            }}
            aria-label={t('selectTask', { title: task.title })}
          />
        </div>
      ) : null}
      <div
        className="flex shrink-0 items-center"
        onClick={(e) => e.stopPropagation()}
      >
        <TaskStatusSelector task={task} />
      </div>
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <div className={`text-sm font-semibold ${isNotRelevant ? 'text-muted-foreground' : 'text-foreground'}`}>
              {task.title}
            </div>
            <AutomationIndicator
              automations={task.evidenceAutomations}
              variant="inline"
            />
          </div>
          {task.description && (
            <div className={`mt-0.5 line-clamp-1 text-xs ${isNotRelevant ? 'text-muted-foreground/60' : 'text-muted-foreground'}`}>
              {task.description}
            </div>
          )}
        </div>
        {due && (
          <div className="hidden shrink-0 items-center sm:flex">
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                isOverdue
                  ? 'bg-destructive/10 text-destructive'
                  : 'bg-muted text-muted-foreground'
              }`}
              title={te('sortDueDate')}
            >
              {isOverdue ? `${te('dueOverdue')} · ` : ''}
              {format.dateTime(due, { day: '2-digit', month: 'short', year: 'numeric' })}
            </span>
          </div>
        )}
        {member && (
          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden max-w-[160px] truncate text-xs text-muted-foreground lg:inline">
              {member.user?.name ?? member.user?.email}
            </span>
            <div className="bg-muted flex h-8 w-8 items-center justify-center overflow-hidden rounded-full border border-border">
              {member.user?.image ? (
                <Image
                  src={member.user.image}
                  alt={member.user.name ?? 'Assignee'}
                  width={32}
                  height={32}
                  className="object-cover"
                  unoptimized
                />
              ) : (
                <span className="text-muted-foreground text-xs font-medium">
                  {member.user?.name?.charAt(0) ?? '?'}
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}