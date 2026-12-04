import { Button } from '@matproof/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@matproof/ui/dialog';
import type { Control } from '@db';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { unmapPolicyFromControl } from '../actions/unmapPolicyFromControl';

export const PolicyControlMappingConfirmDeleteModal = ({ control }: { control: Control }) => {
  const t = useTranslations('policies');
  const tc = useTranslations('common');
  const { policyId } = useParams<{ policyId: string }>();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleUnmap = async () => {
    console.log('Unmapping control', control.id, 'from policy', policyId);
    try {
      setLoading(true);
      await unmapPolicyFromControl({
        policyId,
        controlId: control.id,
      });
      toast.success(t('controlUnmappedSuccess', { name: control.name }));
    } catch (error) {
      console.error(error);
      toast.error(t('failedToUnlinkControl'));
    } finally {
      setLoading(false);
      setOpen(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <X className="ml-2 h-3 w-3 cursor-pointer" />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('confirmUnlink')}</DialogTitle>
        </DialogHeader>
        <DialogDescription>
          {t('confirmUnlinkDescription', { name: control.name })}
        </DialogDescription>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={loading}>
            {tc('cancel')}
          </Button>
          <Button onClick={handleUnmap} disabled={loading}>
            {t('unmap')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
