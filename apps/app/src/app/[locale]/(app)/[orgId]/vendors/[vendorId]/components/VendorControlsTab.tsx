'use client';

import { updateVendorControlsAction } from '@/actions/vendors/update-vendor-controls-action';
import { Link } from '@/i18n/navigation';
import { Button, Stack, Text } from '@matproof/ui';
import MultipleSelector, { type Option } from '@matproof/ui/multiple-selector';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';

interface VendorControlsTabProps {
  vendorId: string;
  orgId: string;
  /** Controls already linked to this vendor. */
  linkedControls: { id: string; name: string }[];
  /** Every control in the organization, for the picker. */
  allControls: { id: string; name: string }[];
}

/**
 * The controls that cover a vendor.
 *
 * The relation is new, so this tab also has to fill it. A read-only tab on a
 * fresh relation is an empty tab forever — the same trap that made
 * `relatedVendorId` unreachable on incidents (F-006).
 */
export function VendorControlsTab({
  vendorId,
  orgId,
  linkedControls,
  allControls,
}: VendorControlsTabProps) {
  const t = useTranslations('vendors');
  const tc = useTranslations('common');

  const toOption = (control: { id: string; name: string }): Option => ({
    value: control.id,
    label: control.name,
  });

  const [selected, setSelected] = useState<Option[]>(linkedControls.map(toOption));

  const { execute, status } = useAction(updateVendorControlsAction, {
    onSuccess: ({ data }) => {
      if (data?.success) {
        toast.success(t('controlsUpdated'));
      } else {
        toast.error(data?.error ?? tc('error'));
      }
    },
    onError: () => toast.error(tc('error')),
  });

  return (
    <Stack gap="md">
      <MultipleSelector
        value={selected}
        onChange={setSelected}
        options={allControls.map(toOption)}
        placeholder={t('selectControls')}
        emptyIndicator={<span className="text-sm">{t('noControlsFound')}</span>}
      />

      <div className="flex justify-end">
        <Button
          onClick={() => execute({ vendorId, controlIds: selected.map((o) => o.value) })}
          disabled={status === 'executing'}
        >
          {status === 'executing' ? tc('saving') : tc('save')}
        </Button>
      </div>

      {linkedControls.length === 0 ? (
        <div className="rounded-lg border border-border bg-card p-8 text-center">
          <Text variant="muted" size="sm">
            {t('noLinkedControls')}
          </Text>
        </div>
      ) : (
        <div className="rounded-lg border border-border bg-card divide-y divide-border">
          {linkedControls.map((control) => (
            <Link
              key={control.id}
              href={`/${orgId}/controls/${control.id}`}
              className="block px-4 py-3 text-sm hover:bg-muted"
            >
              {control.name}
            </Link>
          ))}
        </div>
      )}
    </Stack>
  );
}
