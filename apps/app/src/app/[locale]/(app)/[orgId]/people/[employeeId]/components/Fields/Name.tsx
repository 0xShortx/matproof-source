import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@matproof/ui/form';
import { Input } from '@matproof/ui/input';
import { useTranslations } from 'next-intl';
import type { Control } from 'react-hook-form';
import type { EmployeeFormValues } from '../EmployeeDetails';

export const Name = ({
  control,
  disabled,
}: {
  control: Control<EmployeeFormValues>;
  disabled: boolean;
}) => {
  const tc = useTranslations('common');
  const t = useTranslations('people');
  return (
    <FormField
      control={control}
      name="name"
      render={({ field }) => (
        <FormItem className="flex flex-col">
          <FormLabel className="text-muted-foreground text-xs font-medium uppercase">
            {tc('name')}
          </FormLabel>
          <FormControl>
            <Input {...field} placeholder={t('employeeName')} className="h-10" disabled={disabled} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
};
