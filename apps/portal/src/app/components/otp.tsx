'use client';

import { authClient } from '@/app/lib/auth-client';
import { Button } from '@matproof/ui/button';
import { cn } from '@matproof/ui/cn';
import { Form, FormControl, FormField, FormItem } from '@matproof/ui/form';
import { Input } from '@matproof/ui/input';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, Loader2 } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { OtpForm } from './otp-form';
import { login } from '../actions/login';

const formSchema = z.object({
  email: z.string().email(),
});

type Props = {
  className?: string;
  redirectTo?: string;
};

export function OtpSignIn({ className, redirectTo }: Props) {
  const t = useTranslations('auth');
  const router = useRouter();
  const [isLoading, setLoading] = useState(false);
  const [isSent, setSent] = useState(false);
  const [_email, setEmail] = useState<string>();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: '',
    },
  });

  async function onSubmit({ email }: z.infer<typeof formSchema>) {
    setLoading(true);
    setEmail(email);

    // DEV MODE: Skip OTP entirely and auto-login immediately
    if (process.env.NEXT_PUBLIC_SKIP_AUTH === 'true') {
      console.log('DEV MODE: Auto-login for', email);
      try {
        const result = await login({ email, otp: '000000' });
        console.log('Login result:', result);
        // Redirect to dashboard (home page in app route)
        router.push('/(app)');
        return;
      } catch (loginError) {
        console.error('Dev mode auto-login failed:', loginError);
        toast.error(t('devLoginFailed'));
      } finally {
        setLoading(false);
      }
      return;
    }

    // PRODUCTION: Normal OTP flow
    const { data, error } = await authClient.emailOtp.sendVerificationOtp({
      email: email,
      type: 'sign-in',
    });

    if (error) {
      setLoading(false);
      toast.error(error.message);
      setSent(false);
    } else {
      setSent(true);
    }

    setLoading(false);
  }

  if (isSent) {
    return (
      <div className={cn('flex flex-col space-y-4', className)}>
        <OtpForm email={_email ?? ''} redirectTo={redirectTo} />
      </div>
    );
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        <div className={cn('flex flex-col space-y-4', className)}>
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormControl>
                  <Input
                    placeholder={t('emailPlaceholder')}
                    {...field}
                    autoFocus
                    className="h-[40px]"
                    autoCapitalize="false"
                    autoCorrect="false"
                    spellCheck="false"
                  />
                </FormControl>
              </FormItem>
            )}
          />

          <Button
            type="submit"
            className="flex h-[40px] w-full space-x-2 px-6 py-4 font-medium active:scale-[0.98]"
            disabled={isLoading}
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <span>{t('continue')}</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
        </div>
      </form>
    </Form>
  );
}
