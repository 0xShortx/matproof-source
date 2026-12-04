'use client';

import { Button } from '@matproof/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@matproof/ui/dialog';
import { useRouter } from 'next/navigation';
import { useBilling } from './billing-provider';

export function UpgradeRequiredModal() {
  const router = useRouter();
  const {
    isUpgradeModalOpen,
    closeUpgradeModal,
    upgradeReason,
    organizationId,
    locale,
    trialEndsAt,
  } = useBilling();

  const trialDaysLeft = trialEndsAt
    ? Math.max(
        0,
        Math.ceil((new Date(trialEndsAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)),
      )
    : null;

  const handleUpgrade = () => {
    closeUpgradeModal();
    router.push(`/${locale}/upgrade/${organizationId}`);
  };

  return (
    <Dialog open={isUpgradeModalOpen} onOpenChange={(open) => !open && closeUpgradeModal()}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Add a payment method to continue</DialogTitle>
          <DialogDescription className="pt-2">
            {upgradeReason ??
              'This action requires an active subscription. Add a payment method to unlock it.'}
          </DialogDescription>
        </DialogHeader>

        {trialDaysLeft !== null && trialDaysLeft > 0 && (
          <div className="rounded-md border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
            You have <strong className="text-foreground">{trialDaysLeft} days</strong> left in your
            free trial. You won&apos;t be charged until the trial ends.
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={closeUpgradeModal}>
            Keep exploring
          </Button>
          <Button onClick={handleUpgrade}>Add payment method</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
