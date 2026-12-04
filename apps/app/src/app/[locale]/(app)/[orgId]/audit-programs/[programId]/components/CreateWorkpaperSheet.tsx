'use client';

import { createWorkpaperAction } from '@/actions/audit-programs/create-workpaper-action';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@matproof/ui/form';
import { useMediaQuery } from '@matproof/ui/hooks';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Button,
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  Input,
  Sheet,
  SheetBody,
  SheetContent,
  SheetHeader,
  SheetTitle,
  Textarea,
} from '@matproof/ui';
import { ArrowRight } from '@matproof/ui/icons';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

const createWorkpaperSchema = z.object({
  title: z.string().min(1, 'Title is required').max(500),
  description: z.string().optional(),
  area: z.string().min(1, 'Area is required'),
  conclusion: z.string().optional(),
  reference: z.string().optional(),
});

interface CreateWorkpaperSheetProps {
  planId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateWorkpaperSheet({ planId, open, onOpenChange }: CreateWorkpaperSheetProps) {
  const t = useTranslations('auditPrograms');
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const router = useRouter();

  const createWorkpaper = useAction(createWorkpaperAction, {
    onSuccess: () => {
      toast.success(t('workpaperCreated'));
      onOpenChange(false);
      form.reset();
      router.refresh();
    },
    onError: (error) => {
      toast.error(error.error?.serverError || t('failedToCreateWorkpaper'));
    },
  });

  const form = useForm<z.infer<typeof createWorkpaperSchema>>({
    resolver: zodResolver(createWorkpaperSchema),
    defaultValues: {
      title: '',
      description: '',
      area: '',
      conclusion: '',
      reference: '',
    },
  });

  const onSubmit = useCallback(
    (data: z.infer<typeof createWorkpaperSchema>) => {
      createWorkpaper.execute({ ...data, planId });
    },
    [createWorkpaper, planId],
  );

  const workpaperForm = (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 w-full max-w-none">
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem className="w-full">
              <FormLabel>Title</FormLabel>
              <FormControl>
                <Input {...field} placeholder="e.g., Access Control Testing" autoCorrect="off" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="area"
          render={({ field }) => (
            <FormItem className="w-full">
              <FormLabel>Area</FormLabel>
              <FormControl>
                <Input {...field} placeholder="e.g., Access Controls, Network Security" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="reference"
          render={({ field }) => (
            <FormItem className="w-full">
              <FormLabel>Reference (Optional)</FormLabel>
              <FormControl>
                <Input {...field} placeholder="e.g., WP-001" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem className="w-full">
              <FormLabel>Description (Optional)</FormLabel>
              <FormControl>
                <Textarea {...field} placeholder="Describe the workpaper scope..." rows={3} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="conclusion"
          render={({ field }) => (
            <FormItem className="w-full">
              <FormLabel>Conclusion (Optional)</FormLabel>
              <FormControl>
                <Textarea {...field} placeholder="Initial conclusions..." rows={2} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex justify-end pt-4">
          <Button
            type="submit"
            disabled={createWorkpaper.status === 'executing'}
            loading={createWorkpaper.status === 'executing'}
          >
            {t('createWorkpaper')}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </form>
    </Form>
  );

  if (isDesktop) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Create Workpaper</SheetTitle>
          </SheetHeader>
          <SheetBody>{workpaperForm}</SheetBody>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Create Workpaper</DrawerTitle>
        </DrawerHeader>
        <div className="p-4">{workpaperForm}</div>
      </DrawerContent>
    </Drawer>
  );
}
