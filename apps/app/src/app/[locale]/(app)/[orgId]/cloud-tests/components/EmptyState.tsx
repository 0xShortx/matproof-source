'use client';

import { ConnectIntegrationDialog } from '@/components/integrations/ConnectIntegrationDialog';
import { getLogoDev } from '@/lib/logo-dev';
import { Button } from '@matproof/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@matproof/ui/card';
import { Input } from '@matproof/ui/input';
import { Label } from '@matproof/ui/label';
import MultipleSelector from '@matproof/ui/multiple-selector';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@matproof/ui/select';
import { ArrowLeft, CheckCircle2, Cloud, ExternalLink, Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { connectCloudAction } from '../actions/connect-cloud';
import { validateAwsCredentialsAction } from '../actions/validate-aws-credentials';

type CloudProvider = 'aws' | 'gcp' | 'azure' | null;
type Step = 'choose' | 'connect' | 'validate-aws' | 'success';

function useCloudProviders() {
  const t = useTranslations('cloudTests');
  return [
    {
      id: 'aws' as const,
      name: 'Amazon Web Services',
      shortName: 'AWS',
      description: t('awsDescription'),
      color: 'from-orange-500 to-yellow-600',
      logoUrl: getLogoDev('aws.amazon.com'),
      guideUrl: 'https://matproof.com/docs/cloud-tests/aws',
    },
    {
      id: 'gcp' as const,
      name: 'Google Cloud Platform',
      shortName: 'GCP',
      description: t('gcpDescription'),
      color: 'from-blue-500 to-cyan-600',
      logoUrl: getLogoDev('cloud.google.com'),
      guideUrl: 'https://matproof.com/docs/cloud-tests/gcp',
    },
    {
      id: 'azure' as const,
      name: 'Microsoft Azure',
      shortName: 'Azure',
      description: t('azureDescription'),
      color: 'from-blue-600 to-indigo-700',
      logoUrl: getLogoDev('azure.microsoft.com'),
      guideUrl: 'https://matproof.com/docs/cloud-tests/azure',
    },
  ];
}

interface ProviderFieldBase {
  id: string;
  label: string;
  helpText: string;
  placeholder?: string;
}

interface ProviderFieldWithOptions extends ProviderFieldBase {
  type?: 'password' | 'textarea' | 'select' | 'multi-select';
  options?: { value: string; label: string }[];
}

function useProviderFields(): Record<'aws' | 'gcp' | 'azure', ProviderFieldWithOptions[]> {
  const t = useTranslations('cloudTests');
  return {
    aws: [
      {
        id: 'connectionName',
        label: t('fieldConnectionName'),
        placeholder: t('fieldConnectionNamePlaceholder'),
        helpText: t('fieldConnectionNameHelp'),
      },
      {
        id: 'access_key_id',
        label: t('fieldAccessKeyId'),
        placeholder: 'AKIAIOSFODNN7EXAMPLE',
        helpText: t('fieldAccessKeyIdHelp'),
      },
      {
        id: 'secret_access_key',
        label: t('fieldSecretAccessKey'),
        placeholder: t('fieldSecretAccessKeyPlaceholder'),
        helpText: t('fieldSecretAccessKeyHelp'),
        type: 'password',
      },
    ],
    gcp: [
      {
        id: 'organization_id',
        label: t('fieldOrganizationId'),
        placeholder: '123456789012',
        helpText: t('fieldOrganizationIdHelp'),
      },
      {
        id: 'service_account_key',
        label: t('fieldServiceAccountKey'),
        placeholder: t('fieldServiceAccountKeyPlaceholder'),
        helpText: t('fieldServiceAccountKeyHelp'),
        type: 'textarea',
      },
    ],
    azure: [
      {
        id: 'AZURE_SUBSCRIPTION_ID',
        label: t('fieldSubscriptionId'),
        placeholder: '00000000-0000-0000-0000-000000000000',
        helpText: t('fieldSubscriptionIdHelp'),
      },
      {
        id: 'AZURE_TENANT_ID',
        label: t('fieldTenantId'),
        placeholder: '00000000-0000-0000-0000-000000000000',
        helpText: t('fieldTenantIdHelp'),
      },
      {
        id: 'AZURE_CLIENT_ID',
        label: t('fieldClientId'),
        placeholder: '00000000-0000-0000-0000-000000000000',
        helpText: t('fieldClientIdHelp'),
      },
      {
        id: 'AZURE_CLIENT_SECRET',
        label: t('fieldClientSecret'),
        placeholder: t('fieldClientSecretPlaceholder'),
        helpText: t('fieldClientSecretHelp'),
        type: 'password',
      },
    ],
  };
}

type TriggerInfo = {
  taskId?: string;
  publicAccessToken?: string;
};

interface EmptyStateProps {
  onBack?: () => void;
  connectedProviders?: string[];
  onConnected?: (trigger?: TriggerInfo) => void;
  initialProvider?: CloudProvider;
}

export function EmptyState({
  onBack,
  connectedProviders = [],
  onConnected,
  initialProvider = null,
}: EmptyStateProps) {
  const t = useTranslations('cloudTests');
  const tc = useTranslations('common');
  const CLOUD_PROVIDERS = useCloudProviders();
  const PROVIDER_FIELDS = useProviderFields();
  const initialIsAws = initialProvider === 'aws';
  const [step, setStep] = useState<Step>(initialProvider && !initialIsAws ? 'connect' : 'choose');
  const [selectedProvider, setSelectedProvider] = useState<CloudProvider>(
    initialProvider && !initialIsAws ? initialProvider : null,
  );
  const [showConnectDialog, setShowConnectDialog] = useState(initialIsAws);
  const [credentials, setCredentials] = useState<Record<string, string | string[]>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isConnecting, setIsConnecting] = useState(false);
  const [awsRegions, setAwsRegions] = useState<{ value: string; label: string }[]>([]);
  const [awsAccountId, setAwsAccountId] = useState<string>('');

  useEffect(() => {
    if (initialProvider === 'aws') {
      setShowConnectDialog(true);
    }
  }, [initialProvider]);

  const handleProviderSelect = (providerId: CloudProvider) => {
    if (providerId === 'aws') {
      setShowConnectDialog(true);
      return;
    }
    setSelectedProvider(providerId);
    setStep('connect');
    setCredentials({});
    setErrors({});
  };

  const handleBack = () => {
    if (step === 'connect' || step === 'validate-aws') {
      setStep('choose');
      setSelectedProvider(null);
      setCredentials({});
      setErrors({});
    } else if (step === 'choose' && onBack) {
      onBack();
    }
  };

  const handleFieldChange = (fieldId: string, value: string | string[]) => {
    setCredentials((prev) => ({ ...prev, [fieldId]: value }));
    if (errors[fieldId]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[fieldId];
        return newErrors;
      });
    }
  };

  const validateFields = (): boolean => {
    if (!selectedProvider) return false;
    const fields = PROVIDER_FIELDS[selectedProvider];
    const newErrors: Record<string, string> = {};

    fields.forEach((field) => {
      const value = credentials[field.id];
      const isMissing =
        field.type === 'multi-select'
          ? !Array.isArray(value) || value.length === 0
          : !String(value ?? '').trim();
      if (isMissing) {
        newErrors[field.id] = t('fieldRequired');
      }
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleValidateAws = async () => {
    if (
      typeof credentials.access_key_id !== 'string' ||
      typeof credentials.secret_access_key !== 'string' ||
      !credentials.access_key_id ||
      !credentials.secret_access_key
    ) {
      setErrors({
        access_key_id: !credentials.access_key_id ? t('fieldRequired') : '',
        secret_access_key: !credentials.secret_access_key ? t('fieldRequired') : '',
      });
      toast.error(t('pleaseEnterAwsCredentials'));
      return;
    }

    try {
      setIsConnecting(true);
      const result = await validateAwsCredentialsAction({
        accessKeyId: credentials.access_key_id,
        secretAccessKey: credentials.secret_access_key,
      });

      const data = result?.data;
      if (data?.success && data.regions) {
        setAwsRegions(data.regions);
        setAwsAccountId(data.accountId || '');
        setCredentials((prev) => ({
          ...prev,
          accountId: data.accountId || '',
        }));
        setStep('validate-aws');
        toast.success(t('credentialsValidated'));
      } else {
        toast.error(result?.data?.error || t('failedToValidateCredentials'));
      }
    } catch (error) {
      console.error('Validation error:', error);
      toast.error(t('unexpectedError'));
    } finally {
      setIsConnecting(false);
    }
  };

  const handleConnect = async () => {
    if (!validateFields() || !selectedProvider) {
      toast.error(t('fillAllRequiredFields'));
      return;
    }
    if (
      selectedProvider === 'aws' &&
      (!Array.isArray(credentials.regions) || credentials.regions.length === 0)
    ) {
      toast.error(t('selectAtLeastOneRegion'));
      return;
    }

    try {
      setIsConnecting(true);
      const result = await connectCloudAction({
        cloudProvider: selectedProvider,
        credentials,
      });

      if (result?.data?.success) {
        setStep('success');
        if (result.data?.trigger) {
          onConnected?.(result.data.trigger);
        }
        if (result.data?.runErrors && result.data.runErrors.length > 0) {
          toast.error(result.data.runErrors[0] || t('initialScanIssue'));
        }
        if (onBack) {
          setTimeout(() => {
            onBack();
          }, 2000);
        }
      } else {
        toast.error(result?.data?.error || t('failedToConnectProvider'));
      }
    } catch (error) {
      console.error('Connection error:', error);
      toast.error(t('unexpectedError'));
    } finally {
      setIsConnecting(false);
    }
  };

  const provider = selectedProvider ? CLOUD_PROVIDERS.find((p) => p.id === selectedProvider) : null;

  // AWS Step 2.5: Region Selection (after credential validation)
  if (step === 'validate-aws' && provider && selectedProvider === 'aws') {
    return (
      <div className="mx-auto max-w-7xl flex min-h-[600px] w-full flex-col gap-6 py-4 md:py-6 lg:py-8">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={() => setStep('connect')}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            {tc('back')}
          </Button>
        </div>

        <div className="mx-auto w-full max-w-xl">
          <Card className="rounded-xl border-2 shadow-lg">
            <CardHeader className="space-y-4 pb-6">
              <div className="flex items-center gap-3">
                <div
                  className={`bg-gradient-to-br ${provider.color} flex items-center justify-center rounded-xl p-2.5 shadow-sm`}
                >
                  <img
                    src={provider.logoUrl}
                    alt={`${provider.shortName} logo`}
                    className="h-8 w-8 object-contain"
                  />
                </div>
                <div>
                  <CardTitle className="text-xl font-semibold">{t('selectAwsRegion')}</CardTitle>
                  <CardDescription className="mt-0.5 text-sm">
                    {t('credentialsVerified')} {awsAccountId && `• ${t('account')}: ${awsAccountId}`}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="region" className="text-sm font-medium">
                  {t('regions')}
                </Label>
                <MultipleSelector
                  value={
                    Array.isArray(credentials.regions)
                      ? credentials.regions.map((region) => ({
                          value: region,
                          label: awsRegions.find((opt) => opt.value === region)?.label || region,
                        }))
                      : []
                  }
                  onChange={(selected) =>
                    handleFieldChange(
                      'regions',
                      selected.map((item) => item.value),
                    )
                  }
                  defaultOptions={awsRegions.map((region) => ({
                    value: region.value,
                    label: region.label,
                  }))}
                  options={awsRegions.map((region) => ({
                    value: region.value,
                    label: region.label,
                  }))}
                  placeholder={t('selectRegions')}
                  emptyIndicator={
                    <p className="text-center text-sm text-muted-foreground">
                      {t('noRegionsAvailable')}
                    </p>
                  }
                />
                <p className="text-muted-foreground text-xs leading-relaxed">
                  {t('chooseRegionsHelp')}
                </p>
              </div>

              <Button
                onClick={handleConnect}
                disabled={
                  isConnecting ||
                  !Array.isArray(credentials.regions) ||
                  credentials.regions.length === 0
                }
                className="mt-6 h-11 w-full rounded-lg text-base font-medium"
                size="lg"
              >
                {isConnecting ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    {t('connecting')}
                  </>
                ) : (
                  <>{t('completeSetup')}</>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Step 1: Choose Provider
  if (step === 'choose') {
    return (
      <div className="container mx-auto flex min-h-[600px] w-full flex-col items-center justify-center gap-8 p-4 md:p-6 lg:p-8">
        {showConnectDialog && (
          <ConnectIntegrationDialog
            open={showConnectDialog}
            onOpenChange={(open) => setShowConnectDialog(open)}
            integrationId="aws"
            integrationName="Amazon Web Services"
            integrationLogoUrl={getLogoDev('aws.amazon.com')}
            onConnected={() => {
              setShowConnectDialog(false);
              onConnected?.();
            }}
          />
        )}
        {onBack && (
          <div className="w-full max-w-4xl">
            <Button variant="ghost" size="sm" onClick={onBack}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              {t('backToResults')}
            </Button>
          </div>
        )}
        <div className="mx-auto flex max-w-2xl flex-col items-center gap-6 text-center">
          <div className="relative">
            <div className="absolute inset-0 rounded-full" />
            <div className="relative rounded-2xl p-4">
              <Cloud className="text-primary h-16 w-16" />
            </div>
          </div>
          <div className="space-y-4">
            <h1 className="text-4xl font-bold tracking-tight">
              {onBack ? t('addAnotherCloud') : t('continuousCloudScanning')}
            </h1>
            <div className="space-y-3">
              <p className="text-muted-foreground mx-auto max-w-lg text-lg leading-relaxed">
                {t('cloudScanningDescription')}
              </p>
              <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-4 py-2">
                <div className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
                <span className="text-primary text-xs font-medium">{t('alwaysOnMonitoring')}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="grid w-full max-w-4xl gap-4 md:grid-cols-3">
          {CLOUD_PROVIDERS.filter(
            (cp) => cp.id === 'aws' || !connectedProviders.includes(cp.id),
          ).map((cloudProvider) => (
            <Card
              key={cloudProvider.id}
              className="group relative cursor-pointer overflow-hidden rounded-xl border-2 transition-all hover:scale-[1.02] hover:border-primary hover:shadow-xl"
              onClick={() => handleProviderSelect(cloudProvider.id)}
            >
              <div
                className={`absolute inset-0 bg-gradient-to-br ${cloudProvider.color} opacity-0 transition-opacity group-hover:opacity-5`}
              />
              <CardHeader className="relative space-y-4 pb-4">
                <div
                  className={`bg-gradient-to-br ${cloudProvider.color} w-fit rounded-lg p-2.5 shadow-sm`}
                >
                  <img
                    src={cloudProvider.logoUrl}
                    alt={`${cloudProvider.shortName} logo`}
                    className="h-10 w-10 object-contain"
                  />
                </div>
                <CardTitle className="text-lg font-semibold">{cloudProvider.shortName}</CardTitle>
              </CardHeader>
              <CardContent className="relative pb-6">
                <CardDescription className="text-sm leading-relaxed">
                  {cloudProvider.description}
                </CardDescription>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  // Step 2: Connect (Form)
  if (step === 'connect' && provider) {
    const fields = PROVIDER_FIELDS[provider.id];

    return (
      <div className="mx-auto flex min-h-[600px] w-full max-w-7xl flex-col gap-6 py-4 md:py-6 lg:py-8">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={handleBack}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            {tc('back')}
          </Button>
        </div>

        <div className="mx-auto w-full max-w-xl">
          <Card className="rounded-xl border-2 shadow-lg">
            <CardHeader className="space-y-6 pb-6">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div
                    className={`bg-gradient-to-br ${provider.color} flex items-center justify-center rounded-xl p-2.5 shadow-sm`}
                  >
                    <img
                      src={provider.logoUrl}
                      alt={`${provider.shortName} logo`}
                      className="h-8 w-8 object-contain"
                    />
                  </div>
                  <div>
                    <CardTitle className="text-xl font-semibold">
                      {t('connectProvider', { name: provider.shortName })}
                    </CardTitle>
                    <CardDescription className="mt-0.5 text-sm">
                      {t('enterCredentialsToScan')}
                    </CardDescription>
                  </div>
                </div>
              </div>
              <a
                href={provider.guideUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:text-primary/80 flex w-fit items-center gap-1.5 text-sm font-medium transition-colors"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {t('setupGuide')}
              </a>
            </CardHeader>

            <CardContent className="space-y-5">
              {fields.map((field) => {
                const stringValue: string =
                  typeof credentials[field.id] === 'string'
                    ? (credentials[field.id] as string)
                    : '';
                const options = field.type === 'select' ? (field.options ?? []) : [];

                return (
                  <div key={field.id} className="space-y-2">
                    <Label htmlFor={field.id} className="text-sm font-medium">
                      {field.label}
                    </Label>
                    {field.type === 'select' && options.length > 0 ? (
                      <Select
                        value={stringValue}
                        onValueChange={(value) => handleFieldChange(field.id, value)}
                        disabled={isConnecting}
                      >
                        <SelectTrigger
                          className={`h-11 rounded-lg transition-colors ${errors[field.id] ? 'border-destructive focus-visible:ring-destructive' : 'focus-visible:ring-primary'}`}
                        >
                          <SelectValue placeholder={t('selectARegion')} />
                        </SelectTrigger>
                        <SelectContent>
                          {options.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : field.type === 'textarea' ? (
                      <textarea
                        id={field.id}
                        placeholder={field.placeholder}
                        value={stringValue}
                        onChange={(e) => handleFieldChange(field.id, e.target.value)}
                        disabled={isConnecting}
                        className={`bg-background border-input ring-offset-background placeholder:text-muted-foreground focus-visible:ring-primary flex min-h-[100px] w-full rounded-lg border px-3 py-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-0 disabled:cursor-not-allowed disabled:opacity-50 ${
                          errors[field.id]
                            ? 'border-destructive focus-visible:ring-destructive'
                            : ''
                        }`}
                      />
                    ) : (
                      <Input
                        id={field.id}
                        type={field.type || 'text'}
                        placeholder={field.placeholder}
                        value={stringValue}
                        onChange={(e) => handleFieldChange(field.id, e.target.value)}
                        disabled={isConnecting}
                        className={`h-11 rounded-lg transition-colors ${errors[field.id] ? 'border-destructive focus-visible:ring-destructive' : 'focus-visible:ring-primary'}`}
                      />
                    )}
                    {errors[field.id] && (
                      <p className="text-destructive flex items-center gap-1 text-xs font-medium">
                        {errors[field.id]}
                      </p>
                    )}
                    {!errors[field.id] && field.helpText && (
                      <p className="text-muted-foreground text-xs leading-relaxed">
                        {field.helpText}
                      </p>
                    )}
                  </div>
                );
              })}

              <Button
                onClick={selectedProvider === 'aws' ? handleValidateAws : handleConnect}
                disabled={isConnecting}
                className="mt-6 h-11 w-full rounded-lg text-base font-medium"
                size="lg"
              >
                {isConnecting ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    {selectedProvider === 'aws' ? t('validatingCredentials') : t('connecting')}
                  </>
                ) : (
                  <>{selectedProvider === 'aws' ? t('continue') : t('connectProvider', { name: provider.shortName })}</>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Step 3: Success
  if (step === 'success' && provider) {
    return (
      <div className="container mx-auto flex min-h-[600px] w-full flex-col items-center justify-center gap-8 p-4 md:p-6 lg:p-8">
        <div className="flex flex-col items-center gap-6 text-center">
          <div className="rounded-full bg-primary/10 p-6">
            <CheckCircle2 className="text-primary h-16 w-16" />
          </div>
          <div className="space-y-2">
            <h1 className="text-3xl font-bold tracking-tight">{t('successfullyConnected')}</h1>
            <p className="text-muted-foreground max-w-lg text-lg">
              {t('providerConnectedScanning', { name: provider.name })}
            </p>
          </div>
          <div className="bg-muted/50 mt-4 rounded-lg border p-6">
            <div className="flex items-center gap-3">
              <Loader2 className="text-primary h-5 w-5 animate-spin" />
              <p className="text-muted-foreground text-sm">
                {t('scanUsuallyTakes')}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
