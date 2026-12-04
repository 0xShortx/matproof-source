'use client';

import { createApiKeyAction } from '@/actions/organization/create-api-key-action';
import { revokeApiKeyAction } from '@/actions/organization/revoke-api-key-action';
import type { ApiKey } from '@/hooks/use-api-keys';
import { useMediaQuery } from '@matproof/ui/hooks';
import { HStack, Stack, Text } from '@matproof/ui';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@matproof/ui';
import { Add, Close, Copy, OverflowMenuVertical, Search, TrashCan } from '@matproof/ui/icons';
import { Check } from 'lucide-react';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

function ActionsCell({ apiKey }: { apiKey: ApiKey }) {
  const t = useTranslations('settings');
  const tc = useTranslations('common');
  const [deleteOpen, setDeleteOpen] = useState(false);

  const { execute, status } = useAction(revokeApiKeyAction, {
    onSuccess: () => {
      setDeleteOpen(false);
      toast.success(t('apiKeyRevoked'));
    },
    onError: () => {
      toast.error(t('failedToRevokeApiKey'));
    },
  });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            aria-label="More actions"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
          >
            <OverflowMenuVertical />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setDeleteOpen(true)}>
            <TrashCan size={16} />
            {t('revoke')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('revokeApiKey')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('revokeApiKeyConfirmation')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tc('cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => execute({ id: apiKey.id })}
              disabled={status === 'executing'}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {status === 'executing' ? t('revoking') : t('revoke')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function CreateApiKeySheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations('settings');
  const tc = useTranslations('common');
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const [name, setName] = useState('');
  const [expiration, setExpiration] = useState<'never' | '30days' | '90days' | '1year'>('never');
  const [createdApiKey, setCreatedApiKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const { execute: createApiKey, status } = useAction(createApiKeyAction, {
    onSuccess: (data) => {
      if (data.data?.data?.key) {
        setCreatedApiKey(data.data.data.key);
      }
    },
    onError: () => {
      toast.error(t('failedToCreateApiKey'));
    },
  });

  const handleSubmit = () => {
    createApiKey({ name, expiresAt: expiration });
  };

  const handleClose = () => {
    if (status !== 'executing') {
      setName('');
      setExpiration('never');
      setCreatedApiKey(null);
      setCopied(false);
      onOpenChange(false);
    }
  };

  const copyToClipboard = async () => {
    if (createdApiKey) {
      try {
        await navigator.clipboard.writeText(createdApiKey);
        setCopied(true);
        toast.success(t('apiKeyCopied'));
        setTimeout(() => setCopied(false), 2000);
      } catch {
        toast.error(t('failedToCopy'));
      }
    }
  };

  const renderForm = () => (
    <Stack gap="md">
      <Stack gap="xs">
        <Text size="sm" weight="medium">
          {tc('name')}
        </Text>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t('enterApiKeyName')}
          required
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
        />
      </Stack>
      <Stack gap="xs">
        <Text size="sm" weight="medium">
          {t('expiration')}
        </Text>
        <Select
          value={expiration}
          onValueChange={(value) =>
            setExpiration(value as 'never' | '30days' | '90days' | '1year')
          }
        >
          <SelectTrigger>
            <SelectValue placeholder={t('selectExpiration')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="never">{t('never')}</SelectItem>
            <SelectItem value="30days">{t('thirtyDays')}</SelectItem>
            <SelectItem value="90days">{t('ninetyDays')}</SelectItem>
            <SelectItem value="1year">{t('oneYear')}</SelectItem>
          </SelectContent>
        </Select>
      </Stack>
      <Button
        onClick={handleSubmit}
        disabled={status === 'executing' || !name.trim()}
        className="w-full"
      >
        {status === 'executing' ? tc('creating') : tc('create')}
      </Button>
    </Stack>
  );

  const renderCreatedKey = () => (
    <Stack gap="md">
      <Stack gap="xs">
        <Text size="sm" weight="medium">
          {t('apiKey')}
        </Text>
        <div className="relative w-full">
          <div className="overflow-hidden rounded-md bg-muted p-3 pr-10">
            <code className="break-all text-sm">{createdApiKey}</code>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={copyToClipboard}
            style={{ position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)' }}
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy size={16} />}
          </Button>
        </div>
        <Text size="xs" variant="muted">
          {t('apiKeyOnlyShownOnce')}
        </Text>
      </Stack>
      <Button onClick={handleClose} className="w-full">
        {tc('done')}
      </Button>
    </Stack>
  );

  if (isDesktop) {
    return (
      <Sheet open={open} onOpenChange={handleClose}>
        <SheetContent>
          <SheetHeader>
            <div className="flex items-center justify-between">
              <SheetTitle>{createdApiKey ? t('apiKeyCreated') : t('newApiKey')}</SheetTitle>
              <Button size="icon" variant="ghost" onClick={handleClose}>
                <Close size={20} />
              </Button>
            </div>
            <SheetDescription>
              {createdApiKey
                ? t('apiKeyCreatedDescription')
                : t('newApiKeyDescription')}
            </SheetDescription>
          </SheetHeader>
          <SheetBody>
            {createdApiKey ? renderCreatedKey() : renderForm()}
          </SheetBody>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Drawer open={open} onOpenChange={handleClose}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{createdApiKey ? t('apiKeyCreated') : t('newApiKey')}</DrawerTitle>
          <DrawerDescription>
            {createdApiKey
              ? t('apiKeyCreatedDescription')
              : t('newApiKeyDescription')}
          </DrawerDescription>
        </DrawerHeader>
        <div className="p-4">{createdApiKey ? renderCreatedKey() : renderForm()}</div>
      </DrawerContent>
    </Drawer>
  );
}

export function ApiKeysTable({ apiKeys }: { apiKeys: ApiKey[] }) {
  const t = useTranslations('settings');
  const tc = useTranslations('common');
  const [search, setSearch] = useState('');
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  const filteredApiKeys = useMemo(() => {
    if (!search.trim()) return apiKeys;
    const lowerSearch = search.toLowerCase();
    return apiKeys.filter((key) => key.name.toLowerCase().includes(lowerSearch));
  }, [apiKeys, search]);

  const formatDate = (date: string | null | undefined) => {
    if (!date) return t('never');
    return new Date(date).toISOString().slice(0, 10);
  };

  return (
    <Stack gap="md">
      {/* Toolbar */}
      <HStack justify="between" align="center" wrap="wrap" gap="3">
        <div className="w-full md:max-w-[300px]">
          <InputGroup>
            <InputGroupAddon>
              <Search size={16} />
            </InputGroupAddon>
            <InputGroupInput
              placeholder={t('searchApiKeys')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </InputGroup>
        </div>
        <Button onClick={() => setIsSheetOpen(true)}>
          <Add size={16} />
          {t('addApiKey')}
        </Button>
      </HStack>

      {/* Table */}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{tc('name')}</TableHead>
            <TableHead>{t('created')}</TableHead>
            <TableHead>{t('expires')}</TableHead>
            <TableHead>{t('lastUsed')}</TableHead>
            <TableHead style={{ width: 80 }}>{tc('actions')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filteredApiKeys.length === 0 ? (
            <TableRow>
              <TableCell colSpan={5}>
                <div className="flex items-center justify-center py-8">
                  <Text variant="muted">
                    {search ? t('noApiKeysMatchSearch') : t('noApiKeysYet')}
                  </Text>
                </div>
              </TableCell>
            </TableRow>
          ) : (
            filteredApiKeys.map((apiKey) => (
              <TableRow key={apiKey.id}>
                <TableCell>
                  <Text size="sm">{apiKey.name}</Text>
                </TableCell>
                <TableCell>
                  <Text size="sm" variant="muted">
                    {formatDate(apiKey.createdAt)}
                  </Text>
                </TableCell>
                <TableCell>
                  <Text size="sm" variant="muted">
                    {formatDate(apiKey.expiresAt)}
                  </Text>
                </TableCell>
                <TableCell>
                  <Text size="sm" variant="muted">
                    {formatDate(apiKey.lastUsedAt)}
                  </Text>
                </TableCell>
                <TableCell>
                  <div className="flex justify-center">
                    <ActionsCell apiKey={apiKey} />
                  </div>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      {/* Create Sheet */}
      <CreateApiKeySheet open={isSheetOpen} onOpenChange={setIsSheetOpen} />
    </Stack>
  );
}
