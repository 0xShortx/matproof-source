'use client';

import { Link } from '@/i18n/navigation';
import type { FindingSeverity, FindingSourceId, FindingStatus, UnifiedFinding } from '@/data/findings/types';
import {
  Badge,
  Button,
  HStack,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Text,
} from '@matproof/ui';
import { Search } from '@matproof/ui/icons';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';

type SerializedFinding = Omit<UnifiedFinding, 'createdAt'> & { createdAt: string };

const SEVERITY_VARIANT: Record<FindingSeverity, 'destructive' | 'default' | 'secondary' | 'outline'> = {
  critical: 'destructive',
  high: 'destructive',
  medium: 'default',
  low: 'secondary',
  informational: 'outline',
};

const STATUS_VARIANT: Record<FindingStatus, 'destructive' | 'default' | 'secondary' | 'outline'> = {
  open: 'destructive',
  in_progress: 'default',
  resolved: 'secondary',
  accepted_risk: 'outline',
};

const ALL_SEVERITIES: FindingSeverity[] = ['critical', 'high', 'medium', 'low', 'informational'];
const DEFAULT_STATUSES: FindingStatus[] = ['open', 'in_progress'];

export function FindingsClient({
  findings,
  enabledSources,
  orgId,
  locale,
}: {
  findings: SerializedFinding[];
  enabledSources: FindingSourceId[];
  orgId: string;
  locale: string;
}) {
  const t = useTranslations('findings');
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState<Set<FindingSeverity>>(new Set());
  const [sourceFilter, setSourceFilter] = useState<Set<FindingSourceId>>(new Set());
  const [statusFilter, setStatusFilter] = useState<Set<FindingStatus>>(new Set(DEFAULT_STATUSES));

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return findings.filter((f) => {
      if (severityFilter.size > 0 && !severityFilter.has(f.severity)) return false;
      if (sourceFilter.size > 0 && !sourceFilter.has(f.source)) return false;
      if (statusFilter.size > 0 && !statusFilter.has(f.status)) return false;
      if (q && !f.title.toLowerCase().includes(q) && !f.entityLabel.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [findings, search, severityFilter, sourceFilter, statusFilter]);

  const counts = useMemo(() => {
    const c: Record<FindingSeverity, number> = {
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
      informational: 0,
    };
    for (const f of findings) {
      if (statusFilter.size === 0 || statusFilter.has(f.status)) c[f.severity]++;
    }
    return c;
  }, [findings, statusFilter]);

  function toggle<T>(set: Set<T>, value: T, setter: (s: Set<T>) => void) {
    const next = new Set(set);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    setter(next);
  }

  return (
    <Stack gap="md">
      <HStack gap="sm" wrap="wrap">
        {ALL_SEVERITIES.map((sev) => (
          <Badge key={sev} variant={SEVERITY_VARIANT[sev]}>
            {counts[sev]} {t(`severity.${sev}`)}
          </Badge>
        ))}
      </HStack>

      <InputGroup>
        <InputGroupAddon>
          <Search />
        </InputGroupAddon>
        <InputGroupInput
          placeholder={t('searchPlaceholder')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </InputGroup>

      <HStack gap="sm" wrap="wrap">
        <Text size="sm" weight="medium">{t('filters.severity')}:</Text>
        {ALL_SEVERITIES.map((sev) => (
          <Button
            key={sev}
            size="sm"
            variant={severityFilter.has(sev) ? 'default' : 'outline'}
            onClick={() => toggle(severityFilter, sev, setSeverityFilter)}
          >
            {t(`severity.${sev}`)}
          </Button>
        ))}
      </HStack>

      <HStack gap="sm" wrap="wrap">
        <Text size="sm" weight="medium">{t('filters.source')}:</Text>
        {enabledSources.map((src) => (
          <Button
            key={src}
            size="sm"
            variant={sourceFilter.has(src) ? 'default' : 'outline'}
            onClick={() => toggle(sourceFilter, src, setSourceFilter)}
          >
            {t(`source.${src}`)}
          </Button>
        ))}
      </HStack>

      <HStack gap="sm" wrap="wrap">
        <Text size="sm" weight="medium">{t('filters.status')}:</Text>
        {(Object.keys(STATUS_VARIANT) as FindingStatus[]).map((st) => (
          <Button
            key={st}
            size="sm"
            variant={statusFilter.has(st) ? 'default' : 'outline'}
            onClick={() => toggle(statusFilter, st, setStatusFilter)}
          >
            {t(`status.${st}`)}
          </Button>
        ))}
      </HStack>

      {filtered.length === 0 ? (
        <Text>{t('empty')}</Text>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('columns.severity')}</TableHead>
              <TableHead>{t('columns.title')}</TableHead>
              <TableHead>{t('columns.source')}</TableHead>
              <TableHead>{t('columns.entity')}</TableHead>
              <TableHead>{t('columns.owner')}</TableHead>
              <TableHead>{t('columns.created')}</TableHead>
              <TableHead>{t('columns.status')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((f) => (
              <TableRow key={f.id}>
                <TableCell>
                  <Badge variant={SEVERITY_VARIANT[f.severity]}>{t(`severity.${f.severity}`)}</Badge>
                </TableCell>
                <TableCell>
                  <Link href={`/${orgId}${f.detailHref}`} className="hover:underline">
                    {f.title}
                  </Link>
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{t(`source.${f.source}`)}</Badge>
                </TableCell>
                <TableCell>{f.entityLabel}</TableCell>
                <TableCell>{f.ownerName ?? '—'}</TableCell>
                <TableCell>
                  {new Date(f.createdAt).toLocaleDateString(locale, {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })}
                </TableCell>
                <TableCell>
                  <Badge variant={STATUS_VARIANT[f.status]}>{t(`status.${f.status}`)}</Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Stack>
  );
}
