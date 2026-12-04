'use client';

import { deleteContextEntryAction } from '@/actions/context-hub/delete-context-entry-action';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@matproof/ui/dialog';
import type { Context } from '@db';
import { Pencil, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { ContextForm } from './context-form';

export function ContextList({ entries, locale }: { entries: Context[]; locale: string }) {
  const t = useTranslations('settings');
  const tc = useTranslations('common');
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState<Record<string, boolean>>({});

  const handleEditOpen = (id: string, open: boolean) => {
    setEditDialogOpen((prev) => ({ ...prev, [id]: open }));
  };

  return (
    <div className="relative">
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex flex-col gap-1">
              <CardTitle>{t('contextEntries')}</CardTitle>
              <CardDescription>
                {t('contextEntriesDescription')}
              </CardDescription>
            </div>
            <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
              <DialogTrigger asChild>
                <Button
                  onClick={() => setAddDialogOpen(true)}
                  className="flex items-center gap-1 self-start"
                >
                  <Plus className="h-4 w-4" />
                  {t('addEntry')}
                </Button>
              </DialogTrigger>
              <DialogContent className="w-full max-w-lg">
                <DialogHeader>
                  <DialogTitle>{t('addNewEntry')}</DialogTitle>
                  <DialogDescription>{t('createNewContextEntry')}</DialogDescription>
                </DialogHeader>
                <ContextForm onSuccess={() => setAddDialogOpen(false)} />
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          {entries.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <p className="text-muted-foreground mb-6">{t('noContextEntriesYet')}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {entries.map((entry) => (
                <Card key={entry.id} className="flex h-full flex-col">
                  <CardHeader className="flex-none pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="line-clamp-2 text-base">{entry.question}</CardTitle>
                      <Dialog
                        open={!!editDialogOpen[entry.id]}
                        onOpenChange={(open) => handleEditOpen(entry.id, open)}
                      >
                        <DialogTrigger asChild>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="rounded-sm"
                            aria-label="Edit"
                            onClick={() => handleEditOpen(entry.id, true)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="w-full max-w-lg">
                          <DialogHeader>
                            <DialogTitle>{t('editEntry')}</DialogTitle>
                            <DialogDescription>{t('updateContextEntry')}</DialogDescription>
                          </DialogHeader>
                          <ContextForm
                            entry={entry}
                            onSuccess={() => handleEditOpen(entry.id, false)}
                          />
                        </DialogContent>
                      </Dialog>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <CardDescription className="mt-1 line-clamp-2 text-sm">
                      {entry.answer}
                    </CardDescription>
                  </CardContent>
                  <CardFooter>
                    <div className="flex w-full justify-end">
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="destructive" className="rounded-sm">
                            {tc('delete')}
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>{tc('confirm')}</AlertDialogTitle>
                            <AlertDialogDescription>
                              {t('actionCannotBeUndone')}
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>{tc('cancel')}</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={async () => {
                                try {
                                  const result = await deleteContextEntryAction({
                                    id: entry.id,
                                  });
                                  if (result?.data?.success) {
                                    toast.success(t('contextEntryDeleted'));
                                  }
                                } catch (error) {
                                  toast.error(tc('error'));
                                }
                              }}
                            >
                              {tc('delete')}
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </CardFooter>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
