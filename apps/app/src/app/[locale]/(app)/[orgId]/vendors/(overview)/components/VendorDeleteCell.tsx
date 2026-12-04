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
import { Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import * as React from 'react';
import { toast } from 'sonner';
import { useSWRConfig } from 'swr';
import { deleteVendor } from '../actions/deleteVendor';
import type { GetVendorsResult } from '../data/queries';

type VendorRow = GetVendorsResult['data'][number];

interface VendorDeleteCellProps {
  vendor: VendorRow;
}

export const VendorDeleteCell: React.FC<VendorDeleteCellProps> = ({ vendor }) => {
  const { mutate } = useSWRConfig();
  const t = useTranslations('vendors');
  const tc = useTranslations('common');
  const [isRemoveAlertOpen, setIsRemoveAlertOpen] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);

  const handleDeleteClick = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    setIsDeleting(true);

    const response = await deleteVendor({ vendorId: vendor.id });

    if (response?.data?.success) {
      toast.success(t('vendorHasBeenDeleted', { name: vendor.name }));
      setIsRemoveAlertOpen(false);
      // Invalidate all vendors SWR caches (any key starting with 'vendors')
      mutate(
        (key) => Array.isArray(key) && key[0] === 'vendors',
        undefined,
        { revalidate: true },
      );
    } else {
      toast.error(String(response?.data?.error) || t('failedToDeleteVendor'));
    }

    setIsDeleting(false);
  };

  return (
    <>
      <div className="flex items-center justify-center">
        <Button
          variant="ghost"
          size="icon"
          onClick={(e) => {
            e.stopPropagation();
            setIsRemoveAlertOpen(true);
          }}
        >
          <Trash2 className="h-4 w-4" />
          <span className="sr-only">{tc('delete')} {vendor.name}</span>
        </Button>
      </div>
      <AlertDialog open={isRemoveAlertOpen} onOpenChange={setIsRemoveAlertOpen}>
        <AlertDialogContent onClick={(e) => e.stopPropagation()}>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('deleteVendor')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('confirmDeleteVendor', { name: vendor.name })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tc('cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteClick} disabled={isDeleting}>
              {isDeleting ? t('deleting') : tc('delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
