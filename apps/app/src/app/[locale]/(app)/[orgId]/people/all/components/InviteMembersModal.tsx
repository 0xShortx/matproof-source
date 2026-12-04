'use client';

import type { Role } from '@db';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, PlusCircle, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { useMemo, useRef, useState } from 'react';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

import type { ActionResponse } from '@/actions/types';
import { Button } from '@matproof/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@matproof/ui/dialog';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@matproof/ui/form';
import { Input } from '@matproof/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@matproof/ui/tabs';
import { addEmployeeWithoutInvite } from '../actions/addEmployeeWithoutInvite';
import { checkMemberStatus } from '../actions/checkMemberStatus';
import { inviteNewMember } from '../actions/inviteNewMember';
import { sendInvitationEmailToExistingMember } from '../actions/sendInvitationEmail';
import { MultiRoleCombobox } from './MultiRoleCombobox';

// --- Constants for Roles ---
const ALL_SELECTABLE_ROLES = [
  'admin',
  'auditor',
  'employee',
  'contractor',
] as const satisfies Readonly<[Role, ...Role[]]>;
type InviteRole = (typeof ALL_SELECTABLE_ROLES)[number];
const DEFAULT_ROLES: InviteRole[] = [];

const isInviteRole = (role: string, allowedRoles: InviteRole[]): role is InviteRole => {
  return allowedRoles.includes(role as InviteRole);
};

const createFormSchema = (allowedRoles: InviteRole[]) => {
  const roleEnum = z.enum(allowedRoles as [InviteRole, ...InviteRole[]]);
  const manualInviteSchema = z.object({
    email: z.string().email({ message: 'Invalid email address.' }),
    roles: z.array(roleEnum).min(1, { message: 'Please select at least one role.' }),
  });

  const manualModeSchema = z.object({
    mode: z.literal('manual'),
    manualInvites: z
      .array(manualInviteSchema)
      .min(1, { message: 'Please add at least one invite.' }),
    csvFile: z.any().optional(), // Optional here, validated by union
  });

  const csvModeSchema = z.object({
    mode: z.literal('csv'),
    manualInvites: z.array(manualInviteSchema).optional(), // Optional here
    csvFile: z.any().refine((val) => val instanceof FileList && val.length === 1, {
      message: 'Please select a single CSV file.',
    }),
  });

  return z.discriminatedUnion('mode', [manualModeSchema, csvModeSchema]);
};

type FormData = z.infer<ReturnType<typeof createFormSchema>>;

interface InviteMembersModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  allowedRoles: InviteRole[];
}

interface BulkInviteResultData {
  successfulInvites: number;
  failedItems: {
    input: string | { email: string; role: InviteRole | InviteRole[] };
    error: string;
  }[];
}

export function InviteMembersModal({
  open,
  onOpenChange,
  organizationId,
  allowedRoles,
}: InviteMembersModalProps) {
  const t = useTranslations('people');
  const tc = useTranslations('common');
  const router = useRouter();
  const [mode, setMode] = useState<'manual' | 'csv'>('manual');
  const [isLoading, setIsLoading] = useState(false);
  const inFlightRef = useRef(false);
  const [csvFileName, setCsvFileName] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<ActionResponse<BulkInviteResultData> | null>(null);

  const normalizedAllowedRoles = allowedRoles.length > 0 ? allowedRoles : [...ALL_SELECTABLE_ROLES];
  const formSchema = useMemo(
    () => createFormSchema(normalizedAllowedRoles),
    [normalizedAllowedRoles.join(',')],
  );

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      mode: 'manual',
      manualInvites: [
        {
          email: '',
          roles: DEFAULT_ROLES,
        },
      ],
      csvFile: undefined,
    },
    mode: 'onChange',
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'manualInvites',
  });

  async function onSubmit(values: FormData) {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    console.log('onSubmit triggered', { values });
    setIsLoading(true);

    try {
      if (values.mode === 'manual') {
        console.log('Processing manual mode');
        if (!values.manualInvites || values.manualInvites.length === 0) {
          console.error('Manual mode validation failed: No invites.');
          toast.error(t('pleaseAddAtLeastOneMember'));
          setIsLoading(false);
          return;
        }

        const invalidInvites = values.manualInvites.filter(
          (invite) => !invite.roles || invite.roles.length === 0,
        );
        if (invalidInvites.length > 0) {
          console.error(
            `Manual mode validation failed: No roles selected for: ${invalidInvites.map((i) => i.email || 'invite').join(', ')}`,
          );
          toast.error(
            t('pleaseSelectRoleFor', { emails: invalidInvites.map((i) => i.email || 'invite').join(', ') }),
          );
          setIsLoading(false);
          return;
        }

        // Process invitations
        let successCount = 0;
        const failedInvites: { email: string; error: string }[] = [];

        // Process each invitation sequentially
        for (const invite of values.manualInvites) {
          const hasEmployeeRoleAndNoAdmin =
            !invite.roles.includes('admin') &&
            (invite.roles.includes('employee') || invite.roles.includes('contractor'));
          try {
            if (hasEmployeeRoleAndNoAdmin) {
              await addEmployeeWithoutInvite({
                organizationId,
                email: invite.email.toLowerCase(),
                roles: invite.roles,
              });
            } else {
              // Check member status and reactivate if needed
              const memberStatus = await checkMemberStatus({
                email: invite.email.toLowerCase(),
                organizationId,
              });

              if (memberStatus.memberExists && memberStatus.isActive) {
                // Member already exists and is active - send invitation email manually
                await sendInvitationEmailToExistingMember({
                  email: invite.email.toLowerCase(),
                  organizationId,
                  roles: invite.roles,
                });
              } else {
                // Member doesn't exist - use server action to send the invitation
                await inviteNewMember({
                  email: invite.email.toLowerCase(),
                  organizationId,
                  roles: invite.roles,
                });
              }
            }
            successCount++;
          } catch (error) {
            console.error(`Failed to invite ${invite.email}:`, error);
            failedInvites.push({
              email: invite.email,
              error: error instanceof Error ? error.message : 'Unknown error',
            });
          }
        }

        // Handle results
        if (successCount > 0) {
          toast.success(t('successfullyInvitedMembers', { count: successCount }));

          if (failedInvites.length === 0) {
            form.reset();
            onOpenChange(false);
          }

          // Revalidate the page to refresh the member list
          router.refresh();
        }

        if (failedInvites.length > 0) {
          toast.error(
            t('failedToInviteMembers', { count: failedInvites.length, emails: failedInvites.map((f) => f.email).join(', ') }),
          );
        }
      } else if (values.mode === 'csv') {
        // Handle CSV file uploads
        console.log('Processing CSV mode');

        // Validate file exists and is valid
        if (
          !values.csvFile ||
          !(values.csvFile instanceof FileList) ||
          values.csvFile.length !== 1
        ) {
          console.error('CSV mode validation failed: No valid file selected.');
          form.setError('csvFile', {
            message: 'A valid CSV file is required.',
          });
          setIsLoading(false);
          return;
        }

        const file = values.csvFile[0];
        if (file.type !== 'text/csv' && !file.name.endsWith('.csv')) {
          console.error('CSV mode validation failed: Incorrect file type.', {
            type: file.type,
          });
          form.setError('csvFile', {
            message: 'File must be a CSV.',
          });
          setIsLoading(false);
          return;
        }

        if (file.size > 5 * 1024 * 1024) {
          console.error('CSV mode validation failed: File too large.', {
            size: file.size,
          });
          form.setError('csvFile', {
            message: 'File size must be less than 5MB.',
          });
          setIsLoading(false);
          return;
        }

        try {
          // Parse CSV file
          const text = await file.text();
          const lines = text.split('\n');

          // Skip header row, process each line
          const header = lines[0].toLowerCase();
          if (!header.includes('email') || !header.includes('role')) {
            toast.error(
              t('invalidCsvFormatMissingColumns'),
            );
            setIsLoading(false);
            return;
          }

          // Parse header to find column indexes
          const headers = header.split(',').map((h) => h.trim());
          const emailIndex = headers.findIndex((h) => h === 'email');
          const roleIndex = headers.findIndex((h) => h === 'role');

          if (emailIndex === -1 || roleIndex === -1) {
            toast.error(t('csvMustContainColumns'));
            setIsLoading(false);
            return;
          }

          // Process rows
          const dataRows = lines.slice(1).filter((line) => line.trim() !== '');

          if (dataRows.length === 0) {
            toast.error(t('csvNoDataRows'));
            setIsLoading(false);
            return;
          }

          // Track results
          let successCount = 0;
          const failedInvites: { email: string; error: string }[] = [];

          // Process each row
          for (const row of dataRows) {
            const columns = row.split(',').map((col) => col.trim());

            if (columns.length <= Math.max(emailIndex, roleIndex)) {
              failedInvites.push({
                email: columns[emailIndex] || 'Invalid row',
                error: 'Invalid CSV row format',
              });
              continue;
            }

            const email = columns[emailIndex];
            const roleValue = columns[roleIndex];

            // Validate email
            if (!email || !z.string().email().safeParse(email).success) {
              failedInvites.push({
                email: email || 'Invalid email',
                error: 'Invalid email format',
              });
              continue;
            }

            // Validate role(s) - split by pipe for multiple roles
            const roles = roleValue.split('|').map((r) => r.trim());
            const validRoles = roles.filter((role) => isInviteRole(role, normalizedAllowedRoles));

            if (validRoles.length === 0) {
              failedInvites.push({
                email,
                error: `Invalid role(s): ${roleValue}. Must be one of: ${normalizedAllowedRoles.join(', ')}`,
              });
              continue;
            }

            // Attempt to invite
            const hasEmployeeRoleAndNoAdmin =
              (validRoles.includes('employee') || validRoles.includes('contractor')) &&
              !validRoles.includes('admin');
            try {
              if (hasEmployeeRoleAndNoAdmin) {
                await addEmployeeWithoutInvite({
                  organizationId,
                  email: email.toLowerCase(),
                  roles: validRoles,
                });
              } else {
                // Check member status and reactivate if needed
                const memberStatus = await checkMemberStatus({
                  email: email.toLowerCase(),
                  organizationId,
                });

                if (memberStatus.memberExists && memberStatus.isActive) {
                  // Member already exists and is active - send invitation email manually
                  await sendInvitationEmailToExistingMember({
                    email: email.toLowerCase(),
                    organizationId,
                    roles: validRoles,
                  });
                } else {
                  // Member doesn't exist - use server action to send the invitation
                  await inviteNewMember({
                    email: email.toLowerCase(),
                    organizationId,
                    roles: validRoles,
                  });
                }
              }
              successCount++;
            } catch (error) {
              console.error(`Failed to invite ${email}:`, error);
              failedInvites.push({
                email,
                error: error instanceof Error ? error.message : 'Unknown error',
              });
            }
          }

          // Handle results
          if (successCount > 0) {
            toast.success(t('successfullyInvitedMembers', { count: successCount }));

            if (failedInvites.length === 0) {
              form.reset();
              onOpenChange(false);
            }

            // Revalidate the page to refresh the member list
            router.refresh();
          }

          if (failedInvites.length > 0) {
            toast.error(
              `Failed to invite ${failedInvites.length} member(s): ${failedInvites.map((f) => f.email).join(', ')}`,
            );
          }
        } catch (csvError) {
          console.error('Error parsing CSV:', csvError);
          toast.error(t('failedToParseCsv'));
        }
      }
    } catch (error) {
      console.error('Error processing invitations:', error);
      toast.error(t('unexpectedErrorProcessingInvitations'));
    } finally {
      setIsLoading(false);
      inFlightRef.current = false;
    }
  }

  const handleModeChange = (newMode: string) => {
    if (newMode === 'manual' || newMode === 'csv') {
      setMode(newMode);
      form.setValue('mode', newMode, { shouldValidate: true });

      if (newMode === 'manual') {
        if (fields.length === 0) {
          append({ email: '', roles: DEFAULT_ROLES });
        }
        form.setValue('csvFile', undefined);
        setCsvFileName(null);
      } else if (newMode === 'csv') {
        form.setValue('manualInvites', undefined);
      }

      form.clearErrors();
    }
  };

  const csvTemplate = useMemo(() => {
    const primaryRole = normalizedAllowedRoles[0];
    const secondaryRole = normalizedAllowedRoles[1];
    const multiRoleExample =
      normalizedAllowedRoles.length > 1 ? `${primaryRole}|${secondaryRole}` : primaryRole;

    const rows = [
      'email,role',
      `john@company.com,${primaryRole}`,
      `jane@company.com,${multiRoleExample}`,
    ];

    return rows.join('\n');
  }, [normalizedAllowedRoles]);

  const csvTemplateDataUri = `data:text/csv;charset=utf-8,${encodeURIComponent(csvTemplate)}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-lg"
        onInteractOutside={(e) => {
          e.preventDefault();
        }}
      >
        <DialogHeader>
          <DialogTitle>{t('addUser')}</DialogTitle>
          <DialogDescription>{t('addUserDescription')}</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <Tabs value={mode} onValueChange={handleModeChange}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="manual">{t('manual')}</TabsTrigger>
                <TabsTrigger value="csv">{t('csv')}</TabsTrigger>
              </TabsList>

              <TabsContent value="manual" className="space-y-4 pt-4">
                {fields.map((item, index) => (
                  <div key={item.id} className="flex items-start gap-2">
                    <FormField
                      control={form.control}
                      name={`manualInvites.${index}.email`}
                      render={({ field }) => (
                        <FormItem className="flex-1">
                          {index === 0 && <FormLabel>{t('email')}</FormLabel>}
                          <FormControl>
                            <Input
                              className="h-10"
                              placeholder={t('emailPlaceholder')}
                              {...field}
                              value={field.value || ''}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <Controller
                      control={form.control}
                      name={`manualInvites.${index}.roles`}
                      render={({ field: { onChange, value }, fieldState: { error } }) => (
                        <FormItem className="w-[200px]">
                          {index === 0 && <FormLabel>{t('role')}</FormLabel>}
                          <MultiRoleCombobox
                            selectedRoles={value || []}
                            onSelectedRolesChange={onChange}
                            allowedRoles={normalizedAllowedRoles}
                            placeholder={t('selectRole')}
                          />
                          <FormMessage>{error?.message}</FormMessage>
                        </FormItem>
                      )}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => fields.length > 1 && remove(index)}
                      disabled={fields.length <= 1}
                      className={`mt-${index === 0 ? '6' : '0'} self-center ${fields.length <= 1 ? 'cursor-not-allowed opacity-50' : ''}`}
                      aria-label="Remove invite"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-2"
                  onClick={() =>
                    append({
                      email: '',
                      roles: DEFAULT_ROLES,
                    })
                  }
                >
                  <PlusCircle className="mr-2 h-4 w-4" />
                  {t('addAnother')}
                </Button>
                <FormDescription>{t('addUserDescription')}</FormDescription>
              </TabsContent>

              <TabsContent value="csv" className="space-y-4 pt-4">
                <FormField
                  control={form.control}
                  name="csvFile"
                  render={({ field: { onChange, value, ...fieldProps } }) => (
                    <FormItem>
                      <FormLabel>{t('csvFile')}</FormLabel>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => document.getElementById('csvFileInput')?.click()}
                        >
                          {t('chooseFile')}
                        </Button>
                        <span className="text-muted-foreground truncate text-sm">
                          {csvFileName || t('noFileChosen')}
                        </span>
                      </div>
                      <FormControl className="relative">
                        <Input
                          id="csvFileInput"
                          type="file"
                          accept=".csv"
                          {...fieldProps}
                          onChange={(event) => {
                            const fileList = event.target.files;
                            onChange(fileList);
                            setCsvFileName(fileList?.[0]?.name || null);
                          }}
                          className="sr-only"
                        />
                      </FormControl>
                      <FormDescription>
                        {t('csvDescription')}
                      </FormDescription>
                      <a
                        href={csvTemplateDataUri}
                        download="comp_invite_template.csv"
                        className="text-muted-foreground hover:text-foreground text-xs underline transition-colors"
                      >
                        {t('downloadTemplate')}
                      </a>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </TabsContent>
            </Tabs>

            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-0 sm:space-x-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isLoading}
                className="w-full sm:w-auto"
              >
                {tc('cancel')}
              </Button>
              <Button type="submit" disabled={isLoading} className="w-full sm:w-auto">
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isLoading ? t('addingEmployee') : t('invite')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
