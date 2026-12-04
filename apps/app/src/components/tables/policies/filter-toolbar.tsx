'use client';

import { CreatePolicySheet } from '@/components/sheets/create-policy-sheet';
import { Button } from '@matproof/ui/button';
import { cn } from '@matproof/ui/cn';
import { Input } from '@matproof/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@matproof/ui/select';
import { Skeleton } from '@matproof/ui/skeleton';
import { User } from 'better-auth';
import { Plus, Search, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { usePathname, useRouter } from '@/i18n/navigation';
import { useQueryState } from 'nuqs';
import { useCallback, useEffect, useState, useTransition } from 'react';

interface FilterToolbarProps {
  isEmpty?: boolean;
  users: User[];
}

export function FilterToolbar({ isEmpty = false, users }: FilterToolbarProps) {
  const t = useTranslations('policies');
  const tc = useTranslations('common');
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [open, setOpen] = useQueryState('create-policy-sheet');
  const [isPending, startTransition] = useTransition();
  const [searchInput, setSearchInput] = useState<string>('');

  const [search, setSearch] = useQueryState('search', {
    shallow: false,
    history: 'push',
    parse: (value) => value || null,
  });

  const [status, setStatus] = useQueryState('status', {
    shallow: false,
    history: 'push',
    parse: (value) => value || null,
  });

  const [assigneeId, setAssigneeId] = useQueryState('assigneeId', {
    shallow: false,
    history: 'push',
    parse: (value) => value || null,
  });

  const [sort, setSort] = useQueryState('sort', {
    shallow: false,
    history: 'push',
    parse: (value) => value || null,
  });

  useEffect(() => {
    setSearchInput(search || '');
  }, [search]);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput !== (search || '')) {
        setSearch(searchInput || null);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput, search, setSearch]);

  const handleReset = useCallback(() => {
    startTransition(() => {
      setSearch(null);
      setStatus(null);
      setAssigneeId(null);
      setSort(null);
      setSearchInput('');
    });
  }, [setSearch, setStatus, setAssigneeId, setSort]);

  const hasFilters = search || status || assigneeId || sort;

  const handleStatusChange = (value: string) => {
    setStatus(value === 'all' ? null : value);
  };

  if (isEmpty) {
    return (
      <div className="pointer-events-none mb-4 flex flex-col gap-4 opacity-20 blur-[7px] md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1 md:max-w-sm">
          <Skeleton className={cn('h-10', isEmpty && 'animate-none')} />
        </div>

        <div className="hidden gap-2 md:flex md:flex-row md:items-center">
          <Skeleton className={cn('h-10 w-[200px]', isEmpty && 'animate-none')} />
          <Skeleton className={cn('h-10 w-[200px]', isEmpty && 'animate-none')} />
          <Skeleton className={cn('h-9 w-[120px]', isEmpty && 'animate-none')} />
        </div>
      </div>
    );
  }

  return (
    <div className="mb-4 flex flex-row items-center justify-between gap-2">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <div className="relative flex-1 md:max-w-sm">
          <Search className="text-muted-foreground absolute top-2.5 left-2 h-4 w-4" />
          <Input
            placeholder={t('searchPolicies')}
            className="pl-8"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>

        <div className="md:hidden">
          <Button onClick={() => setOpen('true')} variant="default">
            <Plus className="h-4 w-4" />
            {t('addNew')}
          </Button>
        </div>
      </div>

      <div className="hidden items-center gap-2 md:flex">
        <Select value={status || 'all'} onValueChange={handleStatusChange}>
          <SelectTrigger className="w-auto min-w-[100px]">
            <SelectValue placeholder={t('filterByStatus')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('allStatuses')}</SelectItem>
            <SelectItem value="draft">{t('draft')}</SelectItem>
            <SelectItem value="published">{t('published')}</SelectItem>
            <SelectItem value="needs_review">{t('needsReview')}</SelectItem>
            <SelectItem value="archived">{t('archived')}</SelectItem>
          </SelectContent>
        </Select>

        <Select value={assigneeId || ''} onValueChange={(value) => setAssigneeId(value || null)}>
          <SelectTrigger className="w-[200px] min-w-[200px]">
            <SelectValue placeholder={t('assignee')} />
          </SelectTrigger>
          <SelectContent>
            {users.map((user) => (
              <SelectItem key={user.id} value={user?.id || ''}>
                {user.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={handleReset} disabled={isPending}>
            <X className="mr-2 h-4 w-4" />
            {t('clear')}
          </Button>
        )}

        <Button variant="default" onClick={() => setOpen('true')}>
          <Plus className="h-4 w-4" />
          {t('createNewPolicy')}
        </Button>
      </div>

      <CreatePolicySheet />
    </div>
  );
}
