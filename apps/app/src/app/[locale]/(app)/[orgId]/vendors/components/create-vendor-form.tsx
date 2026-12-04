'use client';

import { researchVendorAction } from '@/actions/research-vendor';
import type { ActionResponse } from '@/types/actions';
import { SelectAssignee } from '@/components/SelectAssignee';
import { Button } from '@matproof/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@matproof/ui/form';
import { Input } from '@matproof/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@matproof/ui/select';
import { Textarea } from '@matproof/ui/textarea';
import { type Member, type User, type Vendor, VendorCategory, VendorStatus } from '@db';
import { useTranslations } from 'next-intl';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRightIcon } from 'lucide-react';
import { useAction } from 'next-safe-action/hooks';
import { useRef } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { useSWRConfig } from 'swr';
import { createVendorAction } from '../actions/create-vendor-action';
import { VendorNameAutocompleteField } from './VendorNameAutocompleteField';
import { createVendorSchema, type CreateVendorFormValues } from './create-vendor-form-schema';

export function CreateVendorForm({
  assignees,
  organizationId,
  onSuccess,
}: {
  assignees: (Member & { user: User })[];
  organizationId: string;
  onSuccess?: () => void;
}) {
  const { mutate } = useSWRConfig();
  const t = useTranslations('vendors');

  const pendingWebsiteRef = useRef<string | null>(null);

  const createVendor = useAction(createVendorAction, {
    onSuccess: async (result) => {
      const response = result.data as ActionResponse<Vendor> | undefined;
      
      // Check if the action returned success: false (e.g., duplicate vendor)
      if (response && response.success === false) {
        pendingWebsiteRef.current = null;
        const errorMessage = response.error || t('failedToCreateVendor');
        toast.error(errorMessage);
        return;
      }

      // If we get here, vendor was created successfully
      
      // Run optional follow-up research FIRST (non-blocking)
      const website = pendingWebsiteRef.current;
      pendingWebsiteRef.current = null;
      if (website) {
        // Fire and forget - non-blocking
        researchVendor.execute({ website });
      }

      // Invalidate vendors cache
      mutate(
        (key) => Array.isArray(key) && key[0] === 'vendors',
        undefined,
        { revalidate: true },
      );

      // Show success toast
      toast.success(t('vendorCreatedSuccessfully'));
      
      // Close sheet
      onSuccess?.();
    },
    onError: (error) => {
      // Handle thrown errors (shouldn't happen with our try-catch, but keep as fallback)
      const errorMessage = error.error?.serverError || t('failedToCreateVendor');
      pendingWebsiteRef.current = null;
      toast.error(errorMessage);
    },
  });

  const researchVendor = useAction(researchVendorAction);

  const form = useForm<CreateVendorFormValues>({
    resolver: zodResolver(createVendorSchema),
    defaultValues: {
      name: '',
      website: '',
      description: '',
      category: VendorCategory.cloud,
      status: VendorStatus.not_assessed,
    },
    mode: 'onChange',
  });

  const onSubmit = async (data: CreateVendorFormValues) => {
    // Prevent double-submits (also disabled via button state)
    if (createVendor.status === 'executing') return;

    pendingWebsiteRef.current = data.website ?? null;
    createVendor.execute({ ...data, organizationId });
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        {/* p-1 prevents focus ring (box-shadow) being clipped by overflow containers */}
        <div className="scrollbar-hide h-[calc(100vh-250px)] overflow-auto p-1">
          <div className="space-y-4">
            <VendorNameAutocompleteField form={form} />
            <FormField
              control={form.control}
              name="website"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('website')}</FormLabel>
                  <FormControl>
                    <Input {...field} className="mt-3" placeholder={t('websitePlaceholder')} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('description')}</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      className="mt-3 min-h-[80px]"
                      placeholder={t('descriptionPlaceholder')}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="category"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('category')}</FormLabel>
                  <FormControl>
                    <div className="mt-3">
                      <Select {...field} value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger>
                          <SelectValue placeholder={t('selectCategory')} />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.values(VendorCategory).map((category) => {
                            const formattedCategory = category
                              .toLowerCase()
                              .split('_')
                              .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
                              .join(' ');
                            return (
                              <SelectItem key={category} value={category}>
                                {formattedCategory}
                              </SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('status')}</FormLabel>
                  <FormControl>
                    <div className="mt-3">
                      <Select {...field} value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger>
                          <SelectValue placeholder={t('selectStatus')} />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.values(VendorStatus).map((status) => {
                            const formattedStatus = status
                              .toLowerCase()
                              .split('_')
                              .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
                              .join(' ');
                            return (
                              <SelectItem key={status} value={status}>
                                {formattedStatus}
                              </SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="assigneeId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('assignee')}</FormLabel>
                  <FormControl>
                    <div className="mt-3">
                      <SelectAssignee
                        assignees={assignees}
                        assigneeId={field.value ?? null}
                        withTitle={false}
                        onAssigneeChange={field.onChange}
                      />
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="mt-4 flex justify-end">
            <Button type="submit" variant="default" disabled={createVendor.status === 'executing'}>
              <div className="flex items-center justify-center">
                {t('createVendor')}
                <ArrowRightIcon className="ml-2 h-4 w-4" />
              </div>
            </Button>
          </div>
        </div>
      </form>
    </Form>
  );
}
