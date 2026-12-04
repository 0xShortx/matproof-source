'use client';

import { useIntegrationMutations } from '@/hooks/use-integration-platform';
import { Button } from '@matproof/ui/button';
import { cn } from '@matproof/ui/cn';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@matproof/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@matproof/ui/tabs';
import { Loader2, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { disconnectCloudAction } from '../actions/disconnect-cloud';
import { isCloudProviderSlug } from '../constants';

interface CloudProvider {
  id: string; // Provider slug (aws, gcp, azure)
  connectionId: string; // The actual connection ID
  name: string;
  status: string;
  accountId?: string;
  regions?: string[];
  isLegacy?: boolean;
}

interface CloudSettingsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  connectedProviders: CloudProvider[];
  onUpdate: () => void;
}

/**
 * Get the appropriate text color class based on connection status
 */
const getStatusColorClass = (status: string): string => {
  switch (status.toLowerCase()) {
    case 'active':
      return 'text-green-600 dark:text-green-400';
    case 'error':
      return 'text-red-600 dark:text-red-400';
    case 'pending':
      return 'text-amber-600 dark:text-amber-400';
    case 'paused':
    case 'disconnected':
      return 'text-muted-foreground';
    default:
      return 'text-muted-foreground';
  }
};

export function CloudSettingsModal({
  open,
  onOpenChange,
  connectedProviders,
  onUpdate,
}: CloudSettingsModalProps) {
  const t = useTranslations('cloudTests');
  const tc = useTranslations('common');
  const [activeTab, setActiveTab] = useState<string>(connectedProviders[0]?.connectionId || 'aws');
  const [isDeleting, setIsDeleting] = useState(false);
  const { deleteConnection } = useIntegrationMutations();

  const handleDisconnect = async (provider: CloudProvider) => {
    if (
      !confirm(
        t('confirmDisconnect'),
      )
    ) {
      return;
    }

    try {
      setIsDeleting(true);

      if (provider.isLegacy) {
        // Legacy providers use the old Integration table
        if (!isCloudProviderSlug(provider.id)) {
          toast.error(t('unsupportedLegacyProvider'));
          return;
        }

        const legacyResult = await disconnectCloudAction({
          cloudProvider: provider.id,
          integrationId: provider.connectionId,
        });
        if (legacyResult?.data?.success) {
          toast.success(t('cloudProviderDisconnected'));
          onUpdate();
          onOpenChange(false);
          return;
        }

        toast.error(legacyResult?.data?.error || t('failedToDisconnect'));
        return;
      }

      // New platform providers use the IntegrationConnection table
      const result = await deleteConnection(provider.connectionId);
      if (result.success) {
        toast.success(t('cloudProviderDisconnected'));
        onUpdate();
        onOpenChange(false);
      } else {
        toast.error(result.error || t('failedToDisconnect'));
      }
    } catch (error) {
      console.error('Disconnect error:', error);
      toast.error(t('unexpectedError'));
    } finally {
      setIsDeleting(false);
    }
  };

  if (connectedProviders.length === 0) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t('manageCloudConnections')}</DialogTitle>
          <DialogDescription>
            {t('manageCloudConnectionsDescription')}
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList
            className="grid w-full"
            style={{ gridTemplateColumns: `repeat(${connectedProviders.length}, 1fr)` }}
          >
            {connectedProviders.map((provider) => (
              <TabsTrigger key={provider.connectionId} value={provider.connectionId}>
                {provider.name}
              </TabsTrigger>
            ))}
          </TabsList>

          {connectedProviders.map((provider) => (
            <TabsContent
              key={provider.connectionId}
              value={provider.connectionId}
              className="space-y-4"
            >
              <div className="bg-muted/50 rounded-lg border p-4">
                <p className="text-muted-foreground text-sm">
                  {t('providerConnectedSecure', { name: provider.name })}
                </p>
                {(provider.accountId || provider.regions?.length) && (
                  <div className="mt-2 text-xs text-muted-foreground space-y-1">
                    {provider.accountId && <p>{t('account')}: {provider.accountId}</p>}
                    {provider.regions?.length && <p>{t('regions')}: {provider.regions.join(', ')}</p>}
                  </div>
                )}
              </div>

              <div className="rounded-lg border p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{t('connectionStatus')}</span>
                  <span className={cn('text-sm capitalize', getStatusColorClass(provider.status))}>
                    {provider.status}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {t('updateCredentialsHint')}
                </p>
              </div>

              <DialogFooter className="flex justify-end">
                <Button
                  variant="destructive"
                  onClick={() => handleDisconnect(provider)}
                  disabled={isDeleting}
                >
                  {isDeleting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {t('disconnecting')}
                    </>
                  ) : (
                    <>
                      <Trash2 className="mr-2 h-4 w-4" />
                      {t('disconnect')}
                    </>
                  )}
                </Button>
              </DialogFooter>
            </TabsContent>
          ))}
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
