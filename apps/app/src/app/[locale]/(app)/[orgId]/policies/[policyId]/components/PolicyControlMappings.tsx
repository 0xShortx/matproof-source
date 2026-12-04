'use client';

import { SelectPills } from '@matproof/ui/select-pills';
import { Control } from '@db';
import { Section } from '@matproof/ui';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { mapPolicyToControls } from '../actions/mapPolicyToControls';
import { unmapPolicyFromControl } from '../actions/unmapPolicyFromControl';

export const PolicyControlMappings = ({
  mappedControls,
  allControls,
  isPendingApproval,
}: {
  mappedControls: Control[];
  allControls: Control[];
  isPendingApproval: boolean;
}) => {
  const t = useTranslations('policies');
  const { policyId } = useParams<{ policyId: string }>();
  const [loading, setLoading] = useState(false);

  const mapControlsAction = useAction(mapPolicyToControls, {
    onSuccess: () => {
      toast.success(t('controlsMappedSuccess'));
    },
    onError: (err) => {
      toast.error(err.error.serverError || t('failedToMapControls'));
      setLoading(false);
    },
  });

  const unmapControlAction = useAction(unmapPolicyFromControl, {
    onSuccess: () => {
      toast.success(t('controlsUnmappedSuccess'));
      setLoading(false);
    },
    onError: (err) => {
      toast.error(err.error.serverError || t('failedToUnmapControl'));
      setLoading(false);
    },
  });

  const mappedNames = mappedControls.map((c) => c.name);

  const handleValueChange = async (selectedNames: string[]) => {
    if (isPendingApproval || loading) return;
    setLoading(true);
    const prevIds = mappedControls.map((c) => c.id);
    const nextControls = allControls.filter((c) => selectedNames.includes(c.name));
    const nextIds = nextControls.map((c) => c.id);

    const added = nextControls.filter((c) => !prevIds.includes(c.id));
    const removed = mappedControls.filter((c) => !nextIds.includes(c.id));

    try {
      if (added.length > 0) {
        await mapControlsAction.execute({
          policyId,
          controlIds: added.map((c) => c.id),
        });
      }
      if (removed.length > 0) {
        await unmapControlAction.execute({
          policyId,
          controlId: removed[0].id,
        });
      }
    } catch {
      toast.error(t('failedToUpdateControls'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Section title={t('controlMappings.title')} description={t('controlMappings.description')}>
      <SelectPills
        data={allControls.map((c) => ({ id: c.id, name: c.name }))}
        value={mappedNames}
        onValueChange={handleValueChange}
        placeholder={t('controlMappings.searchPlaceholder')}
        disabled={isPendingApproval || loading}
      />
    </Section>
  );
};
