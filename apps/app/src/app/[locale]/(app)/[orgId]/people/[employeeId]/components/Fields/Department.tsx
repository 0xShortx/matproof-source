import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@matproof/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@matproof/ui/select';
import type { Departments } from '@db';
import { useTranslations } from 'next-intl';
import type { Control } from 'react-hook-form';
import type { EmployeeFormValues } from '../EmployeeDetails';

const DEPARTMENT_KEYS: { value: Departments; labelKey: string }[] = [
  { value: 'admin', labelKey: 'departmentAdmin' },
  { value: 'gov', labelKey: 'departmentGovernance' },
  { value: 'hr', labelKey: 'departmentHr' },
  { value: 'it', labelKey: 'departmentIt' },
  { value: 'itsm', labelKey: 'departmentItsm' },
  { value: 'qms', labelKey: 'departmentQms' },
  { value: 'none', labelKey: 'departmentNone' },
];

export const Department = ({
  control,
  disabled,
}: {
  control: Control<EmployeeFormValues>;
  disabled: boolean;
}) => {
  const t = useTranslations('people');
  return (
    <FormField
      control={control}
      name="department"
      render={({ field }) => (
        <FormItem className="flex flex-col">
          <FormLabel className="text-muted-foreground text-xs font-medium uppercase">
            {t('department')}
          </FormLabel>
          <Select
            onValueChange={field.onChange}
            defaultValue={field.value}
            value={field.value}
            disabled={disabled}
          >
            <FormControl>
              <SelectTrigger className="h-10">
                <SelectValue placeholder={t('selectDepartment')} />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {DEPARTMENT_KEYS.map((dept) => (
                <SelectItem key={dept.value} value={dept.value}>
                  {t(dept.labelKey)}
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
