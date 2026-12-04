'use client';

import {
  useAiAgentCredentials,
  useAiAgentCredentialMutations,
} from '@/hooks/use-ai-agent-credentials';
import { Button } from '@matproof/ui/button';
import { Input } from '@matproof/ui/input';
import { KeyRound, Loader2, Lock, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import type { CredentialFieldDefinition } from '../data/integrations';

interface AiAgentCredentialFormProps {
  integrationId: string;
  integrationName: string;
  credentialFields: CredentialFieldDefinition[];
}

export function AiAgentCredentialForm({
  integrationId,
  integrationName,
  credentialFields,
}: AiAgentCredentialFormProps) {
  const t = useTranslations('integrations');
  const tc = useTranslations('common');
  const { credentials, refresh } = useAiAgentCredentials();
  const { saveCredential, deleteCredential } = useAiAgentCredentialMutations();

  const existingCredential = credentials.find(
    (c) => c.integrationId === integrationId,
  );

  const [values, setValues] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Reset form values when integration changes
  useEffect(() => {
    setValues({});
  }, [integrationId]);

  const handleSave = useCallback(async () => {
    // Validate required fields
    for (const field of credentialFields) {
      if (field.required !== false && !values[field.id]?.trim()) {
        toast.error(t('fieldIsRequired', { field: field.label }));
        return;
      }
    }

    setIsSaving(true);
    try {
      await saveCredential(integrationId, values);
      await refresh();
      setValues({});
      toast.success(t('credentialsSavedFor', { name: integrationName }));
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t('failedToSaveCredentials'),
      );
    } finally {
      setIsSaving(false);
    }
  }, [integrationId, integrationName, values, credentialFields, saveCredential, refresh]);

  const handleDelete = useCallback(async () => {
    setIsDeleting(true);
    try {
      await deleteCredential(integrationId);
      await refresh();
      toast.success(t('credentialsRemovedFor', { name: integrationName }));
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t('failedToRemoveCredentials'),
      );
    } finally {
      setIsDeleting(false);
    }
  }, [integrationId, integrationName, deleteCredential, refresh]);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
          <KeyRound className="w-4 h-4 text-primary" />
        </div>
        <h4 className="text-base font-semibold text-foreground">
          {t('apiCredentials')}
        </h4>
      </div>

      {existingCredential ? (
        <div className="p-4 rounded-xl bg-green-500/5 border border-green-500/20 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-green-600" />
              <span className="text-sm font-medium text-green-700 dark:text-green-400">
                {t('credentialsSaved')}
              </span>
            </div>
            <span className="text-xs text-muted-foreground">
              Updated{' '}
              {new Date(existingCredential.updatedAt).toLocaleDateString()}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                // Show the form to update
                const emptyValues: Record<string, string> = {};
                for (const field of credentialFields) {
                  emptyValues[field.id] = '';
                }
                setValues(emptyValues);
              }}
            >
              {t('updateCredentials')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleDelete}
              disabled={isDeleting}
              className="text-destructive hover:text-destructive"
            >
              {isDeleting ? (
                <Loader2 className="w-3 h-3 animate-spin mr-1" />
              ) : (
                <Trash2 className="w-3 h-3 mr-1" />
              )}
              {t('remove')}
            </Button>
          </div>

          {/* Show update form if user clicked "Update credentials" */}
          {Object.keys(values).length > 0 && (
            <div className="pt-3 border-t border-border/50 space-y-3">
              {credentialFields.map((field) => (
                <div key={field.id} className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">
                    {field.label}
                    {field.required !== false && (
                      <span className="text-destructive ml-0.5">*</span>
                    )}
                  </label>
                  <Input
                    type={field.type === 'password' ? 'password' : 'text'}
                    placeholder={field.placeholder}
                    value={values[field.id] || ''}
                    onChange={(e) =>
                      setValues((prev) => ({
                        ...prev,
                        [field.id]: e.target.value,
                      }))
                    }
                  />
                  {field.helpText && (
                    <p className="text-[11px] text-muted-foreground">
                      {field.helpText}
                    </p>
                  )}
                </div>
              ))}
              <div className="flex gap-2">
                <Button
                  size="sm"
                  onClick={handleSave}
                  disabled={isSaving}
                >
                  {isSaving && (
                    <Loader2 className="w-3 h-3 animate-spin mr-1" />
                  )}
                  {tc('save')}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setValues({})}
                >
                  {tc('cancel')}
                </Button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="p-4 rounded-xl bg-muted/50 border border-border/50 space-y-3">
          <p className="text-sm text-muted-foreground">
            Store your API credentials securely. They are encrypted at rest and
            used by the AI agent when connecting to {integrationName}.
          </p>
          {credentialFields.map((field) => (
            <div key={field.id} className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">
                {field.label}
                {field.required !== false && (
                  <span className="text-destructive ml-0.5">*</span>
                )}
              </label>
              <Input
                type={field.type === 'password' ? 'password' : 'text'}
                placeholder={field.placeholder}
                value={values[field.id] || ''}
                onChange={(e) =>
                  setValues((prev) => ({
                    ...prev,
                    [field.id]: e.target.value,
                  }))
                }
              />
              {field.helpText && (
                <p className="text-[11px] text-muted-foreground">
                  {field.helpText}
                </p>
              )}
            </div>
          ))}
          <Button size="sm" onClick={handleSave} disabled={isSaving}>
            {isSaving && (
              <Loader2 className="w-3 h-3 animate-spin mr-1" />
            )}
            {t('saveCredentials')}
          </Button>
        </div>
      )}
    </div>
  );
}
