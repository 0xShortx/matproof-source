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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@matproof/ui/dropdown-menu';
import { Icons } from '@matproof/ui/icons';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { regenerateFullPoliciesAction } from '../actions/regenerate-full-policies';

export function FullPolicyHeaderActions() {
  const t = useTranslations('policies');
  const tc = useTranslations('common');
  const [isRegenerateConfirmOpen, setRegenerateConfirmOpen] = useState(false);

  const regenerate = useAction(regenerateFullPoliciesAction, {
    onSuccess: () => {
      toast.success(t('regenerationStarted'));
      setRegenerateConfirmOpen(false);
    },
    onError: (error) => {
      toast.error(error.error.serverError || t('failedToRegeneratePolicies'));
    },
  });

  const handleRegenerate = async () => {
    await regenerate.execute({});
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon" variant="ghost" className="m-0 size-auto p-2">
            <Icons.Settings className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setRegenerateConfirmOpen(true)}>
            <Icons.AI className="mr-2 h-4 w-4" /> {t('regenerateAllPolicies')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Regenerate Confirmation Dialog */}
      <Dialog open={isRegenerateConfirmOpen} onOpenChange={setRegenerateConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('regenerateAllPoliciesTitle')}</DialogTitle>
            <DialogDescription>
              {t('regenerateAllPoliciesDescription')}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setRegenerateConfirmOpen(false)}
              disabled={regenerate.status === 'executing'}
            >
              {tc('cancel')}
            </Button>
            <Button onClick={handleRegenerate} disabled={regenerate.status === 'executing'}>
              {regenerate.status === 'executing' ? t('working') : tc('confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
