'use client';

import { Button } from '@matproof/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@matproof/ui/card';
import { Checkbox } from '@matproof/ui/checkbox';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { updateEmailPreferencesAction } from '../actions/update-email-preferences';

interface EmailPreferences {
  policyNotifications: boolean;
  taskReminders: boolean;
  weeklyTaskDigest: boolean;
  unassignedItemsNotifications: boolean;
  taskMentions: boolean;
  taskAssignments: boolean;
}

interface Props {
  initialPreferences: EmailPreferences;
  email: string;
}

export function EmailNotificationPreferences({ initialPreferences, email }: Props) {
  const t = useTranslations('settings');
  const tc = useTranslations('common');
  // Normal logic: true = subscribed (checked), false = unsubscribed (unchecked)
  const [preferences, setPreferences] = useState<EmailPreferences>(initialPreferences);
  const [saving, setSaving] = useState(false);

  const { execute } = useAction(updateEmailPreferencesAction, {
    onSuccess: () => {
      toast.success(t('emailPreferencesUpdated'));
      setSaving(false);
    },
    onError: ({ error }) => {
      toast.error(error.serverError || t('failedToUpdatePreferences'));
      setSaving(false);
    },
  });

  const handleToggle = (key: keyof EmailPreferences, checked: boolean) => {
    setPreferences((prev) => ({
      ...prev,
      [key]: checked,
    }));
  };

  const handleSelectAll = () => {
    // If all are enabled (all true), disable all (set all to false)
    // If any are disabled (some false), enable all (set all to true)
    const allEnabled = Object.values(preferences).every((v) => v === true);
    setPreferences({
      policyNotifications: !allEnabled,
      taskReminders: !allEnabled,
      weeklyTaskDigest: !allEnabled,
      unassignedItemsNotifications: !allEnabled,
      taskMentions: !allEnabled,
      taskAssignments: !allEnabled,
    });
  };

  const handleSave = async () => {
    setSaving(true);
    execute({ preferences });
  };

  // Check if all are disabled (all false)
  const allDisabled = Object.values(preferences).every((v) => v === false);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('emailNotifications')}</CardTitle>
        <CardDescription>
          {t('emailNotificationsDescription', { email })}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between border-b pb-4">
          <div>
            <label className="text-base font-medium text-foreground">{t('enableAll')}</label>
            <p className="text-sm text-muted-foreground">{t('toggleAllNotifications')}</p>
          </div>
          <Button onClick={handleSelectAll} variant="outline" size="sm">
            {Object.values(preferences).every((v) => v === true) ? t('disableAll') : t('enableAll')}
          </Button>
        </div>

        <div className="space-y-4">
          <label className="flex cursor-pointer items-start gap-4 rounded-lg border p-4 hover:bg-muted/50 transition-colors">
            <Checkbox
              checked={preferences.policyNotifications}
              onCheckedChange={(checked) => handleToggle('policyNotifications', checked === true)}
              className="mt-1 shrink-0"
            />
            <div className="flex-1 min-w-0">
              <div className="font-medium text-foreground">{t('policyNotifications')}</div>
              <div className="text-sm text-muted-foreground">
                {t('policyNotificationsDescription')}
              </div>
            </div>
          </label>

          <label className="flex cursor-pointer items-start gap-4 rounded-lg border p-4 hover:bg-muted/50 transition-colors">
            <Checkbox
              checked={preferences.taskReminders}
              onCheckedChange={(checked) => handleToggle('taskReminders', checked === true)}
              className="mt-1 shrink-0"
            />
            <div className="flex-1 min-w-0">
              <div className="font-medium text-foreground">{t('taskReminders')}</div>
              <div className="text-sm text-muted-foreground">
                {t('taskRemindersDescription')}
              </div>
            </div>
          </label>

          <label className="flex cursor-pointer items-start gap-4 rounded-lg border p-4 hover:bg-muted/50 transition-colors">
            <Checkbox
              checked={preferences.weeklyTaskDigest}
              onCheckedChange={(checked) => handleToggle('weeklyTaskDigest', checked === true)}
              className="mt-1 shrink-0"
            />
            <div className="flex-1 min-w-0">
              <div className="font-medium text-foreground">{t('weeklyTaskDigest')}</div>
              <div className="text-sm text-muted-foreground">
                {t('weeklyTaskDigestDescription')}
              </div>
            </div>
          </label>

          <label className="flex cursor-pointer items-start gap-4 rounded-lg border p-4 hover:bg-muted/50 transition-colors">
            <Checkbox
              checked={preferences.unassignedItemsNotifications}
              onCheckedChange={(checked) =>
                handleToggle('unassignedItemsNotifications', checked === true)
              }
              className="mt-1 shrink-0"
            />
            <div className="flex-1 min-w-0">
              <div className="font-medium text-foreground">{t('unassignedItemsNotifications')}</div>
              <div className="text-sm text-muted-foreground">
                {t('unassignedItemsNotificationsDescription')}
              </div>
            </div>
          </label>

          <label className="flex cursor-pointer items-start gap-4 rounded-lg border p-4 hover:bg-muted/50 transition-colors">
            <Checkbox
              checked={preferences.taskMentions}
              onCheckedChange={(checked) => handleToggle('taskMentions', checked === true)}
              className="mt-1 shrink-0"
            />
            <div className="flex-1 min-w-0">
              <div className="font-medium text-foreground">{t('taskMentions')}</div>
              <div className="text-sm text-muted-foreground">
                {t('taskMentionsDescription')}
              </div>
            </div>
          </label>

          <label className="flex cursor-pointer items-start gap-4 rounded-lg border p-4 hover:bg-muted/50 transition-colors">
            <Checkbox
              checked={preferences.taskAssignments}
              onCheckedChange={(checked) => handleToggle('taskAssignments', checked === true)}
              className="mt-1 shrink-0"
            />
            <div className="flex-1 min-w-0">
              <div className="font-medium text-foreground">{t('taskAssignments')}</div>
              <div className="text-sm text-muted-foreground">
                {t('taskAssignmentsDescription')}
              </div>
            </div>
          </label>
        </div>
      </CardContent>
      <CardFooter className="flex justify-between">
        <div className="text-muted-foreground text-xs">
          {t('unsubscribeLinkNote')}
        </div>
        <Button onClick={handleSave} disabled={saving}>
          {saving ? tc('saving') : tc('save')}
        </Button>
      </CardFooter>
    </Card>
  );
}
