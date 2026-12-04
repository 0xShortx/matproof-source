'use client';

import { Avatar, AvatarFallback } from '@matproof/ui/avatar';
import { Badge } from '@matproof/ui/badge';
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
import type { Invitation } from '@db';
import { Clock, MoreHorizontal, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useState } from 'react';

interface PendingInvitationRowProps {
  invitation: Invitation & {
    role: string;
    createdAt?: Date;
  };
  onCancel: (invitationId: string) => Promise<void>;
  canCancel: boolean;
}

export function PendingInvitationRow({
  invitation,
  onCancel,
  canCancel,
}: PendingInvitationRowProps) {
  const t = useTranslations('people');
  const tc = useTranslations('common');
  const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [pendingRemove, setPendingRemove] = useState(false);

  const handleCancelDialogOpenChange = (open: boolean) => {
    setIsCancelDialogOpen(open);
  };

  const handleOpenCancelDialog = () => {
    setDropdownOpen(false);
    setIsCancelDialogOpen(true);
  };

  const handleCancelClick = () => {
    setPendingRemove(true);
    setIsCancelDialogOpen(false);
  };

  useEffect(() => {
    if (pendingRemove && !isCancelDialogOpen) {
      (async () => {
        setIsCancelling(true);
        await onCancel(invitation.id);
        setIsCancelling(false);
        setPendingRemove(false);
      })();
    }
  }, [pendingRemove, isCancelDialogOpen, onCancel, invitation.id]);

  const roleDisplay = useMemo(() => {
    return invitation.role;
  }, [invitation.role]);

  return (
    <>
      <div className="hover:bg-muted/50 flex items-center justify-between p-4">
        <div className="flex items-center gap-3">
          <Avatar>
            <AvatarFallback>{invitation.email.charAt(0).toUpperCase()}</AvatarFallback>
          </Avatar>
          <div>
            <div className="flex items-center gap-2 font-medium">
              <span>{invitation.email}</span>
              <Badge variant="outline" className="hidden md:flex items-center gap-1 text-xs">
                <Clock className="mr-1 h-3 w-3" />
                {t('pending')}
              </Badge>
            </div>
            {/* No secondary email line for invitations */}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="max-w-[150px] flex-wrap justify-end gap-1 hidden md:flex">
            {(Array.isArray(invitation.role)
              ? invitation.role
              : typeof invitation.role === 'string' && invitation.role.includes(',')
                ? invitation.role.split(',')
                : [invitation.role]
            ).map((role: string) => (
              <Badge key={role} variant="secondary" className="text-xs">
                {role.charAt(0).toUpperCase() + role.slice(1)}
              </Badge>
            ))}
          </div>
          <DropdownMenu open={dropdownOpen} onOpenChange={setDropdownOpen}>
            <DropdownMenuTrigger
              asChild
              disabled={isCancelling || !canCancel}
            >
              <Button aria-label="More actions" variant="ghost" className="data-[state=open]:bg-muted flex h-8 w-8 p-0">
                <MoreHorizontal className="h-4 w-4" />
                <span className="sr-only">{t('openMenu')}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                className="text-destructive focus:text-destructive focus:bg-destructive/10"
                onSelect={handleOpenCancelDialog}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                <span>{t('cancelInvitation')}</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <Dialog open={isCancelDialogOpen} onOpenChange={handleCancelDialogOpenChange}>
        <DialogContent
          className="space-y-4 py-4"
          onInteractOutside={(e) => e.preventDefault()}
          showCloseButton={false}
        >
          <DialogHeader>
            <DialogTitle>{t('cancelInvitation')}</DialogTitle>
            <DialogDescription>
              {t('cancelInvitationConfirm', { email: invitation.email })}
            </DialogDescription>
          </DialogHeader>
          <p className="text-muted-foreground mt-1 text-xs">{t('actionCannotBeUndone')}</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCancelDialogOpen(false)}>
              {tc('cancel')}
            </Button>
            <Button variant="destructive" onClick={handleCancelClick} disabled={isCancelling}>
              {tc('confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
