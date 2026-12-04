'use client';

import { updateTaskViewPreference } from '@/actions/tasks';
import type { Member, Task, User } from '@db';
import { HStack, Stack, Text } from '@matproof/ui';
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@matproof/ui';

import { Check, Circle, FolderTree, List, Search, XCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useParams } from 'next/navigation';
import { useQueryState } from 'nuqs';
import { useEffect, useMemo, useState } from 'react';
import { ModernTaskList } from './ModernTaskList';
import { TasksByCategory } from './TasksByCategory';

const statuses = [
  { id: 'todo', labelKey: 'statusTodo', icon: Circle, color: 'text-muted-foreground' },
  { id: 'in_progress', labelKey: 'statusInProgress', icon: Circle, color: 'text-warning-foreground' },
  { id: 'done', labelKey: 'statusDone', icon: Check, color: 'text-primary' },
  { id: 'failed', labelKey: 'statusFailed', icon: XCircle, color: 'text-destructive' },
  { id: 'not_relevant', labelKey: 'statusNotRelevant', icon: Circle, color: 'text-muted-foreground' },
] as const;

export function TaskList({
  tasks: initialTasks,
  members,
  controls,
  frameworks,
  controlFrameworks,
  activeTab,
}: {
  tasks: (Task & {
    controls: { id: string; name: string }[];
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
  })[];
  members: (Member & { user: User })[];
  controls: { id: string; name: string }[];
  frameworks: { id: string; name: string }[];
  /** controlId -> framework ids, joined server-side. */
  controlFrameworks: Record<string, string[]>;
  activeTab: 'categories' | 'list';
}) {
  const t = useTranslations('evidence');
  const tc = useTranslations('common');
  const params = useParams();
  const orgId = params.orgId as string;
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useQueryState('status');
  const [assigneeFilter, setAssigneeFilter] = useQueryState('assignee');
  const [controlFilter, setControlFilter] = useQueryState('control');
  const [frameworkFilter, setFrameworkFilter] = useQueryState('framework');
  const [dueFilter, setDueFilter] = useQueryState('due');
  const [sortBy, setSortBy] = useQueryState('sort');
  const [currentTab, setCurrentTab] = useState<'categories' | 'list'>(activeTab);

  // Sync activeTab prop with state when it changes
  useEffect(() => {
    setCurrentTab(activeTab);
  }, [activeTab]);

  const handleTabChange = async (value: string) => {
    const newTab = value as 'categories' | 'list';
    setCurrentTab(newTab);
    await updateTaskViewPreference({ view: newTab, orgId });
  };

  const eligibleAssignees = useMemo(() => {
    return members
      .filter((member) => {
        const roleValue = member.role;
        const roles = Array.isArray(roleValue)
          ? roleValue.map((role) => role.trim().toLowerCase())
          : typeof roleValue === 'string'
            ? roleValue.split(',').map((role) => role.trim().toLowerCase())
            : [];

        return roles.some((role) => role === 'admin' || role === 'owner');
      })
      .sort((a, b) => {
        const nameA = a.user.name ?? '';
        const nameB = b.user.name ?? '';
        return nameA.localeCompare(nameB);
      });
  }, [members]);

  // Windows are compared against the start of today, so "overdue" does not flip
  // as the clock passes a task's own time of day.
  const startOfToday = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  }, []);

  const matchesDueWindow = (reviewDate: Date | null) => {
    if (!dueFilter) return true;
    if (dueFilter === 'none') return reviewDate === null;
    if (!reviewDate) return false;

    const due = new Date(reviewDate).getTime();
    if (dueFilter === 'overdue') return due < startOfToday;

    const days = dueFilter === 'next7' ? 7 : dueFilter === 'next30' ? 30 : null;
    if (days === null) return true;
    return due >= startOfToday && due <= startOfToday + days * 24 * 60 * 60 * 1000;
  };

  // Filter by search, status, assignee, control, framework and due window.
  const filteredTasks = initialTasks.filter((task) => {
    const matchesSearch =
      searchQuery === '' ||
      task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      task.description?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = !statusFilter || task.status === statusFilter;
    const matchesAssignee = !assigneeFilter || task.assigneeId === assigneeFilter;
    const matchesControl =
      !controlFilter || task.controls.some((control) => control.id === controlFilter);
    const matchesFramework =
      !frameworkFilter ||
      task.controls.some((control) =>
        (controlFrameworks[control.id] ?? []).includes(frameworkFilter),
      );

    return (
      matchesSearch &&
      matchesStatus &&
      matchesAssignee &&
      matchesControl &&
      matchesFramework &&
      matchesDueWindow(task.reviewDate)
    );
  });

  // Sort order. Default keeps the server's `order` column, which is the
  // curated sequence the framework seed defines, so no sort is the same list
  // the page has always shown.
  const sortedTasks = useMemo(() => {
    if (!sortBy) return filteredTasks;
    const rows = [...filteredTasks];

    if (sortBy === 'title') {
      return rows.sort((a, b) => a.title.localeCompare(b.title));
    }
    if (sortBy === 'status') {
      const rank = (id: string) => {
        const index = statuses.findIndex((status) => status.id === id);
        return index === -1 ? statuses.length : index;
      };
      return rows.sort((a, b) => rank(a.status) - rank(b.status) || a.title.localeCompare(b.title));
    }
    if (sortBy === 'due') {
      // Undated tasks sort last, not first. An empty date is not "most urgent".
      return rows.sort((a, b) => {
        const left = a.reviewDate ? new Date(a.reviewDate).getTime() : Number.POSITIVE_INFINITY;
        const right = b.reviewDate ? new Date(b.reviewDate).getTime() : Number.POSITIVE_INFINITY;
        return left - right || a.title.localeCompare(b.title);
      });
    }
    if (sortBy === 'updated') {
      return rows.sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      );
    }
    return rows;
  }, [filteredTasks, sortBy]);

  // Calculate overall stats from all tasks (not filtered)
  const overallStats = useMemo(() => {
    const total = initialTasks.length;
    const done = initialTasks.filter(
      (t) => t.status === 'done' || t.status === 'not_relevant',
    ).length;
    const inProgress = initialTasks.filter((t) => t.status === 'in_progress').length;
    const todo = initialTasks.filter((t) => t.status === 'todo').length;
    const completionRate = total > 0 ? Math.round((done / total) * 100) : 0;

    // Automation stats
    const tasksWithAutomation = initialTasks.filter(
      (t) => (t.evidenceAutomations?.length ?? 0) > 0,
    ).length;
    const enabledAutomations = initialTasks.reduce((acc, t) => {
      return acc + (t.evidenceAutomations?.filter((a) => a.isEnabled).length ?? 0);
    }, 0);

    // Calculate detailed automation stats
    let totalRuns = 0;
    let successfulRuns = 0;
    let failedRuns = 0;
    let runningCount = 0;
    let healthyCount = 0;
    let errorCount = 0;
    let totalRunDuration = 0;
    let runsWithDuration = 0;
    let recentRuns24h = 0;
    const now = Date.now();
    const oneDayAgo = now - 24 * 60 * 60 * 1000;

    let recentRuns: Array<{
      taskTitle: string;
      automationName: string;
      status: string;
      success: boolean | null;
      evaluationStatus: string | null;
      createdAt: Date;
      triggeredBy: string;
      runDuration: number | null;
    }> = [];

    let activeAutomations: Array<{
      id: string;
      name: string;
      taskTitle: string;
      taskId: string;
      isEnabled: boolean;
      latestRun: {
        status: string;
        success: boolean | null;
        evaluationStatus: string | null;
        createdAt: Date;
      } | null;
    }> = [];

    initialTasks.forEach((t) => {
      const enabled = t.evidenceAutomations?.filter((a) => a.isEnabled) || [];
      enabled.forEach((auto) => {
        const runs = auto.runs || [];
        totalRuns += runs.length;

        // Collect active automations
        const latestRun = runs.length > 0 ? runs[0] : null;
        activeAutomations.push({
          id: auto.id,
          name: auto.name,
          taskTitle: t.title,
          taskId: t.id,
          isEnabled: auto.isEnabled,
          latestRun: latestRun
            ? {
                status: latestRun.status,
                success: latestRun.success,
                evaluationStatus: latestRun.evaluationStatus,
                createdAt: latestRun.createdAt,
              }
            : null,
        });

        runs.forEach((run) => {
          // Count stats
          if (run.status === 'completed' && run.success && run.evaluationStatus !== 'fail') {
            successfulRuns++;
            healthyCount++;
          } else if (run.status === 'failed' || run.evaluationStatus === 'fail') {
            failedRuns++;
            errorCount++;
          } else if (run.status === 'running') {
            runningCount++;
          }

          // Track run duration for average
          if (run.runDuration !== null && run.runDuration > 0) {
            totalRunDuration += run.runDuration;
            runsWithDuration++;
          }

          // Count recent runs (last 24h)
          if (run.createdAt && new Date(run.createdAt).getTime() > oneDayAgo) {
            recentRuns24h++;
          }

          // Collect recent runs
          if (run.createdAt) {
            recentRuns.push({
              taskTitle: t.title,
              automationName: auto.name,
              status: run.status,
              success: run.success,
              evaluationStatus: run.evaluationStatus,
              createdAt: run.createdAt,
              triggeredBy: run.triggeredBy,
              runDuration: run.runDuration,
            });
          }
        });
      });
    });

    // Sort recent runs by date and take most recent
    recentRuns.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    recentRuns = recentRuns.slice(0, 10);

    const automationHealth = {
      healthy: healthyCount,
      error: errorCount,
      running: runningCount,
    };

    const automationRate = total > 0 ? Math.round((tasksWithAutomation / total) * 100) : 0;
    const successRate = totalRuns > 0 ? Math.round((successfulRuns / totalRuns) * 100) : 0;
    const avgRunDuration =
      runsWithDuration > 0 ? Math.round(totalRunDuration / runsWithDuration) : 0;

    return {
      total,
      done,
      inProgress,
      todo,
      completionRate,
      tasksWithAutomation,
      enabledAutomations,
      automationRate,
      automationHealth,
      totalRuns,
      successfulRuns,
      failedRuns,
      successRate,
      recentRuns,
      avgRunDuration,
      recentRuns24h,
      activeAutomations,
    };
  }, [initialTasks]);

  return (
    <Stack gap="lg">
      {/* Analytics Dashboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Main Progress Section */}
        {initialTasks.length > 0 && (
          <>
            <div className="lg:col-span-3 space-y-2">
              <div className="flex items-center justify-between">
                <div className="text-muted-foreground text-[10px] font-medium uppercase tracking-wider">
                  {t('progress')}
                </div>
                <div className="text-foreground text-lg font-semibold tabular-nums">
                  {overallStats.completionRate}%
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="bg-secondary/50 h-1 w-full overflow-hidden rounded-full">
                  <div
                    className="bg-primary h-full transition-all duration-700 ease-out"
                    style={{ width: `${overallStats.completionRate}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-muted-foreground tabular-nums">
                  <span>
                    {overallStats.done} / {overallStats.total}
                  </span>
                  <span>{t('remaining', { count: overallStats.total - overallStats.done })}</span>
                </div>
              </div>
            </div>

            {/* Status Breakdown */}
            <div className="lg:col-span-6 grid grid-cols-3 gap-3 lg:pl-3 xl:pl-4">
              {/* Completed */}
              <div className="border-l-2 border-l-primary bg-card/50 px-3 py-2">
                <div className="text-muted-foreground mb-1 text-[10px] font-medium uppercase tracking-wider">
                  {t('statusDone')}
                </div>
                <div className="text-foreground text-xl font-semibold tabular-nums mb-0.5">
                  {overallStats.done}
                </div>
                <div className="text-muted-foreground text-[10px] tabular-nums">
                  {overallStats.total > 0
                    ? Math.round((overallStats.done / overallStats.total) * 100)
                    : 0}
                  %
                </div>
              </div>

              {/* In Progress */}
              <div className="border-l-2 border-l-blue-500 bg-card/50 px-3 py-2">
                <div className="text-muted-foreground mb-1 text-[10px] font-medium uppercase tracking-wider">
                  {t('active')}
                </div>
                <div className="text-foreground text-xl font-semibold tabular-nums mb-0.5">
                  {overallStats.inProgress}
                </div>
                <div className="text-muted-foreground text-[10px] tabular-nums">
                  {overallStats.total > 0
                    ? Math.round((overallStats.inProgress / overallStats.total) * 100)
                    : 0}
                  %
                </div>
              </div>

              {/* To Do */}
              <div className="border-l-2 border-l-muted-foreground/30 bg-card/50 px-3 py-2">
                <div className="text-muted-foreground mb-1 text-[10px] font-medium uppercase tracking-wider">
                  {t('pending')}
                </div>
                <div className="text-foreground text-xl font-semibold tabular-nums mb-0.5">
                  {overallStats.todo}
                </div>
                <div className="text-muted-foreground text-[10px] tabular-nums">
                  {overallStats.total > 0
                    ? Math.round((overallStats.todo / overallStats.total) * 100)
                    : 0}
                  %
                </div>
              </div>
            </div>
          </>
        )}

        {/* Automation Intelligence Hub - Always Visible */}
        <div
          className={`lg:col-span-3 border-l-2 border-l-primary/30 bg-card/50 px-3 py-2.5 ${initialTasks.length === 0 ? 'lg:col-span-12' : ''}`}
        >
          <Stack gap="sm">
            <HStack gap="sm" align="center">
              {/* Custom geometric icon matching task page */}
              <div className="relative">
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 16 16"
                  fill="none"
                  className="text-primary"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <rect
                    x="2"
                    y="2"
                    width="4"
                    height="4"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    fill="none"
                    className="animate-pulse"
                  />
                  <rect
                    x="10"
                    y="2"
                    width="4"
                    height="4"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    fill="none"
                    opacity="0.7"
                  />
                  <rect
                    x="2"
                    y="10"
                    width="4"
                    height="4"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    fill="none"
                    opacity="0.7"
                  />
                  <rect
                    x="10"
                    y="10"
                    width="4"
                    height="4"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    fill="none"
                    opacity="0.5"
                  />
                  <line
                    x1="6"
                    y1="4"
                    x2="10"
                    y2="4"
                    stroke="currentColor"
                    strokeWidth="1"
                    opacity="0.4"
                  />
                  <line
                    x1="6"
                    y1="12"
                    x2="10"
                    y2="12"
                    stroke="currentColor"
                    strokeWidth="1"
                    opacity="0.4"
                  />
                  <line
                    x1="4"
                    y1="6"
                    x2="4"
                    y2="10"
                    stroke="currentColor"
                    strokeWidth="1"
                    opacity="0.4"
                  />
                  <line
                    x1="12"
                    y1="6"
                    x2="12"
                    y2="10"
                    stroke="currentColor"
                    strokeWidth="1"
                    opacity="0.4"
                  />
                </svg>
              </div>
              <Text size="xs" weight="semibold">
                {t('automation')}
              </Text>
            </HStack>

            <div className="space-y-2">
              <div className="flex items-baseline gap-3">
                <div>
                  <div className="text-foreground text-xl font-semibold tabular-nums">
                    {overallStats.enabledAutomations}
                  </div>
                  <div className="text-muted-foreground text-[9px] tabular-nums">{t('active')}</div>
                </div>
                {overallStats.automationHealth.running > 0 && (
                  <>
                    <div className="h-5 w-px bg-border" />
                    <div className="flex items-center gap-1.5">
                      <div className="relative">
                        <div className="h-2 w-2 rounded-full bg-warning animate-pulse" />
                        <div className="absolute inset-0 h-2 w-2 rounded-full bg-warning animate-ping opacity-75" />
                      </div>
                      <div>
                        <div className="text-foreground text-sm font-semibold tabular-nums">
                          {overallStats.automationHealth.running}
                        </div>
                        <div className="text-muted-foreground text-[9px] tabular-nums">{t('running')}</div>
                      </div>
                    </div>
                  </>
                )}
                {overallStats.successRate > 0 && (
                  <>
                    <div className="h-5 w-px bg-border" />
                    <div>
                      <div className="text-foreground text-sm font-semibold tabular-nums">
                        {overallStats.successRate}%
                      </div>
                      <div className="text-muted-foreground text-[9px] tabular-nums">{tc('success')}</div>
                    </div>
                  </>
                )}
              </div>

              {overallStats.recentRuns24h > 0 && (
                <div className="flex items-center gap-2 rounded-sm border border-border/50 bg-muted/10 px-2 py-1.5 text-[10px] text-muted-foreground">
                  <div className="flex h-2 w-2 items-center justify-center">
                    <div className="h-1.5 w-1.5 rounded-full bg-primary" />
                  </div>
                  <span className="tabular-nums text-foreground">{overallStats.recentRuns24h}</span>
                  <span className="uppercase tracking-[0.2em] text-muted-foreground/60">
                    {t('runsInLast24h')}
                  </span>
                </div>
              )}
            </div>
          </Stack>
        </div>
      </div>

      {/* Separator after Analytics */}
      <Separator />

      {/* Unified Control Module */}
      <Tabs value={currentTab} onValueChange={handleTabChange}>
        <Stack gap="lg">
          <div className="flex w-full flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
            {/* Filters */}
            <div className="flex w-full flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center lg:gap-2 lg:flex-1">
              <div className="w-full sm:flex-1 lg:max-w-[200px]">
                <InputGroup>
                  <InputGroupAddon>
                    <Search size={16} />
                  </InputGroupAddon>
                  <InputGroupInput
                    placeholder={t('searchEvidence')}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </InputGroup>
              </div>

              <div className="h-6 w-px bg-border hidden lg:block" />

              {/* Status + Assignee */}
              <div className="flex w-full flex-col gap-3 lg:w-auto lg:flex-row lg:items-center lg:gap-2">
                <Select
                  value={statusFilter || 'all'}
                  onValueChange={(value) => setStatusFilter(value === 'all' ? null : value)}
                >
                  <SelectTrigger className="h-8">
                    <SelectValue placeholder="All statuses">
                      {(() => {
                        if (!statusFilter) return t('allStatuses');
                        const selectedStatus = statuses.find((s) => s.id === statusFilter);
                        if (!selectedStatus) return t('allStatuses');
                        const StatusIcon = selectedStatus.icon;
                        return (
                          <div className="flex items-center gap-1.5">
                            <StatusIcon className={`h-3.5 w-3.5 ${selectedStatus.color}`} />
                            <span>{t(selectedStatus.labelKey)}</span>
                          </div>
                        );
                      })()}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">
                      <span className="text-xs">{t('allStatuses')}</span>
                    </SelectItem>
                    {statuses.map((status) => {
                      const StatusIcon = status.icon;
                      return (
                        <SelectItem key={status.id} value={status.id}>
                          <div className="flex items-center gap-2 text-xs">
                            <StatusIcon className={`h-3.5 w-3.5 ${status.color}`} />
                            <span>{t(status.labelKey)}</span>
                          </div>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>

                <Select
                  value={assigneeFilter || 'all'}
                  onValueChange={(value) => setAssigneeFilter(value === 'all' ? null : value)}
                >
                  <SelectTrigger className="h-8" disabled={eligibleAssignees.length === 0}>
                    <SelectValue placeholder="Everyone">
                      {(() => {
                        if (eligibleAssignees.length === 0) return t('noEligibleMembers');
                        if (!assigneeFilter) return t('everyone');
                        const selectedMember = eligibleAssignees.find(
                          (member) => member.id === assigneeFilter,
                        );
                        if (!selectedMember) return t('everyone');
                        return (
                          <div className="flex items-center gap-2">
                            <Avatar className="h-6 w-6">
                              {selectedMember.user.image && (
                                <AvatarImage
                                  src={selectedMember.user.image}
                                  alt={selectedMember.user.name ?? 'Assignee'}
                                />
                              )}
                              <AvatarFallback>
                                {selectedMember.user.name?.charAt(0)?.toUpperCase() ?? '?'}
                              </AvatarFallback>
                            </Avatar>
                            <span className="truncate">
                              {selectedMember.user.name ?? t('unknownMember')}
                            </span>
                          </div>
                        );
                      })()}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t('everyone')}</SelectItem>
                    {eligibleAssignees.map((member) => (
                      <SelectItem key={member.id} value={member.id}>
                        <div className="flex items-center gap-2 text-xs">
                          <Avatar className="h-6 w-6">
                            {member.user.image && (
                              <AvatarImage
                                src={member.user.image}
                                alt={member.user.name ?? 'Assignee'}
                              />
                            )}
                            <AvatarFallback>
                              {member.user.name?.charAt(0)?.toUpperCase() ?? '?'}
                            </AvatarFallback>
                          </Avatar>
                          <span>{member.user.name ?? t('unknownMember')}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={controlFilter || 'all'}
                  onValueChange={(value) => setControlFilter(value === 'all' ? null : value)}
                >
                  <SelectTrigger className="h-8" disabled={controls.length === 0}>
                    <SelectValue>
                      {controls.find((control) => control.id === controlFilter)?.name ??
                        t('allControls')}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">
                      <span className="text-xs">{t('allControls')}</span>
                    </SelectItem>
                    {controls.map((control) => (
                      <SelectItem key={control.id} value={control.id}>
                        <span className="text-xs">{control.name}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={frameworkFilter || 'all'}
                  onValueChange={(value) => setFrameworkFilter(value === 'all' ? null : value)}
                >
                  <SelectTrigger className="h-8" disabled={frameworks.length === 0}>
                    <SelectValue>
                      {frameworks.find((framework) => framework.id === frameworkFilter)?.name ??
                        t('allFrameworks')}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">
                      <span className="text-xs">{t('allFrameworks')}</span>
                    </SelectItem>
                    {frameworks.map((framework) => (
                      <SelectItem key={framework.id} value={framework.id}>
                        <span className="text-xs">{framework.name}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={dueFilter || 'all'}
                  onValueChange={(value) => setDueFilter(value === 'all' ? null : value)}
                >
                  <SelectTrigger className="h-8">
                    <SelectValue>
                      {dueFilter === 'overdue'
                        ? t('dueOverdue')
                        : dueFilter === 'next7'
                          ? t('dueNext7Days')
                          : dueFilter === 'next30'
                            ? t('dueNext30Days')
                            : dueFilter === 'none'
                              ? t('dueNone')
                              : t('allDueDates')}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">
                      <span className="text-xs">{t('allDueDates')}</span>
                    </SelectItem>
                    <SelectItem value="overdue">
                      <span className="text-xs">{t('dueOverdue')}</span>
                    </SelectItem>
                    <SelectItem value="next7">
                      <span className="text-xs">{t('dueNext7Days')}</span>
                    </SelectItem>
                    <SelectItem value="next30">
                      <span className="text-xs">{t('dueNext30Days')}</span>
                    </SelectItem>
                    <SelectItem value="none">
                      <span className="text-xs">{t('dueNone')}</span>
                    </SelectItem>
                  </SelectContent>
                </Select>

                <Select
                  value={sortBy || 'default'}
                  onValueChange={(value) => setSortBy(value === 'default' ? null : value)}
                >
                  <SelectTrigger className="h-8">
                    <SelectValue>
                      {sortBy === 'title'
                        ? t('sortTitle')
                        : sortBy === 'due'
                          ? t('sortDueDate')
                          : sortBy === 'status'
                            ? t('sortStatus')
                            : sortBy === 'updated'
                              ? t('sortRecentlyUpdated')
                              : t('sortDefault')}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="default">
                      <span className="text-xs">{t('sortDefault')}</span>
                    </SelectItem>
                    <SelectItem value="title">
                      <span className="text-xs">{t('sortTitle')}</span>
                    </SelectItem>
                    <SelectItem value="due">
                      <span className="text-xs">{t('sortDueDate')}</span>
                    </SelectItem>
                    <SelectItem value="status">
                      <span className="text-xs">{t('sortStatus')}</span>
                    </SelectItem>
                    <SelectItem value="updated">
                      <span className="text-xs">{t('sortRecentlyUpdated')}</span>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {/* Result Count */}
              {(searchQuery ||
                statusFilter ||
                assigneeFilter ||
                controlFilter ||
                frameworkFilter ||
                dueFilter) && (
                <div className="text-muted-foreground text-xs tabular-nums whitespace-nowrap lg:ml-auto">
                  {t('resultsCount', { count: filteredTasks.length })}
                </div>
              )}
            </div>

            {/* Tabs - visible on all screens */}
            <div className="flex w-full justify-start lg:w-auto lg:shrink-0">
              <TabsList>
                <TabsTrigger value="categories">
                  <FolderTree className="h-2.5 w-2.5" />
                  {t('categories')}
                </TabsTrigger>
                <TabsTrigger value="list">
                  <List className="h-2.5 w-2.5" />
                  {t('list')}
                </TabsTrigger>
              </TabsList>
            </div>
          </div>
          <div>
            <TabsContent value="categories">
              <TasksByCategory
                tasks={sortedTasks}
                members={members}
                statusFilter={statusFilter}
              />
            </TabsContent>
            <TabsContent value="list">
              <ModernTaskList tasks={sortedTasks} members={members} statusFilter={statusFilter} />
            </TabsContent>
          </div>
        </Stack>
      </Tabs>

    </Stack>
  );
}
