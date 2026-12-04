'use client';

import { saveStrideAnalysisAction } from '@/actions/assets/save-stride-analysis';
import { Button } from '@matproof/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@matproof/ui/card';
import { Checkbox } from '@matproof/ui/checkbox';
import { Textarea } from '@matproof/ui/textarea';
import { Loader2, Shield } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useAction } from 'next-safe-action/hooks';
import { useState } from 'react';
import { toast } from 'sonner';

type StrideAnalysis = {
  spoofing: boolean;
  tampering: boolean;
  repudiation: boolean;
  informationDisclosure: boolean;
  denialOfService: boolean;
  elevationOfPrivilege: boolean;
  spoofingNotes: string | null;
  tamperingNotes: string | null;
  repudiationNotes: string | null;
  informationDisclosureNotes: string | null;
  denialOfServiceNotes: string | null;
  elevationOfPrivilegeNotes: string | null;
  reviewedAt: Date | null;
};

interface StrideAnalysisFormProps {
  assetId: string;
  initial: StrideAnalysis | null;
  reviewerName: string | null;
}

type StrideKey =
  | 'spoofing'
  | 'tampering'
  | 'repudiation'
  | 'informationDisclosure'
  | 'denialOfService'
  | 'elevationOfPrivilege';

const STRIDE_KEYS: StrideKey[] = [
  'spoofing',
  'tampering',
  'repudiation',
  'informationDisclosure',
  'denialOfService',
  'elevationOfPrivilege',
];

const notesField = (key: StrideKey) =>
  `${key}Notes` as
    | 'spoofingNotes'
    | 'tamperingNotes'
    | 'repudiationNotes'
    | 'informationDisclosureNotes'
    | 'denialOfServiceNotes'
    | 'elevationOfPrivilegeNotes';

export function StrideAnalysisForm({ assetId, initial, reviewerName }: StrideAnalysisFormProps) {
  const t = useTranslations('securityHub.assets.stride');

  const [values, setValues] = useState(() => ({
    spoofing: initial?.spoofing ?? false,
    tampering: initial?.tampering ?? false,
    repudiation: initial?.repudiation ?? false,
    informationDisclosure: initial?.informationDisclosure ?? false,
    denialOfService: initial?.denialOfService ?? false,
    elevationOfPrivilege: initial?.elevationOfPrivilege ?? false,
    spoofingNotes: initial?.spoofingNotes ?? '',
    tamperingNotes: initial?.tamperingNotes ?? '',
    repudiationNotes: initial?.repudiationNotes ?? '',
    informationDisclosureNotes: initial?.informationDisclosureNotes ?? '',
    denialOfServiceNotes: initial?.denialOfServiceNotes ?? '',
    elevationOfPrivilegeNotes: initial?.elevationOfPrivilegeNotes ?? '',
  }));

  const save = useAction(saveStrideAnalysisAction, {
    onSuccess: () => {
      toast.success(t('saveSuccess'));
    },
    onError: () => {
      toast.error(t('saveError'));
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    save.execute({
      assetId,
      spoofing: values.spoofing,
      tampering: values.tampering,
      repudiation: values.repudiation,
      informationDisclosure: values.informationDisclosure,
      denialOfService: values.denialOfService,
      elevationOfPrivilege: values.elevationOfPrivilege,
      spoofingNotes: values.spoofingNotes || null,
      tamperingNotes: values.tamperingNotes || null,
      repudiationNotes: values.repudiationNotes || null,
      informationDisclosureNotes: values.informationDisclosureNotes || null,
      denialOfServiceNotes: values.denialOfServiceNotes || null,
      elevationOfPrivilegeNotes: values.elevationOfPrivilegeNotes || null,
    });
  };

  const appliesCount = STRIDE_KEYS.filter((k) => values[k]).length;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-muted-foreground" />
              <CardTitle>{t('title')}</CardTitle>
            </div>
            <CardDescription className="mt-1">{t('description')}</CardDescription>
          </div>
          <div className="text-right text-xs text-muted-foreground">
            {initial?.reviewedAt ? (
              <>
                <p>
                  {t('lastReviewedAt', {
                    date: new Date(initial.reviewedAt).toLocaleDateString(),
                  })}
                </p>
                {reviewerName && <p>{t('lastReviewedBy', { name: reviewerName })}</p>}
              </>
            ) : (
              <p>{t('neverReviewed')}</p>
            )}
            <p className="mt-1">{t('appliesCount', { count: appliesCount, total: 6 })}</p>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {STRIDE_KEYS.map((key) => {
            const notesKey = notesField(key);
            return (
              <div
                key={key}
                className={`rounded-md border p-3 transition-colors ${
                  values[key] ? 'border-destructive/30 bg-destructive/10' : 'border-border'
                }`}
              >
                <label className="flex cursor-pointer items-start gap-3">
                  <Checkbox
                    checked={values[key]}
                    onCheckedChange={(checked) =>
                      setValues((prev) => ({ ...prev, [key]: checked === true }))
                    }
                    className="mt-1"
                  />
                  <div className="flex-1">
                    <p className="font-medium">{t(`categories.${key}.title`)}</p>
                    <p className="text-xs text-muted-foreground">
                      {t(`categories.${key}.description`)}
                    </p>
                  </div>
                </label>
                {values[key] && (
                  <div className="mt-3 pl-7">
                    <Textarea
                      placeholder={t('notesPlaceholder')}
                      value={values[notesKey]}
                      onChange={(e) =>
                        setValues((prev) => ({ ...prev, [notesKey]: e.target.value }))
                      }
                      rows={2}
                    />
                  </div>
                )}
              </div>
            );
          })}

          <div className="flex justify-end">
            <Button type="submit" disabled={save.isExecuting}>
              {save.isExecuting && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              {t('save')}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
