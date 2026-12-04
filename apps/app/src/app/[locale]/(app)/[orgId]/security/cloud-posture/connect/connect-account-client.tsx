'use client';

import { Button, PageHeader, PageLayout } from '@matproof/ui';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@matproof/ui/card';
import { Input } from '@matproof/ui/input';
import { Label } from '@matproof/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@matproof/ui/select';
import { Textarea } from '@matproof/ui/textarea';
import { Info, Loader2 } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

import { useConnectAccount, type CloudProvider } from '../hooks/use-cloud-posture';

const PROVIDER_LABEL: Record<CloudProvider, string> = {
  aws: 'Amazon Web Services',
  azure: 'Microsoft Azure',
  gcp: 'Google Cloud',
  kubernetes: 'Kubernetes',
  m365: 'Microsoft 365',
};

const ACCOUNT_LABEL: Record<CloudProvider, string> = {
  aws: 'AWS account ID',
  azure: 'Azure subscription ID',
  gcp: 'GCP project ID',
  kubernetes: 'Cluster name',
  m365: 'M365 tenant / domain',
};

const CRED_HELP: Record<CloudProvider, string> = {
  aws: 'Use a read-only IAM principal (SecurityAudit + ViewOnlyAccess).',
  azure: 'Use a service principal with the Reader role on the subscription.',
  gcp: 'Use a service account with Viewer / Security Reviewer roles.',
  kubernetes: 'Paste a read-only kubeconfig for the cluster.',
  m365: 'Use an Entra ID app registration (service principal) with read access.',
};

export function ConnectAccountClient({ orgId }: { orgId: string }) {
  const router = useRouter();
  const { connect, isSubmitting } = useConnectAccount(orgId);

  const [provider, setProvider] = useState<CloudProvider>('aws');
  const [accountId, setAccountId] = useState('');
  const [name, setName] = useState('');
  const [regions, setRegions] = useState('');
  // Per-provider credential fields:
  const [accessKeyId, setAccessKeyId] = useState('');
  const [secretAccessKey, setSecretAccessKey] = useState('');
  const [sessionToken, setSessionToken] = useState('');
  const [tenantId, setTenantId] = useState('');
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [serviceAccountKey, setServiceAccountKey] = useState('');
  const [kubeconfig, setKubeconfig] = useState('');

  // Azure and M365 share the same service-principal credential fields.
  const usesServicePrincipal = provider === 'azure' || provider === 'm365';

  const credentials = useMemo<Record<string, string>>(() => {
    const c: Record<string, string> = {};
    if (provider === 'aws') {
      c.accessKeyId = accessKeyId;
      c.secretAccessKey = secretAccessKey;
      if (sessionToken) c.sessionToken = sessionToken;
    } else if (provider === 'azure' || provider === 'm365') {
      c.tenantId = tenantId;
      c.clientId = clientId;
      c.clientSecret = clientSecret;
    } else if (provider === 'gcp') {
      c.serviceAccountKey = serviceAccountKey;
    } else {
      c.kubeconfig = kubeconfig;
    }
    return c;
  }, [
    provider, accessKeyId, secretAccessKey, sessionToken,
    tenantId, clientId, clientSecret, serviceAccountKey, kubeconfig,
  ]);

  const credsComplete =
    provider === 'aws'
      ? !!(accessKeyId.trim() && secretAccessKey.trim())
      : usesServicePrincipal
        ? !!(tenantId.trim() && clientId.trim() && clientSecret.trim())
        : provider === 'gcp'
          ? !!serviceAccountKey.trim()
          : !!kubeconfig.trim();

  const canSubmit = !!accountId.trim() && credsComplete && !isSubmitting;

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!canSubmit) return;
    try {
      await connect({
        provider,
        accountId: accountId.trim(),
        name: name.trim() || undefined,
        regions:
          provider === 'aws'
            ? regions.split(',').map((r) => r.trim()).filter(Boolean)
            : [],
        credentials,
      });
      toast.success('Cloud account connected');
      router.push(`/${orgId}/security/cloud-posture`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to connect account');
    }
  };

  return (
    <PageLayout fillHeight>
      <PageHeader title="Connect a cloud account">
        Connect an AWS, Azure or GCP account for continuous Prowler scanning.
      </PageHeader>

      <form onSubmit={handleSubmit} className="mx-auto w-full max-w-2xl space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Cloud account</CardTitle>
            <CardDescription>{CRED_HELP[provider]} Credentials are encrypted at rest and only used to run a scan.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Provider</Label>
              <Select value={provider} onValueChange={(v) => setProvider(v as CloudProvider)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="aws">{PROVIDER_LABEL.aws}</SelectItem>
                  <SelectItem value="azure">{PROVIDER_LABEL.azure}</SelectItem>
                  <SelectItem value="gcp">{PROVIDER_LABEL.gcp}</SelectItem>
                  <SelectItem value="kubernetes">{PROVIDER_LABEL.kubernetes}</SelectItem>
                  <SelectItem value="m365">{PROVIDER_LABEL.m365}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="name">Name (optional)</Label>
              <Input id="name" placeholder="production" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="accountId">{ACCOUNT_LABEL[provider]}</Label>
              <Input id="accountId" value={accountId} onChange={(e) => setAccountId(e.target.value)} required />
            </div>

            {provider === 'aws' && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="regions">Regions (optional, comma-separated)</Label>
                  <Input id="regions" placeholder="eu-central-1, eu-west-1" value={regions} onChange={(e) => setRegions(e.target.value)} />
                  <p className="text-xs text-muted-foreground">Leave blank to scan all enabled regions.</p>
                </div>
                <Field id="accessKeyId" label="Access key ID" value={accessKeyId} onChange={setAccessKeyId} />
                <Field id="secretAccessKey" label="Secret access key" value={secretAccessKey} onChange={setSecretAccessKey} secret />
                <Field id="sessionToken" label="Session token (optional)" value={sessionToken} onChange={setSessionToken} secret />
              </>
            )}

            {usesServicePrincipal && (
              <>
                <Field id="tenantId" label="Tenant ID" value={tenantId} onChange={setTenantId} />
                <Field id="clientId" label="Client ID (app ID)" value={clientId} onChange={setClientId} />
                <Field id="clientSecret" label="Client secret" value={clientSecret} onChange={setClientSecret} secret />
              </>
            )}

            {provider === 'gcp' && (
              <div className="space-y-2">
                <Label htmlFor="serviceAccountKey">Service account key (JSON)</Label>
                <Textarea
                  id="serviceAccountKey"
                  className="min-h-[160px] font-mono text-xs"
                  placeholder='{ "type": "service_account", ... }'
                  value={serviceAccountKey}
                  onChange={(e) => setServiceAccountKey(e.target.value)}
                />
              </div>
            )}

            {provider === 'kubernetes' && (
              <div className="space-y-2">
                <Label htmlFor="kubeconfig">Kubeconfig (YAML)</Label>
                <Textarea
                  id="kubeconfig"
                  className="min-h-[160px] font-mono text-xs"
                  placeholder={'apiVersion: v1\nkind: Config\nclusters: ...'}
                  value={kubeconfig}
                  onChange={(e) => setKubeconfig(e.target.value)}
                />
              </div>
            )}

            <div className="flex items-start gap-2 rounded-md bg-muted p-3 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <span>Credentials are write-only — never shown again after saving. Rotate them in your cloud provider at any time and reconnect.</span>
            </div>
          </CardContent>
        </Card>

        <div className="mx-auto flex max-w-2xl justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => router.push(`/${orgId}/security/cloud-posture`)}>
            Cancel
          </Button>
          <Button type="submit" disabled={!canSubmit}>
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Connect account'}
          </Button>
        </div>
      </form>
    </PageLayout>
  );
}

function Field({
  id, label, value, onChange, secret,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  secret?: boolean;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={secret ? 'password' : 'text'}
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
