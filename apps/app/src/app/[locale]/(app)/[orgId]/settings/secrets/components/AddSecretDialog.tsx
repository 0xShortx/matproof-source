'use client';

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
import { Input } from '@matproof/ui/input';
import { Label } from '@matproof/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@matproof/ui/select';
import { Textarea } from '@matproof/ui/textarea';
import { useTranslations } from 'next-intl';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Plus } from 'lucide-react';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

interface AddSecretDialogProps {
  onSecretAdded?: () => void;
}

const secretSchema = z.object({
  name: z
    .string()
    .min(1, 'Name is required')
    .max(100, 'Name is too long')
    .regex(/^[A-Z0-9_]+$/, 'Name must be uppercase letters, numbers, and underscores only'),
  value: z.string().min(1, 'Value is required'),
  description: z.string().optional(),
  category: z.string().optional(),
});

type SecretFormValues = z.infer<typeof secretSchema>;

export function AddSecretDialog({ onSecretAdded }: AddSecretDialogProps) {
  const t = useTranslations('settings.secrets');
  const tc = useTranslations('common');
  const [open, setOpen] = useState(false);

  const {
    handleSubmit,
    control,
    register,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SecretFormValues>({
    resolver: zodResolver(secretSchema),
    defaultValues: { name: '', value: '', description: '', category: '' },
    mode: 'onChange',
  });

  const onSubmit = handleSubmit(async (values) => {
    // Get organizationId from the URL path
    const pathSegments = window.location.pathname.split('/');
    const orgId = pathSegments[1];

    try {
      const response = await fetch('/api/secrets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: values.name,
          value: values.value,
          description: values.description || null,
          category: values.category || null,
          organizationId: orgId,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        // Map Zod errors to form fields
        if (Array.isArray(error.details)) {
          let handled = false;
          for (const issue of error.details) {
            const field = issue?.path?.[0] as keyof SecretFormValues | undefined;
            if (field) {
              setError(field, { type: 'server', message: issue.message });
              handled = true;
            }
          }
          if (handled) return; // Inline errors shown; skip toast
        }
        throw new Error(error.error || 'Failed to create secret');
      }

      toast.success('Secret created successfully');
      setOpen(false);
      reset();

      if (onSecretAdded) onSecretAdded();
      else window.location.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create secret');
      console.error('Error creating secret:', err);
    }
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="bg-primary text-primary-foreground hover:bg-primary/90">
          <Plus className="mr-2 h-4 w-4" />
          {t('addSecret')}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[525px]">
        <form onSubmit={onSubmit}>
          <DialogHeader>
            <DialogTitle>{t('addNewSecret')}</DialogTitle>
            <DialogDescription>
              {t('addNewSecretDescription')}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="name">{t('secretName')}</Label>
              <Input
                id="name"
                placeholder={t('secretNamePlaceholder')}
                {...register('name')}
              />
              {errors.name?.message ? (
                <p className="text-xs text-destructive mt-1">{errors.name.message}</p>
              ) : null}
              <p className="text-xs text-muted-foreground">
                {t('secretNameHint')}
              </p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="value">{t('secretValue')}</Label>
              <Input
                id="value"
                type="password"
                placeholder={t('secretValuePlaceholder')}
                {...register('value')}
              />
              {errors.value?.message ? (
                <p className="text-xs text-destructive mt-1">{errors.value.message}</p>
              ) : null}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="category">{t('categoryOptional')}</Label>
              <Controller
                control={control}
                name="category"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="category">
                      <SelectValue placeholder={t('selectCategory')} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="api_keys">{t('categoryApiKeys')}</SelectItem>
                      <SelectItem value="database">{t('categoryDatabase')}</SelectItem>
                      <SelectItem value="authentication">{t('categoryAuthentication')}</SelectItem>
                      <SelectItem value="integration">{t('categoryIntegration')}</SelectItem>
                      <SelectItem value="other">{t('categoryOther')}</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.category?.message ? (
                <p className="text-xs text-destructive mt-1">{errors.category.message}</p>
              ) : null}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="description">{t('descriptionOptional')}</Label>
              <Textarea
                id="description"
                placeholder={t('descriptionPlaceholder')}
                rows={3}
                {...register('description')}
              />
              {errors.description?.message ? (
                <p className="text-xs text-destructive mt-1">{errors.description.message}</p>
              ) : null}
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {tc('cancel')}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t('creating')}
                </>
              ) : (
                t('createSecret')
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
