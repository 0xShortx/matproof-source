'use client';

import { useApi } from '@/hooks/use-api';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@matproof/ui/alert-dialog';
import { Button } from '@matproof/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@matproof/ui/card';
import { Input } from '@matproof/ui/input';
import { Label } from '@matproof/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@matproof/ui/select';
import { Loader2 } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';

interface Member {
  id: string;
  user: {
    name: string | null;
    email: string;
  };
}

interface TransferOwnershipProps {
  members: Member[];
  isOwner: boolean;
}

export function TransferOwnership({ members, isOwner }: TransferOwnershipProps) {
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [confirmationText, setConfirmationText] = useState('');
  const [isTransferring, setIsTransferring] = useState(false);
  const router = useRouter();
  const api = useApi();
  const t = useTranslations('settings');
  const tc = useTranslations('common');
  const tt = useTranslations('toasts');

  const handleTransfer = () => {
    if (!selectedMemberId) {
      toast.error(tt('selectOwner'));
      return;
    }
    setShowConfirmDialog(true);
  };

  const confirmTransfer = async () => {
    if (!selectedMemberId) return;

    setIsTransferring(true);

    try {
      const response = await api.post<{
        success: boolean;
        message: string;
      }>('/v1/organization/transfer-ownership', {
        newOwnerId: selectedMemberId,
      });

      if (response.error || !response.data?.success) {
        // Check for error in response.error (non-200 responses) or response.data.message (200 with success: false)
        const errorMessage = response.error || response.data?.message || tt('ownershipTransferFailed');
        toast.error(errorMessage);
        return;
      }

      toast.success(tt('ownershipTransferred'));
      setSelectedMemberId('');
      setShowConfirmDialog(false);
      setConfirmationText('');
      router.refresh();
    } catch (error) {
      console.error('Error transferring ownership:', error);
      toast.error(tt('ownershipTransferFailed'));
    } finally {
      setIsTransferring(false);
    }
  };

  // Don't show this section if user is not the owner
  if (!isOwner) {
    return null;
  }

  // Show message if there are no other members to transfer to
  if (members.length === 0) {
    return (
      <Card className="border-destructive border border-2">
        <CardHeader>
          <CardTitle>{t('transferOwnership')}</CardTitle>
          <CardDescription>
            <div className="max-w-[600px]">
              {t('transferOwnershipDescription')}
            </div>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-sm">
            {t('transferOwnershipNoMembers')}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card className="border-destructive border border-2">
        <CardHeader>
          <CardTitle>{t('transferOwnership')}</CardTitle>
          <CardDescription>
            <div className="max-w-[600px]">
              {t('transferOwnershipDescription')}
            </div>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Select value={selectedMemberId} onValueChange={setSelectedMemberId}>
            <SelectTrigger className="md:max-w-[300px]">
              <SelectValue placeholder={t('selectNewOwner')} />
            </SelectTrigger>
            <SelectContent>
              {members.map((member) => (
                <SelectItem key={member.id} value={member.id}>
                  {member.user.name || member.user.email}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
        <CardFooter className="flex justify-between">
          <div className="text-muted-foreground text-xs">
            {t('transferOwnershipHint')}
          </div>
          <Button
            variant="destructive"
            size="sm"
            onClick={handleTransfer}
            disabled={!selectedMemberId || isTransferring}
            className="hover:bg-destructive/90"
          >
            {isTransferring ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : null}
            {t('transferOwnership')}
          </Button>
        </CardFooter>
      </Card>

      <AlertDialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('transferConfirmTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('transferConfirmDescription')}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="mt-2 flex flex-col gap-2">
            <Label htmlFor="confirm-transfer">{t('transferConfirmLabel')}</Label>
            <Input
              id="confirm-transfer"
              value={confirmationText}
              onChange={(e) => setConfirmationText(e.target.value)}
              placeholder="transfer"
            />
          </div>

          <AlertDialogFooter className="mt-4">
            <AlertDialogCancel onClick={() => setConfirmationText('')}>{tc('cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmTransfer}
              disabled={confirmationText !== 'transfer' || isTransferring}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isTransferring ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : null}
              {t('transferOwnership')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

