'use client';

import { StatusIndicator } from '@/components/status-indicator';
import { Task } from '@db';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@matproof/ui';
import { Search } from '@matproof/ui/icons';
import { Text } from '@matproof/ui';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@matproof/ui';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { useMemo, useState } from 'react';

interface TasksTableProps {
  tasks: Task[];
  orgId: string;
}

export function TasksTable({ tasks, orgId }: TasksTableProps) {
  const t = useTranslations('controls');
  const tc = useTranslations('common');
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState('');

  // Filter tasks data based on search term
  const filteredTasks = useMemo(() => {
    if (!searchTerm.trim()) return tasks;

    const searchLower = searchTerm.toLowerCase();
    return tasks.filter(
      (task) =>
        task.id.toLowerCase().includes(searchLower) ||
        task.title.toLowerCase().includes(searchLower) ||
        task.description.toLowerCase().includes(searchLower),
    );
  }, [tasks, searchTerm]);

  const handleRowClick = (taskId: string) => {
    router.push(`/${orgId}/tasks/${taskId}`);
  };

  return (
    <div className="space-y-4">
      <div className="w-full max-w-sm">
        <InputGroup>
          <InputGroupAddon>
            <Search size={16} />
          </InputGroupAddon>
          <InputGroupInput
            placeholder={t('searchTasks')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </InputGroup>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t('title')}</TableHead>
            <TableHead>{tc('description')}</TableHead>
            <TableHead>{tc('status')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filteredTasks.length === 0 ? (
            <TableRow>
              <TableCell colSpan={3}>
                <Text size="sm" variant="muted">
                  {t('noTasksFound')}
                </Text>
              </TableCell>
            </TableRow>
          ) : (
            filteredTasks.map((task) => (
              <TableRow
                key={task.id}
                role="button"
                tabIndex={0}
                onClick={() => handleRowClick(task.id)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    handleRowClick(task.id);
                  }
                }}
              >
                <TableCell>{task.title}</TableCell>
                <TableCell>
                  <span className="line-clamp-1 capitalize">{task.description}</span>
                </TableCell>
                <TableCell>
                  <StatusIndicator status={task.status} />
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
