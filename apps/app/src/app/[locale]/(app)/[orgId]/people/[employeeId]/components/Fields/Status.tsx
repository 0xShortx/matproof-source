import type { EmployeeStatusType } from '@/components/tables/people/employee-status';
import { cn } from '@matproof/ui/cn';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@matproof/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@matproof/ui/select';
import { useTranslations } from 'next-intl';
import type { Control } from 'react-hook-form';
import type { EmployeeFormValues } from '../EmployeeDetails';

const STATUS_KEYS: { value: EmployeeStatusType; labelKey: string }[] = [
  { value: 'active', labelKey: 'active' },
  { value: 'inactive', labelKey: 'inactive' },
];

// Status color hex values for charts
export const EMPLOYEE_STATUS_HEX_COLORS: Record<EmployeeStatusType, string> = {
  inactive: 'hsl(var(--destructive))',
  active: 'hsl(var(--primary))',
};

export const Status = ({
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
      name="status"
      render={({ field }) => (
        <FormItem className="flex flex-col">
          <FormLabel className="text-muted-foreground text-xs font-medium uppercase">
            {tc('status')}
          </FormLabel>
          <Select
            onValueChange={field.onChange}
            defaultValue={field.value}
            value={field.value}
            disabled={disabled}
          >
            <FormControl>
              <SelectTrigger className="h-10">
                <SelectValue placeholder={t('selectStatus')} />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {STATUS_KEYS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  <div className={cn('flex items-center gap-2')}>
                    <div
                      className={cn('size-2.5')}
                      style={{
                        backgroundColor: EMPLOYEE_STATUS_HEX_COLORS[option.value] ?? '',
                      }}
                    />
                    {t(option.labelKey)}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FormMessage />
        </FormItem>
      )}
    />
  );
};
