'use client';

import { regeneratePolicyAction } from '@/app/[locale]/(app)/[orgId]/policies/[policyId]/actions/regenerate-policy';
import { generatePolicyPDF } from '@/lib/pdf-generator';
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
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@matproof/ui/dropdown-menu';
import { Icons } from '@matproof/ui/icons';
import type { Policy, Member, User } from '@db';
import type { JSONContent } from '@tiptap/react';
import { usePathname, useRouter } from '@/i18n/navigation';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { AuditLogWithRelations } from '../data';

export function PolicyHeaderActions({ 
  policy,
  logs
}: { 
  policy: (Policy & { approver: (Member & { user: User }) | null }) | null;
  logs: AuditLogWithRelations[];
}) {
  const t = useTranslations('policies');
  const router = useRouter();
  // usePathname() from next-intl is locale-stripped; the i18n router re-adds
  // the locale on push(). Using window.location.pathname here would double it
  // (e.g. /fr/fr/...) and 404.
  const pathname = usePathname();
  const [isRegenerateConfirmOpen, setRegenerateConfirmOpen] = useState(false);
  // Delete flows through query param to existing dialog in PolicyOverview
  const regenerate = useAction(regeneratePolicyAction, {
    onSuccess: () => toast.success(t('regenerationTriggered')),
    onError: () => toast.error(t('failedToTriggerRegeneration')),
  });

  const updateQueryParam = ({ key, value }: { key: string; value: string }) => {
    const params = new URLSearchParams(window.location.search);
    params.set(key, value);
    router.push(`${pathname}?${params.toString()}`);
  };

  const handleDownloadPDF = () => {
    try {
      if (!policy || !policy.content) {
        toast.error(t('policyContentNotAvailable'));
        return;
      }

      // Convert policy content to JSONContent array if needed
      let policyContent: JSONContent[];
      if (Array.isArray(policy.content)) {
        policyContent = policy.content as JSONContent[];
      } else if (typeof policy.content === 'object' && policy.content !== null) {
        policyContent = [policy.content as JSONContent];
      } else {
        toast.error(t('invalidPolicyContentFormat'));
        return;
      }

      // Generate and download the PDF
      generatePolicyPDF(policyContent as any, logs, policy.name || 'Policy Document');
    } catch (error) {
      console.error('Error downloading policy PDF:', error);
      toast.error(t('failedToGeneratePdf'));
    }
  };

  if (!policy) return null;

  const isPendingApproval = !!policy.approverId;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon" variant="ghost" className="m-0 size-auto p-2">
            <Icons.Settings className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setRegenerateConfirmOpen(true)} disabled={isPendingApproval}>
            <Icons.AI className="mr-2 h-4 w-4" /> {t('actions.regenerate')}
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => {
              updateQueryParam({ key: 'policy-overview-sheet', value: 'true' });
            }}
          >
            <Icons.Edit className="mr-2 h-4 w-4" /> {t('actions.edit')}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => handleDownloadPDF()}
          >
            <Icons.Download className="mr-2 h-4 w-4" /> {t('actions.downloadPdf')}
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => {
              updateQueryParam({ key: 'archive-policy-sheet', value: 'true' });
            }}
          >
            <Icons.InboxCustomize className="mr-2 h-4 w-4" /> {t('actions.archiveRestore')}
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => {
              updateQueryParam({ key: 'delete-policy', value: 'true' });
            }}
            className="text-destructive"
          >
            <Icons.Delete className="mr-2 h-4 w-4" /> {t('actions.delete')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Regenerate Confirmation Dialog */}
      <Dialog open={isRegenerateConfirmOpen} onOpenChange={setRegenerateConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('regenerateDialog.title')}</DialogTitle>
            <DialogDescription>
              {t('regenerateDialog.description')}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRegenerateConfirmOpen(false)}>
              {t('regenerateDialog.cancel')}
            </Button>
            <Button
              onClick={() => {
                regenerate.execute({ policyId: policy.id });
                setRegenerateConfirmOpen(false);
              }}
              disabled={regenerate.status === 'executing'}
            >
              {regenerate.status === 'executing' ? t('regenerateDialog.working') : t('regenerateDialog.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
