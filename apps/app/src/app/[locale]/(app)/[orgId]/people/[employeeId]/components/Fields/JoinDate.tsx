import { Button } from '@matproof/ui/button';
import { Calendar } from '@matproof/ui/calendar';
import { cn } from '@matproof/ui/cn';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@matproof/ui/form';
import { Popover, PopoverContent, PopoverTrigger } from '@matproof/ui/popover';
import { format } from 'date-fns';
import { CalendarIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { Control } from 'react-hook-form';
import type { EmployeeFormValues } from '../EmployeeDetails';

export const JoinDate = ({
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
      name="createdAt"
      render={({ field }) => (
        <FormItem className="flex flex-col">
          <FormLabel className="text-muted-foreground text-xs font-medium uppercase">
            {t('joinDate')}
          </FormLabel>
          <Popover>
            <PopoverTrigger asChild disabled={disabled}>
              <FormControl>
                <Button
                  variant={'outline'}
                  className={cn(
                    'h-10 pl-3 text-left font-normal', // Use h-10 for consistency
                    !field.value && 'text-muted-foreground',
                  )}
                >
                  {field.value ? format(field.value, 'PPP') : <span>{t('pickADate')}</span>}
                  <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                </Button>
              </FormControl>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={field.value}
                onSelect={field.onChange}
                disabled={
                  (date: Date) => date > new Date() // Explicitly type the date argument
                }
                initialFocus
              />
            </PopoverContent>
          </Popover>
          <FormMessage />
        </FormItem>
      )}
    />
  );
};
