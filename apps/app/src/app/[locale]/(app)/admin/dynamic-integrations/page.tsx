'use client';

import { api } from '@/lib/api-client';
import { Badge } from '@matproof/ui/badge';
import { Button } from '@matproof/ui/button';
import { Card, CardContent } from '@matproof/ui/card';
import { Input } from '@matproof/ui/input';
import { Label } from '@matproof/ui/label';
import { Loader2, Plus, Power, PowerOff, Search, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import useSWR from 'swr';
import { CATEGORIES, type DynamicIntegrationSummary } from './types';

const ENDPOINT = '/v1/admin/dynamic-integrations';

/**
 * Accept what a human types. "api.acme.com" is a base URL to everyone except a
 * URL parser, which rejects it for having no scheme.
 */
export function normaliseUrl(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

/**
 * Authoring surface for DB-backed integrations.
 *
 * A dynamic integration lives entirely in the database, so it can be added
 * without a deployment. This page lists them and creates the shell; the checks
 * and their DSL are edited on the detail page.
 */
export default function DynamicIntegrationsPage() {
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [draft, setDraft] = useState({
    slug: '',
    name: '',
    description: '',
    category: 'Security',
    logoUrl: '',
    baseUrl: '',
  });

  const { data, isLoading, mutate } = useSWR<DynamicIntegrationSummary[]>(ENDPOINT, async (url: string) => {
    const response = await api.get<DynamicIntegrationSummary[]>(url);
    if (response.error) throw new Error(response.error);
    return response.data ?? [];
  });

  const integrations = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return data ?? [];
    return (data ?? []).filter(
      (i) => i.slug.includes(term) || i.name.toLowerCase().includes(term),
    );
  }, [data, search]);

  async function createIntegration() {
    if (!draft.slug || !draft.name) {
      toast.error('Slug and name are required');
      return;
    }

    setCreating(true);
    const response = await api.post(ENDPOINT, {
      ...draft,
      description: draft.description || draft.name,
      logoUrl: draft.logoUrl || `https://img.logo.dev/${draft.slug}.com`,
      // A bare host is what people type. The schema wants a URL.
      baseUrl: normaliseUrl(draft.baseUrl),
      // A new integration starts inactive and with no auth. Both are set on the
      // detail page, before anyone can connect it.
      authConfig: { type: 'api_key', config: { in: 'header', name: 'Authorization' } },
      capabilities: ['checks'],
      // Required by the schema. A new integration has no checks yet; they are
      // added on the detail page.
      checks: [],
      isActive: false,
    });
    setCreating(false);

    if (response.error) {
      // Show which field is wrong. The summary alone ("Invalid integration
      // definition") leaves no way to work out what to change.
      const detail = response.errors
        ?.map((e) => (e.path ? `${e.path}: ${e.message}` : e.message))
        .join(' · ');
      toast.error(detail ? `${response.error} — ${detail}` : response.error);
      return;
    }

    toast.success(`Created ${draft.slug}`);
    setShowCreate(false);
    setDraft({ slug: '', name: '', description: '', category: 'Security', logoUrl: '', baseUrl: '' });
    void mutate();
  }

  async function toggleActive(integration: DynamicIntegrationSummary) {
    setBusyId(integration.id);
    const action = integration.isActive ? 'deactivate' : 'activate';
    const response = await api.post(`${ENDPOINT}/${integration.id}/${action}`);
    setBusyId(null);

    if (response.error) {
      toast.error(response.error);
      return;
    }
    toast.success(`${integration.slug} ${action}d`);
    void mutate();
  }

  async function remove(integration: DynamicIntegrationSummary) {
    if (!confirm(`Delete ${integration.slug} and its ${integration.checksCount} checks?`)) return;

    setBusyId(integration.id);
    const response = await api.delete(`${ENDPOINT}/${integration.id}`);
    setBusyId(null);

    if (response.error) {
      toast.error(response.error);
      return;
    }
    toast.success(`Deleted ${integration.slug}`);
    void mutate();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold">Dynamic Integrations</h2>
          <p className="text-sm text-muted-foreground">
            Integrations stored in the database. No deployment needed.
          </p>
        </div>
        <Button onClick={() => setShowCreate((v) => !v)}>
          <Plus className="mr-2 h-4 w-4" />
          New integration
        </Button>
      </div>

      {showCreate && (
        <Card>
          <CardContent className="space-y-4 pt-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="slug">Slug</Label>
                <Input
                  id="slug"
                  placeholder="acme-scanner"
                  value={draft.slug}
                  onChange={(e) =>
                    setDraft({ ...draft, slug: e.target.value.toLowerCase().replace(/\s+/g, '-') })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  placeholder="Acme Scanner"
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="category">Category</Label>
                <select
                  id="category"
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                  value={draft.category}
                  onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="baseUrl">API base URL</Label>
                <Input
                  id="baseUrl"
                  placeholder="https://api.acme.com"
                  value={draft.baseUrl}
                  onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Input
                id="description"
                placeholder="What this integration proves"
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowCreate(false)}>
                Cancel
              </Button>
              <Button onClick={createIntegration} disabled={creating}>
                {creating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="pl-9"
          placeholder="Search by slug or name"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {isLoading && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading
        </div>
      )}

      {!isLoading && integrations.length === 0 && (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No dynamic integrations yet.
          </CardContent>
        </Card>
      )}

      <div className="space-y-2">
        {integrations.map((integration) => (
          <Card key={integration.id}>
            <CardContent className="flex items-center justify-between gap-4 py-4">
              <Link href={`/admin/dynamic-integrations/${integration.id}`} className="min-w-0 flex-1">
                <div className="flex items-center gap-3">
                  <span className="font-medium">{integration.name}</span>
                  <code className="text-xs text-muted-foreground">{integration.slug}</code>
                  <Badge variant="outline">{integration.category}</Badge>
                  <Badge variant={integration.isActive ? 'default' : 'secondary'}>
                    {integration.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </div>
                <p className="mt-1 truncate text-sm text-muted-foreground">
                  {integration.checksCount} check
                  {integration.checksCount === 1 ? '' : 's'} · {integration.description}
                </p>
              </Link>

              <div className="flex shrink-0 items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busyId === integration.id}
                  onClick={() => toggleActive(integration)}
                >
                  {integration.isActive ? (
                    <PowerOff className="h-4 w-4" />
                  ) : (
                    <Power className="h-4 w-4" />
                  )}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busyId === integration.id}
                  onClick={() => remove(integration)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
