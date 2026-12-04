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
import { reclaimAccess } from '../../../lib/trust-api';
import { KeyRound, Mail } from 'lucide-react';

interface ReclaimAccessFormProps {
  slug: string;
}

export function ReclaimAccessForm({ slug }: ReclaimAccessFormProps) {
  const t = useTranslations('trust');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    setMessage(null);

    const formData = new FormData(e.currentTarget);
    const email = formData.get('email') as string;

    try {
      const result = await reclaimAccess(slug, email);
      setMessage(result.message);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('reclaimAccess.noAccess'),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <KeyRound className="h-4 w-4" />
          {t('reclaimAccess.title')}
        </CardTitle>
        <CardDescription>
          {t('reclaimAccess.description')}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1.5">
            <label htmlFor="reclaim-email" className="text-sm font-medium">
              {t('reclaimAccess.emailAddress')}
            </label>
            <Input
              id="reclaim-email"
              name="email"
              type="email"
              required
              placeholder="your@email.com"
            />
          </div>

          {message && (
            <div className="flex items-center gap-2 text-sm text-emerald-700 bg-emerald-50 rounded-md px-3 py-2">
              <Mail className="h-4 w-4 shrink-0" />
              {message}
            </div>
          )}

          {error && (
            <p className="text-sm text-red-600 bg-red-50 rounded-md px-3 py-2">
              {error}
            </p>
          )}

          <Button
            type="submit"
            variant="outline"
            disabled={isSubmitting}
            className="w-full"
          >
            {isSubmitting ? t('reclaimAccess.sending') : t('reclaimAccess.submitButton')}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
