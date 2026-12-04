'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@matproof/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@matproof/ui/card';
import { Input } from '@matproof/ui/input';
import { TrustShell } from '../../components/TrustShell';
import { signNda, previewNda } from '../../lib/trust-api';
import type { NdaInfo } from '../../types/trust';
import {
  CheckCircle2,
  FileText,
  AlertTriangle,
  ExternalLink,
  Download,
} from 'lucide-react';

interface NdaSigningFormProps {
  token: string;
  nda: NdaInfo;
}

export function NdaSigningForm({ token, nda }: NdaSigningFormProps) {
  const t = useTranslations('trust');
  const [isSigning, setIsSigning] = useState(false);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [signResult, setSignResult] = useState<{
    portalUrl: string;
    pdfDownloadUrl: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Handle already-signed, expired, or void NDAs
  if (nda.status === 'signed') {
    return (
      <TrustShell organizationName={nda.organizationName}>
        <Card className="max-w-lg mx-auto">
          <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
            <CheckCircle2 className="h-12 w-12 text-emerald-500" />
            <div>
              <h3 className="text-lg font-semibold">{t('nda.alreadySigned')}</h3>
              <p className="text-muted-foreground mt-1 text-sm">
                {nda.message || t('nda.alreadySigned')}
              </p>
            </div>
            {nda.portalUrl && (
              <Button asChild>
                <a href={nda.portalUrl}>
                  <ExternalLink className="mr-2 h-4 w-4" />
                  {t('nda.goToPortal')}
                </a>
              </Button>
            )}
          </CardContent>
        </Card>
      </TrustShell>
    );
  }

  if (nda.status === 'expired') {
    return (
      <TrustShell organizationName={nda.organizationName}>
        <Card className="max-w-lg mx-auto">
          <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
            <AlertTriangle className="h-12 w-12 text-yellow-500" />
            <div>
              <h3 className="text-lg font-semibold">{t('nda.linkExpired')}</h3>
              <p className="text-muted-foreground mt-1 text-sm">
                {t('nda.linkExpiredMessage')}
              </p>
            </div>
          </CardContent>
        </Card>
      </TrustShell>
    );
  }

  if (nda.status === 'void') {
    return (
      <TrustShell organizationName={nda.organizationName}>
        <Card className="max-w-lg mx-auto">
          <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
            <AlertTriangle className="h-12 w-12 text-red-500" />
            <div>
              <h3 className="text-lg font-semibold">{t('nda.ndaRevoked')}</h3>
              <p className="text-muted-foreground mt-1 text-sm">
                {t('nda.ndaRevokedMessage')}
              </p>
            </div>
          </CardContent>
        </Card>
      </TrustShell>
    );
  }

  // Show success screen after signing
  if (signResult) {
    return (
      <TrustShell organizationName={nda.organizationName}>
        <Card className="max-w-lg mx-auto">
          <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
            <CheckCircle2 className="h-12 w-12 text-emerald-500" />
            <div>
              <h3 className="text-lg font-semibold">{t('nda.signedSuccess')}</h3>
              <p className="text-muted-foreground mt-1 text-sm">
                {t('nda.signedDescription')}
              </p>
            </div>
            <div className="flex flex-col gap-2 w-full max-w-xs">
              <Button asChild>
                <a href={signResult.portalUrl}>
                  <ExternalLink className="mr-2 h-4 w-4" />
                  {t('nda.goToPortal')}
                </a>
              </Button>
              {signResult.pdfDownloadUrl && (
                <Button variant="outline" asChild>
                  <a
                    href={signResult.pdfDownloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Download className="mr-2 h-4 w-4" />
                    {t('accessPortal.downloadSignedNda')}
                  </a>
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </TrustShell>
    );
  }

  async function handlePreview() {
    setIsPreviewing(true);
    try {
      const result = await previewNda(token);
      window.open(result.pdfDownloadUrl, '_blank');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t('nda.failedPreview'),
      );
    } finally {
      setIsPreviewing(false);
    }
  }

  async function handleSign(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSigning(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    const accept = formData.get('accept') === 'on';

    if (!accept) {
      setError(t('nda.mustAccept'));
      setIsSigning(false);
      return;
    }

    try {
      const result = await signNda(token, {
        name: formData.get('name') as string,
        email: formData.get('email') as string,
        accept: true,
      });
      setSignResult({
        portalUrl: result.portalUrl,
        pdfDownloadUrl: result.pdfDownloadUrl,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : t('nda.failedSign'));
    } finally {
      setIsSigning(false);
    }
  }

  return (
    <TrustShell organizationName={nda.organizationName}>
      <Card className="max-w-lg mx-auto">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            {t('nda.title')}
          </CardTitle>
          <CardDescription>
            {t('nda.description', { organization: nda.organizationName })}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4 mb-6">
            <div className="rounded-lg bg-muted/50 p-4 text-sm space-y-1">
              <p>
                <span className="font-medium">{t('nda.requester')}</span>{' '}
                {nda.requesterName}
              </p>
              <p>
                <span className="font-medium">{t('nda.email')}</span>{' '}
                {nda.requesterEmail}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handlePreview}
              disabled={isPreviewing}
            >
              {isPreviewing ? (
                t('nda.generatingPreview')
              ) : (
                <>
                  <FileText className="mr-2 h-4 w-4" />
                  {t('nda.previewNda')}
                </>
              )}
            </Button>
          </div>

          <form onSubmit={handleSign} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="nda-name" className="text-sm font-medium">
                {t('nda.fullLegalName')} <span className="text-red-500">*</span>
              </label>
              <Input
                id="nda-name"
                name="name"
                required
                defaultValue={nda.requesterName}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="nda-email" className="text-sm font-medium">
                {t('nda.emailAddress')} <span className="text-red-500">*</span>
              </label>
              <Input
                id="nda-email"
                name="email"
                type="email"
                required
                defaultValue={nda.requesterEmail}
              />
            </div>

            <label className="flex items-start gap-2 cursor-pointer">
              <input
                type="checkbox"
                name="accept"
                className="mt-1 h-4 w-4 rounded border-gray-300"
                required
              />
              <span className="text-sm text-muted-foreground">
                {t('nda.agreeTerms', { organization: nda.organizationName })}
              </span>
            </label>

            {error && (
              <p className="text-sm text-red-600 bg-red-50 rounded-md px-3 py-2">
                {error}
              </p>
            )}

            <Button type="submit" disabled={isSigning} className="w-full">
              {isSigning ? t('nda.signing') : t('nda.signButton')}
            </Button>
          </form>
        </CardContent>
      </Card>
    </TrustShell>
  );
}
