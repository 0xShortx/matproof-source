'use client';

import { updateAuditPlanScopeAction } from '@/actions/audit-programs/update-audit-plan-scope-action';
import { Link } from '@/i18n/navigation';
import { Button, Stack } from '@matproof/ui';
import MultipleSelector, { type Option } from '@matproof/ui/multiple-selector';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';

export interface ScopeOption {
  id: string;
  name: string;
}

interface AuditPlanScopePanelProps {
  orgId: string;
  planId: string;
  selected: {
    vendorIds: string[];
    controlIds: string[];
    frameworkInstanceIds: string[];
  };
  options: {
    vendors: ScopeOption[];
    controls: ScopeOption[];
    frameworks: ScopeOption[];
  };
}

/**
 * The structured half of an audit plan's scope.
 *
 * `AuditPlan.scope` stays exactly as it was, a free-text markdown field for
 * notes. This sits beside it and answers the question the beta user could not:
 * which suppliers and which controls is this audit actually about. Their
 * ISO27001 plan shipped with an empty scope and four vendors it could not name
 * (F-007).
 */
export function AuditPlanScopePanel({
  orgId,
  planId,
  selected,
  options,
}: AuditPlanScopePanelProps) {
  const t = useTranslations('auditPrograms');
  const tc = useTranslations('common');

  const toOptions = (all: ScopeOption[], ids: string[]): Option[] =>
    all.filter((row) => ids.includes(row.id)).map((row) => ({ value: row.id, label: row.name }));

  const [vendors, setVendors] = useState<Option[]>(
    toOptions(options.vendors, selected.vendorIds),
  );
  const [controls, setControls] = useState<Option[]>(
    toOptions(options.controls, selected.controlIds),
  );
  const [frameworks, setFrameworks] = useState<Option[]>(
    toOptions(options.frameworks, selected.frameworkInstanceIds),
  );

  const { execute, status } = useAction(updateAuditPlanScopeAction, {
    onSuccess: ({ data }) => {
      if (data?.success) toast.success(t('scopeUpdated'));
      else toast.error(data?.error ?? tc('error'));
    },
    onError: () => toast.error(tc('error')),
  });

  const asOptions = (rows: ScopeOption[]): Option[] =>
    rows.map((row) => ({ value: row.id, label: row.name }));

  const hasScope = vendors.length > 0 || controls.length > 0 || frameworks.length > 0;

  return (
    <div className="rounded-lg border p-4">
      <h3 className="mb-3 text-sm font-medium">{t('scopeInScope')}</h3>

      <Stack gap="md">
        <div>
          <div className="mb-1 text-sm text-muted-foreground">{t('scopeVendors')}</div>
          <MultipleSelector
            value={vendors}
            onChange={setVendors}
            options={asOptions(options.vendors)}
            placeholder={t('scopeSelectVendors')}
            emptyIndicator={<span className="text-sm">{t('scopeNoOptions')}</span>}
          />
        </div>

        <div>
          <div className="mb-1 text-sm text-muted-foreground">{t('scopeControls')}</div>
          <MultipleSelector
            value={controls}
            onChange={setControls}
            options={asOptions(options.controls)}
            placeholder={t('scopeSelectControls')}
            emptyIndicator={<span className="text-sm">{t('scopeNoOptions')}</span>}
          />
        </div>

        <div>
          <div className="mb-1 text-sm text-muted-foreground">{t('scopeFrameworks')}</div>
          <MultipleSelector
            value={frameworks}
            onChange={setFrameworks}
            options={asOptions(options.frameworks)}
            placeholder={t('scopeSelectFrameworks')}
            emptyIndicator={<span className="text-sm">{t('scopeNoOptions')}</span>}
          />
        </div>

        <div className="flex justify-end">
          <Button
            onClick={() =>
              execute({
                planId,
                vendorIds: vendors.map((o) => o.value),
                controlIds: controls.map((o) => o.value),
                frameworkInstanceIds: frameworks.map((o) => o.value),
              })
            }
            disabled={status === 'executing'}
          >
            {status === 'executing' ? tc('saving') : tc('save')}
          </Button>
        </div>

        {/* Saved scope, as links. Prose was the problem; this is the fix. */}
        {hasScope && (
          <div className="border-t pt-3">
            <div className="flex flex-wrap gap-2">
              {selected.vendorIds.map((id) => {
                const row = options.vendors.find((v) => v.id === id);
                return row ? (
                  <Link
                    key={id}
                    href={`/${orgId}/vendors/${id}`}
                    className="rounded-md border px-2 py-1 text-xs hover:bg-muted"
                  >
                    {row.name}
                  </Link>
                ) : null;
              })}
              {selected.controlIds.map((id) => {
                const row = options.controls.find((c) => c.id === id);
                return row ? (
                  <Link
                    key={id}
                    href={`/${orgId}/controls/${id}`}
                    className="rounded-md border px-2 py-1 text-xs hover:bg-muted"
                  >
                    {row.name}
                  </Link>
                ) : null;
              })}
              {selected.frameworkInstanceIds.map((id) => {
                const row = options.frameworks.find((f) => f.id === id);
                return row ? (
                  <span key={id} className="rounded-md border px-2 py-1 text-xs">
                    {row.name}
                  </span>
                ) : null;
              })}
            </div>
          </div>
        )}
      </Stack>
    </div>
  );
}
