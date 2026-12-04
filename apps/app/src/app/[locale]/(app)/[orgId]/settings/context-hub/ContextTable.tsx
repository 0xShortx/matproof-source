'use client';

import { deleteContextEntryAction } from '@/actions/context-hub/delete-context-entry-action';
import { updateContextEntryAction } from '@/actions/context-hub/update-context-entry-action';
import { isJSON } from '@/lib/utils';
import { useMediaQuery } from '@matproof/ui/hooks';
import type { Context } from '@db';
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
import {
  Add,
  Close,
  Edit,
  OverflowMenuVertical,
  Search,
  TrashCan,
} from '@matproof/ui/icons';
import { Check, Loader2 } from 'lucide-react';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { ContextForm } from './components/context-form';

// Editable answer cell - click to edit
function EditableAnswerCell({ context }: { context: Context }) {
  const [isEditing, setIsEditing] = useState(false);
  const [value, setValue] = useState(context.answer);
  const [structuredValue, setStructuredValue] = useState<Record<string, string> | null>(null);
  const [arrayValue, setArrayValue] = useState<Record<string, string>[] | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const t = useTranslations('settings');
  const tc = useTranslations('common');

  const { execute, status } = useAction(updateContextEntryAction, {
    onSuccess: () => {
      setIsEditing(false);
      toast.success(t('answerUpdated'));
    },
    onError: () => {
      setValue(context.answer);
      toast.error(t('failedToUpdateAnswer'));
    },
  });

  // Parse structured data when entering edit mode
  useEffect(() => {
    if (isEditing && isJSON(context.answer)) {
      const parsed = JSON.parse(context.answer);
      if (Array.isArray(parsed)) {
        setArrayValue(parsed);
        setStructuredValue(null);
      } else if (typeof parsed === 'object') {
        setStructuredValue(parsed);
        setArrayValue(null);
      }
    }
  }, [isEditing, context.answer]);

  useEffect(() => {
    if (isEditing && textareaRef.current && !structuredValue && !arrayValue) {
      textareaRef.current.focus();
      textareaRef.current.select();
    }
  }, [isEditing, structuredValue, arrayValue]);

  // Reset value when context changes
  useEffect(() => {
    setValue(context.answer);
  }, [context.answer]);

  const handleSave = useCallback(() => {
    let finalValue = value;

    // Convert structured data back to JSON
    if (arrayValue) {
      finalValue = JSON.stringify(arrayValue);
    } else if (structuredValue) {
      finalValue = JSON.stringify(structuredValue);
    }

    if (finalValue.trim() && finalValue !== context.answer) {
      execute({ id: context.id, question: context.question, answer: finalValue });
    } else {
      setIsEditing(false);
      setValue(context.answer);
    }
  }, [value, arrayValue, structuredValue, context.answer, context.id, context.question, execute]);

  const handleCancel = useCallback(() => {
    setValue(context.answer);
    setStructuredValue(null);
    setArrayValue(null);
    setIsEditing(false);
  }, [context.answer]);

  // Update a field in structured object
  const updateStructuredField = (key: string, newValue: string) => {
    if (structuredValue) {
      setStructuredValue({ ...structuredValue, [key]: newValue });
    }
  };

  // Update a field in array item
  const updateArrayItem = (index: number, key: string, newValue: string) => {
    if (arrayValue) {
      const newArray = [...arrayValue];
      newArray[index] = { ...newArray[index], [key]: newValue };
      setArrayValue(newArray);
    }
  };

  // Add new item to array
  const addArrayItem = () => {
    if (arrayValue) {
      let template: Record<string, string>;
      if (arrayValue.length > 0) {
        template = Object.keys(arrayValue[0]).reduce((acc, key) => ({ ...acc, [key]: '' }), {});
      } else {
        if (
          context.question.toLowerCase().includes('c-suite') ||
          context.question.toLowerCase().includes('executive')
        ) {
          template = { name: '', title: '' };
        } else {
          template = { name: '', value: '' };
        }
      }
      setArrayValue([...arrayValue, template]);
    }
  };

  // Remove item from array
  const removeArrayItem = (index: number) => {
    if (arrayValue && arrayValue.length > 1) {
      setArrayValue(arrayValue.filter((_, i) => i !== index));
    }
  };

  if (isEditing) {
    // Render array editor
    if (arrayValue) {
      return (
        <Stack gap="sm">
          <Stack gap="xs">
            {arrayValue.length === 0 && (
              <Text variant="muted" size="sm">
                No items. Click &quot;Add Item&quot; to start.
              </Text>
            )}
            {arrayValue.map((item, index) => {
              const keys = Object.keys(item);
              return (
                <div key={index} className="flex items-center gap-2 rounded-md bg-muted/30 p-2">
                  {keys.map((key) => (
                    <input
                      key={key}
                      type="text"
                      value={item[key] || ''}
                      onChange={(e) => updateArrayItem(index, key, e.target.value)}
                      placeholder={key}
                      className="flex-1 rounded border border-input bg-background px-2 py-1 text-sm"
                      disabled={status === 'executing'}
                    />
                  ))}
                  {arrayValue.length > 1 && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeArrayItem(index)}
                      disabled={status === 'executing'}
                    >
                      <TrashCan size={14} />
                    </Button>
                  )}
                </div>
              );
            })}
          </Stack>
          <Button
            variant="outline"
            size="sm"
            onClick={addArrayItem}
            disabled={status === 'executing'}
          >
            <Add size={14} />
            {t('addItem')}
          </Button>
          <HStack gap="2">
            <Button
              size="sm"
              variant="outline"
              onClick={handleCancel}
              disabled={status === 'executing'}
            >
              {tc('cancel')}
            </Button>
            <Button size="sm" onClick={handleSave} disabled={status === 'executing'}>
              {status === 'executing' ? (
                <Loader2 className="mr-1 h-4 w-4 animate-spin" />
              ) : (
                <Check className="mr-1 h-4 w-4" />
              )}
              {tc('save')}
            </Button>
          </HStack>
        </Stack>
      );
    }

    // Render object editor
    if (structuredValue) {
      return (
        <Stack gap="sm">
          <Stack gap="xs">
            {Object.entries(structuredValue).map(([key, val]) => (
              <div key={key} className="flex items-center gap-2">
                <span className="w-20 shrink-0 text-xs font-medium capitalize text-muted-foreground">
                  {key}
                </span>
                <input
                  type="text"
                  value={val || ''}
                  onChange={(e) => updateStructuredField(key, e.target.value)}
                  className="flex-1 rounded border border-input bg-background px-2 py-1 text-sm"
                  disabled={status === 'executing'}
                />
              </div>
            ))}
          </Stack>
          <HStack gap="2">
            <Button
              size="sm"
              variant="outline"
              onClick={handleCancel}
              disabled={status === 'executing'}
            >
              {tc('cancel')}
            </Button>
            <Button size="sm" onClick={handleSave} disabled={status === 'executing'}>
              {status === 'executing' ? (
                <Loader2 className="mr-1 h-4 w-4 animate-spin" />
              ) : (
                <Check className="mr-1 h-4 w-4" />
              )}
              {tc('save')}
            </Button>
          </HStack>
        </Stack>
      );
    }

    // Render plain text editor
    return (
      <Stack gap="sm">
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="min-h-[100px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          disabled={status === 'executing'}
        />
        <HStack gap="2">
          <Button
            size="sm"
            variant="outline"
            onClick={handleCancel}
            disabled={status === 'executing'}
          >
            Cancel
          </Button>
          <Button size="sm" onClick={handleSave} disabled={status === 'executing'}>
            {status === 'executing' ? (
              <Loader2 className="mr-1 h-4 w-4 animate-spin" />
            ) : (
              <Check className="mr-1 h-4 w-4" />
            )}
            Save
          </Button>
        </HStack>
      </Stack>
    );
  }

  // Render clickable content with hover state
  const renderContent = () => {
    if (isJSON(context.answer)) {
      const parsed = JSON.parse(context.answer);

      // Handle arrays
      if (Array.isArray(parsed)) {
        if (parsed.length === 0) {
          return (
            <Text variant="muted" size="sm">
              {t('emptyList')}
            </Text>
          );
        }
        return (
          <Stack gap="xs">
            {parsed.map((item, index) => (
              <Text key={index} size="sm">
                {typeof item === 'object'
                  ? Object.entries(item)
                      .filter(([, v]) => !!v)
                      .map(([, v]) => `${v}`)
                      .join(' — ')
                  : String(item)}
              </Text>
            ))}
          </Stack>
        );
      }

      // Handle objects
      return (
        <Stack gap="xs">
          {Object.entries(parsed)
            .filter(([, val]) => !!val)
            .map(([key, val]) => (
              <Text key={key} size="sm">
                <span className="font-medium capitalize">{key}: </span>
                <span>{typeof val === 'object' ? JSON.stringify(val) : String(val)}</span>
              </Text>
            ))}
        </Stack>
      );
    }
    return <span className="line-clamp-3 text-sm">{context.answer}</span>;
  };

  return (
    <div
      className="group relative -mx-2 -my-1.5 cursor-pointer rounded-xs px-2 py-1.5 transition-colors hover:bg-muted/50"
      onClick={() => setIsEditing(true)}
    >
      <div className="pr-6">{renderContent()}</div>
      <Edit className="absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
    </div>
  );
}

// Actions cell with dropdown
function ActionsCell({ context }: { context: Context }) {
  const t = useTranslations('settings');
  const tc = useTranslations('common');
  const [deleteOpen, setDeleteOpen] = useState(false);

  const { execute, status } = useAction(deleteContextEntryAction, {
    onSuccess: () => {
      setDeleteOpen(false);
      toast.success(t('entryDeleted'));
    },
    onError: () => {
      toast.error(t('failedToDeleteEntry'));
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
            {tc('delete')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('deleteEntry')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('deleteEntryConfirmation')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tc('cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => execute({ id: context.id })}
              disabled={status === 'executing'}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {status === 'executing' ? tc('deleting') : tc('delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

// Local version of CreateContextSheet that accepts open/onOpenChange props
function CreateContextSheetLocal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations('settings');
  const isDesktop = useMediaQuery('(min-width: 768px)');

  if (isDesktop) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent>
          <SheetHeader>
            <div className="flex items-center justify-between">
              <SheetTitle>{t('addContextEntry')}</SheetTitle>
              <Button size="icon" variant="ghost" onClick={() => onOpenChange(false)}>
                <Close size={20} />
              </Button>
            </div>
            <SheetDescription>
              {t('provideExtraContext')}
            </SheetDescription>
          </SheetHeader>
          <SheetBody>
            <ContextForm onSuccess={() => onOpenChange(false)} />
          </SheetBody>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{t('addContextEntry')}</DrawerTitle>
          <DrawerDescription>
            {t('provideExtraContext')}
          </DrawerDescription>
        </DrawerHeader>
        <ContextForm onSuccess={() => onOpenChange(false)} />
      </DrawerContent>
    </Drawer>
  );
}

export const ContextTable = ({ entries, pageCount }: { entries: Context[]; pageCount: number }) => {
  const t = useTranslations('settings');
  const tc = useTranslations('common');
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  const currentPage = Number(searchParams.get('page')) || 1;
  const perPage = Number(searchParams.get('perPage')) || 50;
  const searchValue = searchParams.get('search') ?? '';
  const [search, setSearch] = useState(searchValue);

  const updateSearchParams = useCallback(
    (updates: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === '') {
          params.delete(key);
        } else {
          params.set(key, value);
        }
      }
      router.push(`${pathname}?${params.toString()}`);
    },
    [searchParams, pathname, router],
  );

  // Debounce search updates to URL
  useEffect(() => {
    const timer = setTimeout(() => {
      if (search !== searchValue) {
        updateSearchParams({ search: search || null, page: '1' });
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [search, searchValue, updateSearchParams]);

  const handlePageChange = useCallback(
    (newPage: number) => {
      updateSearchParams({ page: String(newPage) });
    },
    [updateSearchParams],
  );

  const filteredEntries = entries;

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
              placeholder={t('searchContext')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </InputGroup>
        </div>
        <Button onClick={() => setIsSheetOpen(true)}>
          <Add size={16} />
          {t('addEntry')}
        </Button>
      </HStack>

      {/* Table */}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead style={{ width: '35%' }}>{t('question')}</TableHead>
            <TableHead style={{ width: '55%', maxWidth: '500px' }}>{t('answer')}</TableHead>
            <TableHead style={{ width: '10%' }}>{tc('actions')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filteredEntries.length === 0 ? (
            <TableRow>
              <TableCell colSpan={3}>
                <div className="flex items-center justify-center py-8">
                  <Text variant="muted">
                    {search ? t('noEntriesMatchSearch') : t('noContextEntriesYet')}
                  </Text>
                </div>
              </TableCell>
            </TableRow>
          ) : (
            filteredEntries.map((entry) => (
              <TableRow key={entry.id}>
                <TableCell>
                  <Text size="sm">{entry.question}</Text>
                </TableCell>
                <TableCell style={{ maxWidth: '500px' }}>
                  <EditableAnswerCell context={entry} />
                </TableCell>
                <TableCell>
                  <div className="flex justify-center">
                    <ActionsCell context={entry} />
                  </div>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      {/* Pagination */}
      {pageCount > 1 && (
        <HStack justify="between" align="center">
          <Text variant="muted" size="sm">
            Page {currentPage} of {pageCount}
          </Text>
          <HStack gap="2">
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage <= 1}
              onClick={() => handlePageChange(currentPage - 1)}
            >
              {tc('previous')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage >= pageCount}
              onClick={() => handlePageChange(currentPage + 1)}
            >
              {tc('next')}
            </Button>
          </HStack>
        </HStack>
      )}

      {/* Create Sheet */}
      <CreateContextSheetLocal open={isSheetOpen} onOpenChange={setIsSheetOpen} />
    </Stack>
  );
};
