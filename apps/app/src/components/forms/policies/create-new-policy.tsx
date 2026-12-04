'use client';

import { createPolicyAction } from '@/actions/policies/create-new-policy';
import { createPolicySchema, type CreatePolicySchema } from '@/actions/schema';
import { zodResolver } from '@hookform/resolvers/zod';
import { Stack, Text } from '@matproof/ui';
import { Button, Input, Label, Textarea } from '@matproof/ui';
import { ArrowRight } from '@matproof/ui/icons';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { usePathname, useRouter } from '@/i18n/navigation';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

export function CreateNewPolicyForm() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const t = useTranslations('policies');
  const tc = useTranslations('common');
  const tt = useTranslations('toasts');

  const closeSheet = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete('create-policy-sheet');
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname);
  };

  const createPolicy = useAction(createPolicyAction, {
    onSuccess: () => {
      toast.success(tt('policyCreated'));
      closeSheet();
    },
    onError: () => {
      toast.error(tt('policyCreateFailed'));
    },
  });

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CreatePolicySchema>({
    resolver: zodResolver(createPolicySchema),
    defaultValues: {
      title: '',
      description: '',
    },
  });

  const onSubmit = (data: CreatePolicySchema) => {
    createPolicy.execute(data);
  };

  const isLoading = createPolicy.status === 'executing';

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <Stack gap="md">
        <Stack gap="xs">
          <Label htmlFor="title">{t('titleLabel')}</Label>
          <Input
            id="title"
            {...register('title')}
            autoFocus
            placeholder={t('titlePlaceholder')}
            autoCorrect="off"
          />
          {errors.title && (
            <Text size="sm" variant="destructive">
              {errors.title.message}
            </Text>
          )}
        </Stack>

        <Stack gap="xs">
          <Label htmlFor="description">{t('descriptionLabel')}</Label>
          <Textarea
            id="description"
            {...register('description')}
            placeholder={t('descriptionPlaceholder')}
            rows={4}
          />
          {errors.description && (
            <Text size="sm" variant="destructive">
              {errors.description.message}
            </Text>
          )}
        </Stack>

        <Button loading={isLoading} onClick={handleSubmit(onSubmit)}>
          {tc('create')}
          <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </Stack>
    </form>
  );
}
