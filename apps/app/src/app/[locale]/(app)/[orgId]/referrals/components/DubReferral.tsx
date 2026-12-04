'use client';

import { DubEmbed } from '@dub/embed-react';
import { Button } from '@matproof/ui/button';
import { Card, CardContent } from '@matproof/ui/card';
import { ArrowUpRight, LogIn } from 'lucide-react';
import { useTheme } from 'next-themes';

export const DubReferral = ({ publicToken }: { publicToken: string | null }) => {
  const theme = useTheme();

  if (!publicToken) {
    return (
      <div className="mx-auto w-full max-w-2xl py-8">
        <Card>
          <CardContent className="space-y-6 p-8">
            <div className="space-y-2">
              <p className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
                Matproof Referral Program
              </p>
              <h2 className="text-2xl font-semibold tracking-tight">
                Refer Matproof — earn 20% recurring.
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Earn 20% commission on every paying customer you refer — for six months,
                paid out automatically. Built for auditors, consultants, and agencies serving
                NIS2, DORA, and ISO 27001 clients.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <a
                href="https://matproof.com/referrals"
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1"
              >
                <Button className="w-full gap-2">
                  Learn more & apply
                  <ArrowUpRight className="h-4 w-4" />
                </Button>
              </a>
              <a
                href="https://partners.dub.co/apple34/login"
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1"
              >
                <Button variant="outline" className="w-full gap-2">
                  <LogIn className="h-4 w-4" />
                  Already a partner? Sign in
                </Button>
              </a>
            </div>

            <p className="text-xs text-muted-foreground">
              Application takes about two minutes. No contracts, no minimum quotas.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <DubEmbed
      data="referrals"
      token={publicToken}
      options={{
        theme: (theme.theme ?? 'system') as 'light' | 'dark' | 'system',
        containerStyles: {
          colorScheme: 'auto',
        },
      }}
    />
  );
};
