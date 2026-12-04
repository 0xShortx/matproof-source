'use client';

import { api } from '@/lib/api-client';
import { Badge } from '@matproof/ui/badge';
import { Button } from '@matproof/ui/button';
import { Card, CardContent } from '@matproof/ui/card';
import { Input } from '@matproof/ui/input';
import { Label } from '@matproof/ui/label';
import { Textarea } from '@matproof/ui/textarea';
import { AlertTriangle, CheckCircle2, History, Loader2, RotateCcw, Save, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import {
  SEVERITIES,
  toJsonText,
  type CheckVersion,
  type DynamicCheck,
  type DynamicIntegration,
} from '../types';

const ENDPOINT = '/v1/admin/dynamic-integrations';

interface Props {
  integration: DynamicIntegration;
  check: DynamicCheck;
  onChanged: () => void;
}

/**
 * Editor for one declarative check.
 *
 * The definition is raw DSL JSON. Validate before saving: the API runs the same
 * Zod schema the interpreter uses, so an invalid step is caught here rather than
 * at 6 AM when the scheduled run hits it.
 */
export function CheckEditor({ integration, check, onChanged }: Props) {
  const [name, setName] = useState(check.name);
  const [description, setDescription] = useState(check.description);
  const [severity, setSeverity] = useState(check.defaultSeverity);
  const [taskMapping, setTaskMapping] = useState(check.taskMapping ?? '');
  const [definitionText, setDefinitionText] = useState(toJsonText(check.definition));
  const [note, setNote] = useState('');

  const [saving, setSaving] = useState(false);
  const [validating, setValidating] = useState(false);
  const [errors, setErrors] = useState<string[] | null>(null);
  const [validated, setValidated] = useState(false);

  const [versions, setVersions] = useState<CheckVersion[] | null>(null);
  const [loadingVersions, setLoadingVersions] = useState(false);

  function parseDefinition(): unknown | null {
    try {
      return JSON.parse(definitionText);
    } catch (error) {
      setErrors([`JSON is malformed: ${error instanceof Error ? error.message : String(error)}`]);
      setValidated(false);
      return null;
    }
  }

  async function validate() {
    const definition = parseDefinition();
    if (definition === null) return;

    setValidating(true);
    // The validate endpoint takes a whole integration definition, so wrap this
    // check in the integration it belongs to. Errors then point at the check.
    const response = await api.post<{ valid: boolean; errors?: string[] }>(`${ENDPOINT}/validate`, {
      slug: integration.slug,
      name: integration.name,
      description: integration.description,
      category: integration.category,
      logoUrl: integration.logoUrl,
      docsUrl: integration.docsUrl ?? undefined,
      baseUrl: integration.baseUrl ?? undefined,
      authConfig: integration.authConfig,
      capabilities: integration.capabilities,
      checks: [
        {
          checkSlug: check.checkSlug,
          name,
          description,
          defaultSeverity: severity,
          definition,
        },
      ],
    });
    setValidating(false);

    if (response.error) {
      setErrors([response.error]);
      setValidated(false);
      return;
    }

    if (response.data?.valid) {
      setErrors(null);
      setValidated(true);
      toast.success('Definition is valid');
      return;
    }

    setErrors(response.data?.errors ?? ['Definition is not valid']);
    setValidated(false);
  }

  async function save() {
    const definition = parseDefinition();
    if (definition === null) return;

    setSaving(true);
    const response = await api.patch(`${ENDPOINT}/${integration.id}/checks/${check.id}`, {
      name,
      description,
      defaultSeverity: severity,
      taskMapping: taskMapping || null,
      definition,
      source: 'manual',
      note: note || undefined,
    });
    setSaving(false);

    if (response.error) {
      toast.error(response.error);
      return;
    }

    toast.success('Check saved. The previous version was snapshotted.');
    setNote('');
    setVersions(null);
    onChanged();
  }

  async function remove() {
    if (!confirm(`Delete check "${check.checkSlug}"?`)) return;

    const response = await api.delete(`${ENDPOINT}/${integration.id}/checks/${check.id}`);
    if (response.error) {
      toast.error(response.error);
      return;
    }
    toast.success('Check deleted');
    onChanged();
  }

  async function loadVersions() {
    setLoadingVersions(true);
    // The endpoint wraps the array: { versions: [...] }. Reading it as a bare
    // array put an object into state and crashed the render on .map.
    const response = await api.get<{ versions: CheckVersion[] }>(
      `${ENDPOINT}/${integration.id}/checks/${check.id}/versions`,
    );
    setLoadingVersions(false);

    if (response.error) {
      toast.error(response.error);
      return;
    }
    setVersions(response.data?.versions ?? []);
  }

  async function restore(versionId: string) {
    if (!confirm('Restore this version? The current logic is snapshotted first.')) return;

    const response = await api.post(
      `${ENDPOINT}/${integration.id}/checks/${check.id}/restore/${versionId}`,
    );
    if (response.error) {
      toast.error(response.error);
      return;
    }
    toast.success('Version restored');
    setVersions(null);
    onChanged();
  }

  return (
    <Card>
      <CardContent className="space-y-4 pt-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <code className="text-sm font-medium">{check.checkSlug}</code>
            <Badge variant={check.isEnabled ? 'default' : 'secondary'}>
              {check.isEnabled ? 'Enabled' : 'Disabled'}
            </Badge>
          </div>
          <Button variant="outline" size="sm" onClick={remove}>
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Severity</Label>
            <select
              className="h-9 w-full rounded-md border bg-background px-3 text-sm"
              value={severity}
              onChange={(e) => setSeverity(e.target.value)}
            >
              {SEVERITIES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <Label>Description</Label>
          <Input value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>

        <div className="space-y-2">
          <Label>Task template</Label>
          <Input
            placeholder="e.g. secureDevices — leave empty for none"
            value={taskMapping}
            onChange={(e) => setTaskMapping(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            When the check passes, tasks of this template are completed.
          </p>
        </div>

        <div className="space-y-2">
          <Label>Definition (DSL)</Label>
          <Textarea
            className="min-h-[280px] font-mono text-xs"
            spellCheck={false}
            value={definitionText}
            onChange={(e) => {
              setDefinitionText(e.target.value);
              setValidated(false);
              setErrors(null);
            }}
          />
          <p className="text-xs text-muted-foreground">
            Steps: fetch, fetchPages, forEach, aggregate, branch, emit, code.
          </p>
        </div>

        {errors && (
          <div className="rounded-md border border-destructive/40 bg-destructive/5 p-3">
            <div className="flex items-center gap-2 text-sm font-medium text-destructive">
              <AlertTriangle className="h-4 w-4" />
              Not valid
            </div>
            <ul className="mt-2 space-y-1 text-xs text-destructive">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </div>
        )}

        {validated && !errors && (
          <div className="flex items-center gap-2 rounded-md border border-green-500/40 bg-green-500/5 p-3 text-sm text-green-700 dark:text-green-400">
            <CheckCircle2 className="h-4 w-4" />
            Definition is valid
          </div>
        )}

        <div className="space-y-2">
          <Label>Change note</Label>
          <Input
            placeholder="Why this changed. Stored with the version snapshot."
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={validate} disabled={validating}>
            {validating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Validate
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            Save
          </Button>
          <Button variant="outline" onClick={loadVersions} disabled={loadingVersions}>
            {loadingVersions ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <History className="mr-2 h-4 w-4" />
            )}
            History
          </Button>
        </div>

        {versions && (
          <div className="space-y-2 rounded-md border p-3">
            <p className="text-sm font-medium">Versions</p>
            {versions.length === 0 && (
              <p className="text-xs text-muted-foreground">No snapshots yet.</p>
            )}
            {versions.map((version) => (
              <div
                key={version.id}
                className="flex items-center justify-between gap-4 border-b pb-2 last:border-0 last:pb-0"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs">
                    <span>{new Date(version.createdAt).toLocaleString()}</span>
                    <Badge variant="outline">{version.source}</Badge>
                  </div>
                  {version.note && (
                    <p className="truncate text-xs text-muted-foreground">{version.note}</p>
                  )}
                </div>
                <Button variant="outline" size="sm" onClick={() => restore(version.id)}>
                  <RotateCcw className="mr-2 h-4 w-4" />
                  Restore
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
