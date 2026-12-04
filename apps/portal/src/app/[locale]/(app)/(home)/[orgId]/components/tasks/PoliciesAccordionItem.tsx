'use client';

import { acceptAllPolicies } from '@/actions/accept-policies';
import { AccordionContent, AccordionItem, AccordionTrigger } from '@matproof/ui/accordion';
import { Button } from '@matproof/ui/button';
import { cn } from '@matproof/ui/cn';
import type { Member, Policy } from '@db';
import { CheckCircle2, Circle, FileText } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link, useRouter } from '@/i18n/navigation';
import { useState } from 'react';
import { toast } from 'sonner';

interface PoliciesAccordionItemProps {
  policies: Policy[];
  member: Member;
}

export function PoliciesAccordionItem({ policies, member }: PoliciesAccordionItemProps) {
  const t = useTranslations('tasks');
  const router = useRouter();
  const [acceptedPolicies, setAcceptedPolicies] = useState<string[]>(
    policies.filter((p) => p.signedBy.includes(member.id)).map((p) => p.id),
  );
  const [isAcceptingAll, setIsAcceptingAll] = useState(false);

  const hasAcceptedPolicies = policies.length === 0 || acceptedPolicies.length === policies.length;

  const handleAcceptAllPolicies = async () => {
    setIsAcceptingAll(true);
    try {
      const unacceptedPolicyIds = policies
        .filter((p) => !acceptedPolicies.includes(p.id))
        .map((p) => p.id);

      const result = await acceptAllPolicies(unacceptedPolicyIds, member.id);

      if (result.success) {
        setAcceptedPolicies([...acceptedPolicies, ...unacceptedPolicyIds]);
        toast.success(t('allPoliciesAcceptedToast'));
        router.refresh();
      } else {
        toast.error(result.error || t('failedAcceptPolicies'));
      }
    } catch (error) {
      console.error('Error accepting all policies:', error);
      toast.error(t('errorAcceptingPolicies'));
    } finally {
      setIsAcceptingAll(false);
    }
  };

  return (
    <AccordionItem value="policies" className="border rounded-xs">
      <AccordionTrigger className="px-4 hover:no-underline [&[data-state=open]]:pb-2">
        <div className="flex items-center gap-3">
          {hasAcceptedPolicies ? (
            <CheckCircle2 className="text-primary h-5 w-5" />
          ) : (
            <Circle className="text-muted-foreground h-5 w-5" />
          )}
          <span
            className={cn('text-base', hasAcceptedPolicies && 'text-muted-foreground line-through')}
          >
            {t('acceptPolicies')}
          </span>
        </div>
      </AccordionTrigger>
      <AccordionContent className="px-4 pb-4">
        <div className="space-y-4">
          {policies.length > 0 ? (
            <>
              <p className="text-muted-foreground text-sm">
                {t('reviewPolicies')}
              </p>
              <div>
                {policies.map((policy) => {
                  const isAccepted = acceptedPolicies.includes(policy.id);

                  return (
                    <div key={policy.id} className="underline flex gap-2 items-center">
                      <Link
                        href={`/${member.organizationId}/policy/${policy.id}`}
                        className="hover:text-primary flex items-center gap-2 text-sm transition-colors"
                      >
                        <FileText className="text-muted-foreground h-4 w-4" />
                        <span className={cn(isAccepted && 'line-through')}>{policy.name}</span>
                      </Link>
                      {isAccepted && <CheckCircle2 className="text-primary h-3 w-3" />}
                    </div>
                  );
                })}
              </div>
              <Button
                size="sm"
                onClick={handleAcceptAllPolicies}
                disabled={hasAcceptedPolicies || isAcceptingAll}
              >
                {isAcceptingAll
                  ? t('acceptingAll')
                  : hasAcceptedPolicies
                    ? t('allPoliciesAccepted')
                    : t('acceptAll')}
              </Button>
            </>
          ) : (
            <p className="text-muted-foreground text-sm">{t('noPolicies')}</p>
          )}
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}
