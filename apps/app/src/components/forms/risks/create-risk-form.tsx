'use client';

import { createRiskAction } from '@/actions/risk/create-risk-action';
import { createRiskSchema } from '@/actions/schema';
import { SelectAssignee } from '@/components/SelectAssignee';
import { Button } from '@matproof/ui/button';
import type { Member, User } from '@db';
import { Departments, RiskCategory } from '@db';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  HStack,
} from '@matproof/ui';
import {
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SheetFooter,
  Textarea,
} from '@matproof/ui';
import { ArrowRight } from '@matproof/ui/icons';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { useSWRConfig } from 'swr';
import type { z } from 'zod';

interface CreateRiskProps {
  assignees: (Member & { user: User })[];
  onSuccess?: () => void;
}

export function CreateRisk({ assignees, onSuccess }: CreateRiskProps) {
  const { mutate } = useSWRConfig();
  const t = useTranslations('risks');
  const tc = useTranslations('common');
  const tt = useTranslations('toasts');

  const createRisk = useAction(createRiskAction, {
    onSuccess: () => {
      toast.success(tt('riskCreated'));
      onSuccess?.();
      mutate((key) => Array.isArray(key) && key[0] === 'risks', undefined, { revalidate: true });
    },
    onError: () => {
      toast.error(tt('riskCreateFailed'));
    },
  });

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<z.infer<typeof createRiskSchema>>({
    resolver: zodResolver(createRiskSchema),
    defaultValues: {
      title: '',
      description: '',
      category: RiskCategory.operations,
      department: Departments.admin,
      assigneeId: null,
    },
  });

  const onSubmit = (data: z.infer<typeof createRiskSchema>) => {
    createRisk.execute(data);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex h-full flex-col">
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="title">{t('riskTitle')}</FieldLabel>
          <Input
            id="title"
            {...register('title')}
            autoFocus
            placeholder={t('riskTitlePlaceholder')}
            autoCorrect="off"
          />
          <FieldError errors={[errors.title]} />
        </Field>

        <Field>
          <FieldLabel htmlFor="description">{t('description')}</FieldLabel>
          <Textarea
            id="description"
            {...register('description')}
            placeholder={t('descriptionPlaceholder')}
          />
          <FieldError errors={[errors.description]} />
        </Field>

        <Controller
          name="category"
          control={control}
          render={({ field }) => (
            <Field>
              <FieldLabel>{t('category')}</FieldLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger>
                  <SelectValue placeholder={t('selectCategory')} />
                </SelectTrigger>
                <SelectContent>
                  {Object.values(RiskCategory).map((category) => {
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
              <FieldError errors={[errors.category]} />
            </Field>
          )}
        />

        <Controller
          name="department"
          control={control}
          render={({ field }) => (
            <Field>
              <FieldLabel>{t('department')}</FieldLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger>
                  <SelectValue placeholder={t('selectDepartment')} />
                </SelectTrigger>
                <SelectContent>
                  {Object.values(Departments).map((department) => (
                    <SelectItem key={department} value={department}>
                      {department.toUpperCase()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError errors={[errors.department]} />
            </Field>
          )}
        />

        <Controller
          name="assigneeId"
          control={control}
          render={({ field }) => (
            <Field>
              <FieldLabel>{t('assignee')}</FieldLabel>
              <SelectAssignee
                assigneeId={field.value ?? null}
                assignees={assignees}
                onAssigneeChange={field.onChange}
                disabled={createRisk.status === 'executing'}
                withTitle={false}
              />
              <FieldError errors={[errors.assigneeId]} />
            </Field>
          )}
        />
      </FieldGroup>

      <SheetFooter>
        <HStack justify="end">
          <Button type="submit" disabled={createRisk.status === 'executing'}>
            {createRisk.status === 'executing' ? t('creating') : tc('create')}
            {createRisk.status !== 'executing' && <ArrowRight size={16} className="ml-2" />}
          </Button>
        </HStack>
      </SheetFooter>
    </form>
  );
}
