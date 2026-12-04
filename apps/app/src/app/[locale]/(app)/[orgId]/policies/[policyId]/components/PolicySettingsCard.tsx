'use client';

import type { Member, Policy, User } from '@db';
import { Section } from '@matproof/ui';
import { Badge } from '@matproof/ui/badge';
import { Link } from '@/i18n/navigation';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { UpdatePolicyOverview } from './UpdatePolicyOverview';

interface PolicySettingsCardProps {
  policy: (Policy & { approver: (Member & { user: User }) | null }) | null;
  assignees: (Member & { user: User })[];
  isPendingApproval: boolean;
  onMutate?: () => void;
  frameworks?: { id: string; name: string; instanceId: string | null }[];
}

export function PolicySettingsCard({
  policy,
  assignees,
  isPendingApproval,
  onMutate,
  frameworks,
}: PolicySettingsCardProps) {
  const t = useTranslations('policies');
  const params = useParams<{ orgId: string }>();

  if (!policy) {
    return null;
  }

  return (
    <Section title={t('settings.title')}>
      {frameworks && frameworks.length > 0 && (
        <div className="mb-4 flex items-center gap-2 flex-wrap">
          <span className="text-sm text-muted-foreground">{t('settings.frameworks')}:</span>
          {frameworks.map((fw) =>
            fw.instanceId ? (
              <Link key={fw.id} href={`/${params.orgId}/frameworks/${fw.instanceId}`}>
                <Badge variant="secondary" className="cursor-pointer hover:bg-secondary/80 transition-colors">
                  {fw.name}
                </Badge>
              </Link>
            ) : (
              <Badge key={fw.id} variant="secondary">
                {fw.name}
              </Badge>
            ),
          )}
        </div>
      )}
      <UpdatePolicyOverview
        key={`${policy.id}-${policy.status}-${policy.assigneeId ?? 'none'}-${policy.department ?? 'none'}-${policy.frequency ?? 'none'}-${policy.approverId ?? 'none'}`}
        isPendingApproval={isPendingApproval}
        policy={policy}
        assignees={assignees}
        onMutate={onMutate}
      />
    </Section>
  );
}
