'use client';

import { archivePolicyAction } from '@/actions/policies/archive-policy';
import { Button } from '@matproof/ui/button';
import { Drawer, DrawerContent, DrawerTitle } from '@matproof/ui/drawer';
import { useMediaQuery } from '@matproof/ui/hooks';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@matproof/ui/sheet';
import { Policy } from '@db';
import { ArchiveIcon, ArchiveRestoreIcon, X } from 'lucide-react';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { useQueryState } from 'nuqs';
import { toast } from 'sonner';

export function PolicyArchiveSheet({ policy, onMutate }: { policy: Policy; onMutate?: () => void }) {
  const t = useTranslations('policies');
  const router = useRouter();
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const [open, setOpen] = useQueryState('archive-policy-sheet');
  const isOpen = Boolean(open);
  const isArchived = policy.isArchived;

  const archivePolicy = useAction(archivePolicyAction, {
    onSuccess: (result) => {
      if (result) {
        toast.success(t('policyArchivedSuccess'));
        // Redirect to policies list after successful archive
        router.push(`/${policy.organizationId}/policies`);
      } else {
        toast.success(t('policyRestoredSuccess'));
        // Stay on the policy page after restore
        onMutate?.();
      }
      handleOpenChange(false);
    },
    onError: () => {
      toast.error(t('failedToUpdateArchiveStatus'));
    },
  });

  const handleOpenChange = (open: boolean) => {
    setOpen(open ? 'true' : null);
  };

  const handleAction = () => {
    archivePolicy.execute({
      id: policy.id,
      action: isArchived ? 'restore' : 'archive',
      entityId: policy.id,
    });
  };

  const content = (
    <div className="space-y-6">
      <p className="text-muted-foreground text-sm">
        {isArchived
          ? t('archiveSheet.restoreConfirm')
          : t('archiveSheet.archiveConfirm')}
      </p>
      <div className="flex justify-end gap-2">
        <Button
          variant="outline"
          onClick={() => handleOpenChange(false)}
          disabled={archivePolicy.status === 'executing'}
        >
          {t('archiveSheet.cancel')}
        </Button>
        <Button
          variant={isArchived ? 'default' : 'destructive'}
          onClick={handleAction}
          disabled={archivePolicy.status === 'executing'}
        >
          {archivePolicy.status === 'executing' ? (
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
              {isArchived ? t('archiveSheet.restore') : t('archiveSheet.archive')}
            </span>
          ) : (
            <span className="flex items-center gap-2">
              {isArchived ? (
                <>
                  <ArchiveRestoreIcon className="h-3 w-3" />
                  {t('archiveSheet.restore')}
                </>
              ) : (
                <>
                  <ArchiveIcon className="h-3 w-3" />
                  {t('archiveSheet.archive')}
                </>
              )}
            </span>
          )}
        </Button>
      </div>
    </div>
  );

  if (isDesktop) {
    return (
      <Sheet open={isOpen} onOpenChange={handleOpenChange}>
        <SheetContent>
          <SheetHeader className="mb-6">
            <div className="flex flex-row items-center justify-between">
              <SheetTitle>{isArchived ? t('archiveSheet.restoreTitle') : t('archiveSheet.archiveTitle')}</SheetTitle>
              <Button
                size="icon"
                variant="ghost"
                className="m-0 size-auto p-0 hover:bg-transparent"
                onClick={() => setOpen(null)}
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
            <SheetDescription>{policy.name}</SheetDescription>
          </SheetHeader>
          {content}
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Drawer open={isOpen} onOpenChange={handleOpenChange}>
      <DrawerTitle hidden>{isArchived ? t('archiveSheet.restoreTitle') : t('archiveSheet.archiveTitle')}</DrawerTitle>
      <DrawerContent className="p-6">
        <div className="mb-4">
          <h3 className="text-lg font-medium">
            {isArchived ? t('archiveSheet.restoreTitle') : t('archiveSheet.archiveTitle')}
          </h3>
          <p className="text-muted-foreground mt-1 text-sm">{policy.name}</p>
        </div>
        {content}
      </DrawerContent>
    </Drawer>
  );
}
