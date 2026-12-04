'use client';

import { Avatar, AvatarFallback, AvatarImage } from '@matproof/ui/avatar';
import { Badge } from '@matproof/ui/badge';
import { cn } from '@matproof/ui/cn';
import { ScrollArea } from '@matproof/ui/scroll-area';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@matproof/ui/tooltip';
import { AuditLog, AuditLogEntityType } from '@db';
import { HStack, Section, Stack, Text } from '@matproof/ui';
import { format } from 'date-fns';
import {
  ActivityIcon,
  AlertTriangle,
  CalendarIcon,
  ClockIcon,
  FileIcon,
  FileTextIcon,
  ShieldIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { AuditLogWithRelations } from '../data';

type LogActionType = 'create' | 'update' | 'delete' | 'approve' | 'reject' | 'review';

interface LogData {
  action?: LogActionType;
  details?: Record<string, unknown>;
  changes?: Record<string, { previous: unknown; current: unknown }>;
}

const getActionColor = (action: LogActionType | string) => {
  switch (action) {
    case 'create':
      return 'bg-primary/10 text-primary';
    case 'update':
      return 'bg-secondary text-secondary-foreground';
    case 'delete':
      return 'bg-destructive/10 text-destructive';
    case 'approve':
      return 'bg-primary/10 text-primary';
    case 'reject':
      return 'bg-warning/10 text-warning-foreground';
    case 'review':
      return 'bg-primary/10 text-primary';
    default:
      return 'bg-muted text-muted-foreground';
  }
};

const getInitials = (name = '') => {
  if (!name) return 'U';
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
};

const getEntityTypeIcon = (entityType: AuditLogEntityType | null | undefined) => {
  switch (entityType) {
    case AuditLogEntityType.policy:
      return <FileTextIcon className="h-3 w-3" />;
    case AuditLogEntityType.control:
      return <ShieldIcon className="h-3 w-3" />;
    default:
      return <FileIcon className="h-3 w-3" />;
  }
};

const parseLogData = (log: AuditLog): LogData => {
  try {
    if (typeof log.data === 'object' && log.data !== null) {
      const data = log.data as Record<string, unknown>;
      return {
        action: data.action as LogActionType,
        details: data.details as Record<string, unknown>,
        changes: data.changes as Record<string, { previous: unknown; current: unknown }>,
      };
    }
  } catch (e) {
    console.error('Error parsing audit log data', e);
  }

  return {};
};

const getUserInfo = (log: AuditLogWithRelations) => {
  if (log.user) {
    return {
      name: log.user.name,
      email: log.user.email,
      avatarUrl: log.user.image || undefined,
      deactivated: log.member?.deactivated || false,
    };
  }

  return {
    name: undefined,
    email: undefined,
    avatarUrl: undefined,
    deactivated: false,
  };
};

const LogItem = ({ log }: { log: AuditLogWithRelations }) => {
  const t = useTranslations('policies');
  const logData = parseLogData(log);
  const userInfo = getUserInfo(log);
  const actionType = logData.action || 'update';

  return (
    <div className="py-4">
      <HStack gap="4" align="start">
        <div className="relative">
          <Avatar className="h-10 w-10">
            <AvatarImage src={userInfo.avatarUrl || ''} alt={userInfo.name || 'User'} />
            <AvatarFallback>{getInitials(userInfo.name)}</AvatarFallback>
          </Avatar>
          {userInfo.deactivated && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="absolute -bottom-0.5 -right-0.5 rounded-full">
                    <AlertTriangle className="h-3.5 w-3.5 text-destructive fill-warning" />
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  <p>{t('auditUserDeactivated')}</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </div>

        <div className="flex-1">
          <Stack gap="2">
            <HStack justify="between" align="center">
              <Text size="sm" weight="medium">
                {userInfo.name || `User ${log.userId.substring(0, 6)}`}
              </Text>
              <Badge
                variant="outline"
                className={cn('text-xs font-medium', getActionColor(actionType))}
              >
                {actionType.charAt(0).toUpperCase() + actionType.slice(1)}
              </Badge>
            </HStack>

            <Text size="sm" variant="muted">
              {log.description || t('auditNoDescription')}
            </Text>

            {logData.changes && Object.keys(logData.changes).length > 0 && (
              <div className="bg-muted/40 rounded-md p-2 text-xs">
                <Text size="xs" weight="medium">
                  {t('auditChanges')}
                </Text>
                <Stack gap="1">
                  {Object.entries(logData.changes).map(([field, { previous, current }]) => (
                    <Text key={field} size="xs">
                      <Text as="span" size="xs" weight="medium">
                        {field}:
                      </Text>{' '}
                      <span className="text-muted-foreground line-through">
                        {String(previous) || t('auditEmpty')}
                      </span>{' '}
                      → {String(current) || t('auditEmpty')}
                    </Text>
                  ))}
                </Stack>
              </div>
            )}

            <HStack gap="4" wrap="wrap">
              <HStack gap="1" align="center">
                <CalendarIcon className="h-3 w-3 text-muted-foreground" />
                <Text size="xs" variant="muted">
                  {format(log.timestamp, 'MMM d, yyyy')}
                </Text>
              </HStack>
              <HStack gap="1" align="center">
                <ClockIcon className="h-3 w-3 text-muted-foreground" />
                <Text size="xs" variant="muted">
                  {format(log.timestamp, 'h:mm a')}
                </Text>
              </HStack>
              {log.entityType && (
                <HStack gap="1" align="center">
                  <span className="text-muted-foreground">{getEntityTypeIcon(log.entityType)}</span>
                  <Text size="xs" variant="muted">
                    {log.entityType}
                  </Text>
                </HStack>
              )}
              {log.entityId && (
                <HStack gap="1" align="center">
                  <ActivityIcon className="h-3 w-3 text-muted-foreground" />
                  <Text size="xs" variant="muted">
                    ID: {log.entityId.substring(0, 8)}
                  </Text>
                </HStack>
              )}
            </HStack>
          </Stack>
        </div>
      </HStack>
    </div>
  );
};

export const RecentAuditLogs = ({ logs }: { logs: AuditLogWithRelations[] }) => {
  const t = useTranslations('policies');
  return (
    <Section title={t('recentActivity.title')}>
      <ScrollArea>
        {logs.length > 0 ? (
          <div className="max-h-[400px] divide-y">
            {logs.map((log) => (
              <LogItem key={log.id} log={log} />
            ))}
          </div>
        ) : (
          <div className="py-12">
            <Stack gap="sm" align="center">
              <ActivityIcon className="text-muted-foreground h-8 w-8" />
              <Text size="sm" weight="medium">
                {t('recentActivity.noActivity')}
              </Text>
              <Text size="xs" variant="muted">
                {t('recentActivity.noActivityDesc')}
              </Text>
            </Stack>
          </div>
        )}
      </ScrollArea>
    </Section>
  );
};
