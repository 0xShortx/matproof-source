'use client';

import { acceptPolicy } from '@/actions/accept-policies';
import { Button } from '@matproof/ui/button';
import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

interface PolicyAcceptButtonProps {
  policyId: string;
  memberId: string;
  isAccepted: boolean;
  orgId: string;
}

export function PolicyAcceptButton({
  policyId,
  memberId,
  isAccepted,
  orgId,
}: PolicyAcceptButtonProps) {
  const t = useTranslations('policy');
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [accepted, setAccepted] = useState(isAccepted);

  const handleAccept = async () => {
    startTransition(async () => {
      try {
        const result = await acceptPolicy(policyId, memberId);
        if (result.success) {
          setAccepted(true);
          toast.success(t('policyAcceptedToast'));
          router.refresh();
          // Redirect after a short delay to show the success state
          setTimeout(() => {
            router.push(`/${orgId}`);
          }, 1000);
        } else {
          toast.error(result.error || t('failedAcceptPolicy'));
        }
      } catch (error) {
        console.error('Error accepting policy:', error);
        toast.error(t('errorAcceptingPolicy'));
      }
    });
  };

  if (accepted) {
    return (
      <Button disabled className="w-full">
        <Check className="mr-2 h-4 w-4" />
        {t('policyAccepted')}
      </Button>
    );
  }

  return (
    <Button onClick={handleAccept} disabled={isPending} className="w-full">
      {isPending ? t('accepting') : t('acceptPolicy')}
    </Button>
  );
}
