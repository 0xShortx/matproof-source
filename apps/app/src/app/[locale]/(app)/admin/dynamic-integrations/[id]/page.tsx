'use client';

import { api } from '@/lib/api-client';
import { Badge } from '@matproof/ui/badge';
import { Button } from '@matproof/ui/button';
import { Card, CardContent } from '@matproof/ui/card';
import { Input } from '@matproof/ui/input';
import { Label } from '@matproof/ui/label';
import { Textarea } from '@matproof/ui/textarea';
import { ArrowLeft, Loader2, Plus, Save } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import useSWR from 'swr';
import { CATEGORIES, CAPABILITIES, toJsonText, type DynamicIntegration } from '../types';
import { CheckEditor } from './CheckEditor';
import { CheckRuns } from './CheckRuns';

const ENDPOINT = '/v1/admin/dynamic-integrations';

export default function DynamicIntegrationDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const { data, isLoading, mutate } = useSWR<DynamicIntegration>(
    `${ENDPOINT}/${id}`,
    async (url: string) => {
      const response = await api.get<DynamicIntegration>(url);
      if (response.error) throw new Error(response.error);
      return response.data as DynamicIntegration;
    },
  );

  if (isLoading || !data) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/admin/dynamic-integrations">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h2 className="text-2xl font-semibold">{data.name}</h2>
          <p className="text-sm text-muted-foreground">
            <code>{data.slug}</code> · {data.checks.length} check
            {data.checks.length === 1 ? '' : 's'}
          </p>
        </div>
        <Badge variant={data.isActive ? 'default' : 'secondary'}>
          {data.isActive ? 'Active' : 'Inactive'}
        </Badge>
        <Badge variant={data.isVerified ? 'default' : 'destructive'}>
          {data.isVerified ? 'Verified' : 'Unverified — findings held'}
        </Badge>
      </div>

      <VerificationPanel integration={data} onChanged={() => void mutate()} />

      <IntegrationForm integration={data} onSaved={() => void mutate()} />

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-medium">Checks</h3>
          <AddCheckButton integrationId={id} onAdded={() => void mutate()} />
        </div>

        {data.checks.length === 0 && (
          <Card>
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              No checks yet. An integration with no checks proves nothing.
            </CardContent>
          </Card>
        )}

        {data.checks.map((check) => (
          <CheckEditor
            key={check.id}
            integration={data}
            check={check}
            onChanged={() => void mutate()}
          />
        ))}
      </div>

      <CheckRuns integrationId={id} />
    </div>
  );
}

/**
 * Until an integration is verified, every finding it produces is held rather than
 * shown to the customer. That is the right default for a definition nobody has
 * run against real data, and the wrong one forever — so the step to clear it has
 * to be visible, and has to say what it means.
 */
function VerificationPanel({
  integration,
  onChanged,
}: {
  integration: DynamicIntegration;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);

  async function toggle() {
    const verifying = !integration.isVerified;
    if (
      verifying &&
      !confirm(
        `Mark ${integration.slug} verified?\n\n` +
          'Its findings will start appearing on customer compliance tasks. ' +
          'Only do this after running its checks against a real tenant and ' +
          'comparing the results with the vendor\'s own console.',
      )
    ) {
      return;
    }

    setBusy(true);
    const response = await api.post(
      `${ENDPOINT}/${integration.id}/${verifying ? 'verify' : 'unverify'}`,
    );
    setBusy(false);

    if (response.error) {
      toast.error(response.error);
      return;
    }
    toast.success(verifying ? 'Verified — findings will now reach customers' : 'Verification withdrawn — findings held again');
    onChanged();
  }

  return (
    <Card>
      <CardContent className="flex items-center justify-between gap-4 py-4">
        <div className="min-w-0">
          <p className="text-sm font-medium">
            {integration.isVerified ? 'Verified' : 'Not verified'}
          </p>
          <p className="text-sm text-muted-foreground">
            {integration.isVerified
              ? `Findings from this integration are shown to customers. Verified by ${integration.verifiedBy ?? 'unknown'}${integration.verifiedAt ? ` on ${new Date(integration.verifiedAt).toLocaleDateString()}` : ''}.`
              : 'Every finding this integration produces is held for review and never reaches a customer. Run its checks against a real tenant first, then verify.'}
          </p>
        </div>
        <Button
          variant={integration.isVerified ? 'outline' : 'default'}
          onClick={toggle}
          disabled={busy || integration.checks.length === 0}
        >
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          {integration.isVerified ? 'Withdraw' : 'Mark verified'}
        </Button>
      </CardContent>
    </Card>
  );
}

function IntegrationForm({
  integration,
  onSaved,
}: {
  integration: DynamicIntegration;
  onSaved: () => void;
}) {
  const [form, setForm] = useState({
    name: integration.name,
    description: integration.description,
    category: integration.category,
    logoUrl: integration.logoUrl,
    docsUrl: integration.docsUrl ?? '',
    baseUrl: integration.baseUrl ?? '',
  });
  const [authText, setAuthText] = useState(toJsonText(integration.authConfig));
  const [capabilities, setCapabilities] = useState<string[]>(integration.capabilities ?? ['checks']);
  const [saving, setSaving] = useState(false);

  async function save() {
    let authConfig: unknown;
    try {
      authConfig = JSON.parse(authText);
    } catch (error) {
      toast.error(`Auth config JSON is malformed: ${error instanceof Error ? error.message : ''}`);
      return;
    }

    setSaving(true);
    const response = await api.patch(`${ENDPOINT}/${integration.id}`, {
      ...form,
      docsUrl: form.docsUrl || null,
      baseUrl: form.baseUrl || null,
      authConfig,
      capabilities,
    });
    setSaving(false);

    if (response.error) {
      toast.error(response.error);
      return;
    }
    toast.success('Integration saved');
    onSaved();
  }

  return (
    <Card>
      <CardContent className="space-y-4 pt-6">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Name</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label>Category</Label>
            <select
              className="h-9 w-full rounded-md border bg-background px-3 text-sm"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label>API base URL</Label>
            <Input
              value={form.baseUrl}
              onChange={(e) => setForm({ ...form, baseUrl: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label>Docs URL</Label>
            <Input
              value={form.docsUrl}
              onChange={(e) => setForm({ ...form, docsUrl: e.target.value })}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label>Description</Label>
          <Input
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </div>

        <div className="space-y-2">
          <Label>Logo URL</Label>
          <Input
            value={form.logoUrl}
            onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
          />
        </div>

        <div className="space-y-2">
          <Label>Capabilities</Label>
          <div className="flex flex-wrap gap-2">
            {CAPABILITIES.map((capability) => {
              const on = capabilities.includes(capability);
              return (
                <Button
                  key={capability}
                  type="button"
                  variant={on ? 'default' : 'outline'}
                  size="sm"
                  onClick={() =>
                    setCapabilities(
                      on
                        ? capabilities.filter((c) => c !== capability)
                        : [...capabilities, capability],
                    )
                  }
                >
                  {capability}
                </Button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <Label>Auth config</Label>
          <Textarea
            className="min-h-[140px] font-mono text-xs"
            spellCheck={false}
            value={authText}
            onChange={(e) => setAuthText(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            Types: oauth2, api_key, basic, jwt, custom.
          </p>
        </div>

        <div className="flex justify-end">
          <Button onClick={save} disabled={saving}>
            {saving ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            Save integration
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function AddCheckButton({
  integrationId,
  onAdded,
}: {
  integrationId: string;
  onAdded: () => void;
}) {
  const [busy, setBusy] = useState(false);

  async function add() {
    const checkSlug = prompt('Check slug (e.g. mfa_enabled)')?.trim();
    if (!checkSlug) return;

    setBusy(true);
    const response = await api.post(`${ENDPOINT}/${integrationId}/checks`, {
      checkSlug,
      name: checkSlug.replace(/_/g, ' '),
      description: 'Describe what this check proves',
      defaultSeverity: 'medium',
      // A minimal valid definition. Edit it below.
      definition: { steps: [] },
    });
    setBusy(false);

    if (response.error) {
      toast.error(response.error);
      return;
    }
    toast.success('Check added');
    onAdded();
  }

  return (
    <Button size="sm" onClick={add} disabled={busy}>
      {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
      Add check
    </Button>
  );
}
