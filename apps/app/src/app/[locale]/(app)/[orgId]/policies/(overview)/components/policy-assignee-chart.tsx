'use client';

import * as React from 'react';

import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@matproof/ui/chart';
import { HStack, Text } from '@matproof/ui';
import { Card, CardContent, CardHeader, CardTitle } from '@matproof/ui';
import { UserMultiple } from '@matproof/ui/icons';
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, XAxis, YAxis } from 'recharts';
import { useTranslations } from 'next-intl';

interface AssigneeData {
  id: string;
  name: string;
  total: number;
  published: number;
  draft: number;
  archived: number;
  needs_review: number;
}

interface PolicyAssigneeChartProps {
  data?: AssigneeData[] | null;
}

const BAR_COLOR = 'var(--primary)';

const STATUS_COLORS = {
  published: 'var(--primary)',
  draft: 'var(--warning)',
  needs_review: 'var(--destructive)',
  archived: 'var(--muted-foreground)',
};

export function PolicyAssigneeChart({ data }: PolicyAssigneeChartProps) {
  const t = useTranslations('policies');

  // Sort assignees by total policies (descending) and take top 5
  const sortedData = React.useMemo(() => {
    if (!data || data.length === 0) return [];
    return [...data].sort((a, b) => b.total - a.total).slice(0, 5);
  }, [data]);

  // Calculate totals for footer
  const totalAssignees = data?.length ?? 0;

  if (!data || data.length === 0) {
    return (
      <Card className="w-full">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">{t('chartPoliciesByAssignee')}</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex h-[120px] flex-col items-center justify-center gap-2">
            <UserMultiple size={20} className="text-muted-foreground opacity-30" />
            <Text size="xs" variant="muted">
              {t('chartNoPoliciesAssigned')}
            </Text>
          </div>
          <div className="border-t border-border pt-3 mt-3">
            <HStack justify="end" align="center">
              <Text size="xs" variant="muted">
                {t('chartAssignees', { count: 0 })}
              </Text>
            </HStack>
          </div>
        </CardContent>
      </Card>
    );
  }

  const chartData = sortedData.map((item) => ({
    name: item.name.split(' ')[0], // First name only for cleaner display
    fullName: item.name,
    total: item.total,
  }));

  const chartConfig = {
    total: {
      label: t('chartPolicies'),
      color: BAR_COLOR,
    },
  } satisfies ChartConfig;

  // Fixed height to match Policy Status chart, with scrolling for many assignees
  const barHeight = 24;
  const chartHeight = sortedData.length * barHeight;
  const containerHeight = 120; // Match Policy Status chart height
  const actualChartHeight = Math.max(chartHeight, containerHeight);

  const showingLimited = totalAssignees > 5;

  return (
    <Card className="w-full">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">{t('chartPoliciesByAssignee')}</CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="flex items-center px-2 h-[120px] overflow-y-auto">
          <ChartContainer
            config={chartConfig}
            className="w-full"
            style={{ height: actualChartHeight }}
          >
            <ResponsiveContainer width="100%" height={actualChartHeight}>
              <BarChart
                data={chartData}
                layout="vertical"
                barSize={16}
                margin={{ top: 0, right: 40, bottom: 0, left: 0 }}
              >
                <XAxis type="number" hide />
                <YAxis
                  dataKey="name"
                  type="category"
                  tickLine={false}
                  tickMargin={8}
                  axisLine={false}
                  fontSize={12}
                  stroke="hsl(var(--muted-foreground))"
                  width={60}
                />
                <ChartTooltip
                  cursor={false}
                  content={
                    <ChartTooltipContent
                      formatter={(value, name, props) => (
                        <span>
                          {props.payload.fullName}: {value} {t('chartPolicies').toLowerCase()}
                        </span>
                      )}
                    />
                  }
                />
                <Bar dataKey="total" radius={[0, 4, 4, 0]} animationDuration={600}>
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={BAR_COLOR} />
                  ))}
                  <LabelList
                    dataKey="total"
                    position="right"
                    fontSize={11}
                    fill="hsl(var(--muted-foreground))"
                    offset={8}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartContainer>
        </div>
        <div className="border-t border-border pt-3 mt-3">
          <HStack justify="between" align="center">
            <HStack gap="md" align="center">
              {Object.entries(STATUS_COLORS).map(([status, color]) => (
                <HStack key={status} gap="xs" align="center">
                  <div className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
                  <Text size="xs" variant="muted">
                    {status === 'needs_review'
                      ? t('chartReview')
                      : status === 'published'
                        ? t('statusPublished')
                        : status === 'draft'
                          ? t('statusDraft')
                          : t('statusArchived')}
                  </Text>
                </HStack>
              ))}
            </HStack>
            <Text size="xs" variant="muted">
              {showingLimited ? t('chartTopAssignees', { count: totalAssignees }) : t('chartAssignees', { count: totalAssignees })}
            </Text>
          </HStack>
        </div>
      </CardContent>
    </Card>
  );
}
