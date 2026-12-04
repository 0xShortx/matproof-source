'use client';

import { Button } from '@matproof/ui';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@matproof/ui/card';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { useLocale } from 'next-intl';
import { useRouter } from 'next/navigation';

interface ComplianceUpsellCardProps {
  orgId: string;
  findingCount: number;
}

/**
 * Shown after a completed pentest report when the org hasn't done compliance
 * onboarding yet. The natural moment for a compliance pitch: they just got a
 * report listing security gaps, which is exactly what frameworks address.
 */
export function ComplianceUpsellCard({ orgId, findingCount }: ComplianceUpsellCardProps) {
  const router = useRouter();
  const locale = useLocale();

  return (
    <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
      <CardHeader>
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-primary/10 p-2 mt-0.5">
            <ShieldCheck className="h-5 w-5 text-primary" />
          </div>
          <div className="space-y-1.5">
            <CardTitle className="text-lg">
              {findingCount > 0
                ? `Want a compliance program that catches these${findingCount === 1 ? '' : ' all'} upfront?`
                : 'Stay ahead of the next finding with a compliance program'}
            </CardTitle>
            <CardDescription>
              DORA, NIS2, and ISO 27001 require the controls that prevent the issues this pentest
              surfaced. Run your full compliance program in the same workspace — same data, same
              team, same login.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-3 pt-0">
        <Button onClick={() => router.push(`/${locale}/onboarding/${orgId}`)}>
          Set up compliance
          <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
        <span className="text-xs text-muted-foreground">
          14-day free trial · no card required to explore
        </span>
      </CardContent>
    </Card>
  );
}
