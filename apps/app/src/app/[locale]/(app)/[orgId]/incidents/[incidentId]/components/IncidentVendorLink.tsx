'use client';

import { useRouter } from '@/i18n/navigation';
import { api } from '@/lib/api-client';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@matproof/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';

/** Sentinel for "no vendor". Radix Select rejects an empty string value. */
const NO_VENDOR = 'none';

interface IncidentVendorLinkProps {
  orgId: string;
  incidentId: string;
  vendors: { id: string; name: string }[];
  currentVendorId: string | null;
}

/**
 * Links an existing incident to a vendor, and unlinks it.
 *
 * `relatedVendorId` has been on the model and accepted by the API the whole
 * time; the only thing missing was a way to set it. The beta user worked around
 * it by typing the vendor name into the incident title. See F-006.
 */
export function IncidentVendorLink({
  orgId,
  incidentId,
  vendors,
  currentVendorId,
}: IncidentVendorLinkProps) {
  const t = useTranslations('incidentManagement');
  const tc = useTranslations('common');
  const router = useRouter();
  const [value, setValue] = useState(currentVendorId ?? NO_VENDOR);
  const [saving, setSaving] = useState(false);

  const onChange = async (next: string) => {
    const previous = value;
    setValue(next);
    setSaving(true);

    try {
      const res = await api.patch(
        `/v1/incidents/${incidentId}`,
        // null clears the link. The DTO is a PartialType, so an omitted field
        // would leave it unchanged and unlinking would be impossible.
        { relatedVendorId: next === NO_VENDOR ? null : next },
        orgId,
      );

      if (res.error || res.status >= 400) {
        setValue(previous);
        toast.error(res.error ?? tc('error'));
        return;
      }

      toast.success(t('relatedVendorUpdated'));
      router.refresh();
    } catch (err) {
      setValue(previous);
      toast.error(err instanceof Error ? err.message : tc('error'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Select value={value} onValueChange={onChange} disabled={saving}>
      <SelectTrigger className="h-8">
        <SelectValue>
          {vendors.find((vendor) => vendor.id === value)?.name ?? t('noVendor')}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NO_VENDOR}>{t('noVendor')}</SelectItem>
        {vendors.map((vendor) => (
          <SelectItem key={vendor.id} value={vendor.id}>
            {vendor.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
