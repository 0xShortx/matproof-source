import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@matproof/ui/card';
import { Icons } from '@matproof/ui/icons';
import type { Metadata } from 'next';
import { DemoForm } from './demo-form';

export const metadata: Metadata = {
  title: 'Live demo | Matproof',
  description: 'Explore a realistic sample company in Matproof. No call, no credit card.',
};

export default async function DemoPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;

  return (
    <div className="flex min-h-dvh flex-col text-foreground">
      <main className="flex flex-1 items-center justify-center p-6">
        <Card className="w-full max-w-lg">
          <CardHeader className="space-y-3 pt-10 text-center">
            <Icons.Logo className="mx-auto h-5 w-5" />
            <CardTitle className="text-2xl tracking-tight text-card-foreground">
              Try the live demo
            </CardTitle>
            <CardDescription className="px-4 text-base text-muted-foreground">
              Get your own copy of a sample company with ISO 27001 and NIS2 in progress:
              policies, risks, vendors and live integration checks. No call, no credit card.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 px-8 pb-6">
            <DemoForm locale={locale} />
          </CardContent>
          <CardFooter className="pb-10">
            <p className="w-full px-6 text-center text-xs text-muted-foreground">
              Your demo workspace is private to you and is deleted after 7 days. We may email you
              once about Matproof. See our{' '}
              <a
                href="https://matproof.com/privacy"
                className="underline hover:text-primary"
                target="_blank"
                rel="noopener noreferrer"
              >
                privacy policy
              </a>
              .
            </p>
          </CardFooter>
        </Card>
      </main>
    </div>
  );
}
