'use client';

import { useOrganizationMembers } from '@/hooks/use-organization-members';
import { useTaskAttachments } from '@/hooks/use-tasks-api';
import { Avatar, AvatarFallback, AvatarImage } from '@matproof/ui/avatar';
import { Badge } from '@matproof/ui/badge';
import { Button } from '@matproof/ui/button';
import type { Departments, Member, Task, TaskFrequency, TaskStatus, User } from '@db';
import { format } from 'date-fns';
import { AlertTriangle } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';
import { useParams } from 'next/navigation';
import { toast } from 'sonner';
import { TaskStatusIndicator } from '../../components/TaskStatusIndicator';
import { useTask } from '../hooks/use-task';
import { PropertySelector } from './PropertySelector';
import { DEPARTMENT_COLORS, taskDepartments, taskFrequencies, taskStatuses } from './constants';

interface TaskPropertiesSidebarProps {
  handleUpdateTask: (
    data: Partial<Pick<Task, 'status' | 'assigneeId' | 'frequency' | 'department' | 'reviewDate'>>,
  ) => void;
}

export function TaskPropertiesSidebar({ handleUpdateTask }: TaskPropertiesSidebarProps) {
  const t = useTranslations('evidence');
  const tc = useTranslations('common');
  const { orgId } = useParams<{ orgId: string }>();
  const { task, isLoading } = useTask();
  const { members } = useOrganizationMembers();
  const { data: attachmentsResponse } = useTaskAttachments(task?.id ?? null);
  const attachments = attachmentsResponse?.data;

  const assignedMember =
    !task?.assigneeId || !members ? null : members.find((m) => m.id === task.assigneeId);

  if (isLoading) return <div>{tc('loading')}</div>;
  if (!task) return null;

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">{t('properties')}</h3>

      <div className="space-y-3">
        {/* Status Selector */}
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">{tc('status')}</span>
          <PropertySelector<TaskStatus>
            value={task.status}
            options={taskStatuses}
            getKey={(status) => status}
            renderOption={(status) => (
              <div className="flex items-center gap-2">
                <TaskStatusIndicator status={status} />
                <span className="capitalize">{status.replace('_', ' ')}</span>
              </div>
            )}
            onSelect={(selectedStatus) => {
              if (
                selectedStatus === 'done' &&
                task.status !== 'done' &&
                task.requiresEvidence &&
                (!attachments || attachments.length === 0)
              ) {
                toast.error(
                  'This task requires evidence before it can be marked as done. Please upload at least one document below.',
                );
                return;
              }
              handleUpdateTask({
                status: selectedStatus as TaskStatus,
                reviewDate: selectedStatus === 'done' ? new Date() : task.reviewDate,
              });
            }}
            trigger={
              <Button
                variant="ghost"
                className="hover:bg-muted data-[state=open]:bg-muted flex h-auto w-auto items-center gap-2 px-2 py-0.5 font-medium capitalize transition-colors cursor-pointer"
              >
                <TaskStatusIndicator status={task.status} />
                {task.status.replace('_', ' ')}
              </Button>
            }
            searchPlaceholder={t('changeStatusPlaceholder')}
            emptyText={t('noStatusFound')}
            contentWidth="w-48"
          />
        </div>

        {/* Evidence Requirement Indicator */}
        {task.requiresEvidence && (
          <div className="flex items-start gap-2 rounded-md border border-warning/30 bg-warning/10 p-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning-foreground" />
            <div className="text-xs text-warning-foreground">
              <p className="font-medium">Evidence required</p>
              <p className="mt-0.5">Upload at least one document before marking this task as done.</p>
            </div>
          </div>
        )}

        {/* Assignee Selector */}
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">{t('assignee')}</span>
          <PropertySelector<Member & { user: User }>
            value={task.assigneeId}
            options={members ?? []}
            getKey={(member) => member.id}
            getSearchValue={(member) => `${member.user?.name || ''} ${member.user?.email || ''}`.trim() || member.id}
            renderOption={(member) => (
              <div className="flex items-center gap-2 w-full">
                <Avatar className="h-5 w-5 shrink-0">
                  {member.user?.image && (
                    <AvatarImage src={member.user.image} alt={member.user.name ?? member.user.email ?? ''} />
                  )}
                  <AvatarFallback>
                    {member.user?.name?.charAt(0) ?? member.user?.email?.charAt(0)?.toUpperCase() ?? '?'}
                  </AvatarFallback>
                </Avatar>
                <span className="truncate">{member.user.name || member.user.email}</span>
              </div>
            )}
            onSelect={(selectedAssigneeId) => {
              handleUpdateTask({
                assigneeId: selectedAssigneeId === null ? null : selectedAssigneeId,
              });
            }}
            trigger={
              <Button
                variant="ghost"
                className="hover:bg-muted data-[state=open]:bg-muted flex h-auto w-auto items-center justify-end gap-1.5 px-2 py-0.5 transition-colors cursor-pointer"
                disabled={members?.length === 0}
              >
                {assignedMember ? (
                  <>
                    <Avatar className="h-4 w-4">
                      {assignedMember.user?.image && (
                        <AvatarImage
                          src={assignedMember.user.image}
                          alt={assignedMember.user.name ?? assignedMember.user.email ?? ''}
                        />
                      )}
                      <AvatarFallback className="text-[10px]">
                        {assignedMember.user?.name?.charAt(0) ?? assignedMember.user?.email?.charAt(0)?.toUpperCase() ?? '?'}
                      </AvatarFallback>
                    </Avatar>
                    <span className="font-medium">{assignedMember.user.name || assignedMember.user.email}</span>
                  </>
                ) : (
                  <span className="font-medium">{t('unassigned')}</span>
                )}
              </Button>
            }
            searchPlaceholder={t('changeAssigneePlaceholder')}
            emptyText={t('noMemberFound')}
            contentWidth="w-64"
            disabled={members?.length === 0}
            allowUnassign={true} // Enable unassign option
            showCheck={false} // Hide check icon for assignee selector
          />
        </div>

        {/* Frequency Selector */}
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">{t('frequency')}</span>
          <PropertySelector<TaskFrequency>
            value={task.frequency}
            options={taskFrequencies}
            getKey={(freq) => freq}
            renderOption={(freq) => <span className="capitalize">{freq.replace('_', ' ')}</span>}
            onSelect={(selectedFreq) => {
              // Pass null directly if 'None' (unassign) was selected
              handleUpdateTask({
                frequency: selectedFreq === null ? null : (selectedFreq as TaskFrequency),
              });
            }}
            trigger={
              <Button
                variant="ghost"
                className="hover:bg-muted data-[state=open]:bg-muted h-auto w-auto px-2 py-0.5 font-medium capitalize transition-colors cursor-pointer"
              >
                {task.frequency ? task.frequency.replace('_', ' ') : tc('none')}
              </Button>
            }
            searchPlaceholder={t('changeFrequencyPlaceholder')}
            emptyText={t('noFrequencyFound')}
            contentWidth="w-48"
            allowUnassign={true}
            unassignLabel={tc('none')}
          />
        </div>

        {/* Department Selector */}
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">{t('department')}</span>
          <PropertySelector<Departments>
            value={task.department ?? 'none'}
            options={taskDepartments}
            getKey={(dept) => dept}
            renderOption={(dept) => {
              if (dept === 'none') {
                // Render 'none' as plain text
                return <span className="text-muted-foreground">{tc('none')}</span>;
              }
              // Render other departments as colored badges
              const mainColor = DEPARTMENT_COLORS[dept] ?? DEPARTMENT_COLORS.none;
              const lightBgColor = `${mainColor}1A`; // Add opacity for lighter background
              return (
                <Badge
                  className="border-l-2 px-1.5 py-0 text-xs font-normal uppercase"
                  style={{
                    backgroundColor: lightBgColor,
                    color: mainColor,
                    borderLeftColor: mainColor,
                  }}
                >
                  {dept}
                </Badge>
              );
            }}
            onSelect={(selectedDept) => {
              handleUpdateTask({
                department: selectedDept as Departments,
              });
            }}
            trigger={
              <Button
                variant="ghost"
                className="flex h-auto w-auto items-center justify-end gap-1.5 px-2 py-0.5 hover:bg-muted data-[state=open]:bg-muted transition-colors cursor-pointer"
              >
                {(() => {
                  const currentDept = task.department ?? 'none';
                  if (currentDept === 'none') {
                    // Render 'None' as plain text for the trigger
                    return <span className="font-medium">{tc('none')}</span>;
                  }
                  // Render other departments as colored badges
                  const mainColor = DEPARTMENT_COLORS[currentDept] ?? DEPARTMENT_COLORS.none; // Fallback
                  const lightBgColor = `${mainColor}1A`; // Add opacity
                  return (
                    <Badge
                      className="border-l-2 px-1.5 py-0 text-xs font-normal uppercase"
                      style={{
                        backgroundColor: lightBgColor,
                        color: mainColor,
                        borderLeftColor: mainColor,
                      }}
                    >
                      {currentDept}
                    </Badge>
                  );
                })()}
              </Button>
            }
            searchPlaceholder={t('changeDepartmentPlaceholder')}
            emptyText={t('noDepartmentFound')}
            contentWidth="w-48"
          />
        </div>

        {/* Control */}
        {task.controls && task.controls.length > 0 && (
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">{t('control')}</span>
            <div className="flex flex-col items-end gap-1">
              {task.controls.map((control) => (
                <Link
                  key={control.id}
                  href={`/${orgId}/controls/${control.id}`}
                  className="inline-flex items-center px-2 py-1 text-xs bg-muted rounded hover:bg-muted/80 transition-colors max-w-[200px] truncate"
                  title={control.name}
                >
                  {control.name}
                </Link>
              ))}
            </div>
          </div>
        )}
        {/* Review Date Selector */}
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">{t('reviewDate')}</span>
          <div className="flex items-center gap-2">
            {task.reviewDate ? (
              <span className="text-sm font-medium">
                {format(new Date(task.reviewDate), 'M/d/yyyy')}
              </span>
            ) : (
              <span className="text-sm px-2 font-medium">{tc('none')}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
