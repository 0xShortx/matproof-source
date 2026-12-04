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
import { submitAccessRequest } from '../../../lib/trust-api';
import { Send, CheckCircle2 } from 'lucide-react';

interface RequestAccessFormProps {
  slug: string;
  organizationName: string;
}

export function RequestAccessForm({
  slug,
  organizationName,
}: RequestAccessFormProps) {
  const t = useTranslations('trust');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    const formData = new FormData(e.currentTarget);

    try {
      await submitAccessRequest(slug, {
        name: formData.get('name') as string,
        email: formData.get('email') as string,
        company: (formData.get('company') as string) || undefined,
        jobTitle: (formData.get('jobTitle') as string) || undefined,
        purpose: (formData.get('purpose') as string) || undefined,
      });
      setSubmitted(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t('requestAccess.failedSubmit'),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
          <CheckCircle2 className="h-12 w-12 text-emerald-500" />
          <div>
            <h3 className="text-lg font-semibold">{t('requestAccess.successTitle')}</h3>
            <p className="text-muted-foreground mt-1 text-sm">
              {t('requestAccess.successMessage')}
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('requestAccess.title')}</CardTitle>
        <CardDescription>
          {t('requestAccess.description', { organization: organizationName })}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="name" className="text-sm font-medium">
                {t('requestAccess.fullName')} <span className="text-red-500">*</span>
              </label>
              <Input
                id="name"
                name="name"
                required
                placeholder="John Smith"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="email" className="text-sm font-medium">
                {t('requestAccess.workEmail')} <span className="text-red-500">*</span>
              </label>
              <Input
                id="email"
                name="email"
                type="email"
                required
                placeholder="john@company.com"
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="company" className="text-sm font-medium">
                {t('requestAccess.company')}
              </label>
              <Input
                id="company"
                name="company"
                placeholder="Acme Inc."
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="jobTitle" className="text-sm font-medium">
                {t('requestAccess.jobTitle')}
              </label>
              <Input
                id="jobTitle"
                name="jobTitle"
                placeholder="Security Engineer"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="purpose" className="text-sm font-medium">
              {t('requestAccess.purposeOfAccess')}
            </label>
            <textarea
              id="purpose"
              name="purpose"
              rows={3}
              className="border-input bg-background ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring flex w-full rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
              placeholder={t('requestAccess.purposePlaceholder')}
            />
          </div>

          {error && (
            <p className="text-sm text-red-600 bg-red-50 rounded-md px-3 py-2">
              {error}
            </p>
          )}

          <Button type="submit" disabled={isSubmitting} className="w-full">
            {isSubmitting ? (
              t('requestAccess.submitting')
            ) : (
              <>
                <Send className="mr-2 h-4 w-4" />
                {t('requestAccess.submitButton')}
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
