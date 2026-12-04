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
import { SelectAssignee } from '@/components/SelectAssignee';
import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Member, User } from '@db';

interface SubmitApprovalDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ownerAdminMembers: (Member & { user: User })[];
  selectedApproverId: string | null;
  onApproverChange: (id: string | null) => void;
  onSubmit: () => void;
  isSubmitting: boolean;
}

export function SubmitApprovalDialog({
  open,
  onOpenChange,
  ownerAdminMembers,
  selectedApproverId,
  onApproverChange,
  onSubmit,
  isSubmitting,
}: SubmitApprovalDialogProps) {
  const t = useTranslations('questionnaire');
  const tc = useTranslations('common');
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('submitForApproval')}</DialogTitle>
          <DialogDescription>{t('selectApproverSoa')}</DialogDescription>
        </DialogHeader>
        <SelectAssignee
          assignees={ownerAdminMembers}
          assigneeId={selectedApproverId}
          onAssigneeChange={onApproverChange}
          withTitle={false}
        />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {tc('cancel')}
          </Button>
          <Button
            onClick={onSubmit}
            disabled={isSubmitting || !selectedApproverId}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t('submitting')}
              </>
            ) : (
              t('confirmAndSubmit')
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

