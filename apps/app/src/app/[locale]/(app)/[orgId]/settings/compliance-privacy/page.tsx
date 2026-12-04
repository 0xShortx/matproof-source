import { Link } from '@/i18n/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@matproof/ui/card';
import { Button } from '@matproof/ui';
import { Download, ExternalLink } from 'lucide-react';

interface PageProps {
  params: Promise<{ locale: string; orgId: string }>;
}

/**
 * In-app Compliance & Privacy index — links to the public legal pages on
 * matproof.com so customers don't have to leave the app to find them, plus
 * the data-export entry point.
 *
 * Closes audit finding F-012 (~/Business/Matproof/2026-05-20_GDPR-Audit_v1.md).
 */
export default async function CompliancePrivacySettingsPage({ params }: PageProps) {
  const { orgId } = await params;

  const legalLinks = [
    {
      title: 'Privacy policy',
      href: 'https://matproof.com/privacy',
      description: 'How Matproof collects, uses, and protects personal data. Includes the full subprocessor table (22 providers, EU + US transfers with SCCs).',
    },
    {
      title: 'Data Processing Agreement (DPA)',
      href: 'https://matproof.com/dpa',
      description: 'The Art. 28 GDPR contract that governs Matproof\'s processing of your customer data. Auto-applies to every paid subscription.',
    },
    {
      title: 'Subprocessor list',
      href: 'https://matproof.com/privacy#subprocessors',
      description: 'Live list of every external provider that processes data on Matproof\'s behalf. Updated 30 days in advance of any changes.',
    },
    {
      title: 'Cookie policy',
      href: 'https://matproof.com/cookies',
      description: 'Cookies and similar technologies used by matproof.com + app.matproof.com. Includes the manage-consent panel.',
    },
    {
      title: 'AI Processing Statement',
      href: 'https://matproof.com/ai-processing',
      description: 'Which LLM providers Matproof uses (OpenAI + Anthropic), zero-data-retention contracts, what we don\'t do with your data.',
    },
    {
      title: 'Imprint (Impressum)',
      href: 'https://matproof.com/impressum',
      description: 'Legal entity, EU representative (Art. 27 GDPR), contact details.',
    },
  ];

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <p className="text-muted-foreground text-sm">
          Everything you need to satisfy your auditor that Matproof handles
          your data correctly. Links open the public legal pages on
          matproof.com — keep them open in a side tab while answering vendor
          due-diligence questionnaires.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Your data subject rights</CardTitle>
          <CardDescription>
            Download a copy of your data (Art. 15 + Art. 20 GDPR) or request
            erasure through the close-account flow.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Link href={`/${orgId}/settings/user/data-export`}>
            <Button>
              <Download className="mr-2 h-4 w-4" />
              Export my data
            </Button>
          </Link>
          <Link href={`/${orgId}/settings/billing/close`}>
            <Button variant="outline">Close account</Button>
          </Link>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {legalLinks.map((link) => (
          <Card key={link.href}>
            <CardHeader>
              <CardTitle className="text-base">{link.title}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <CardDescription>{link.description}</CardDescription>
              <a
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary inline-flex items-center text-sm font-medium hover:underline"
              >
                Open on matproof.com
                <ExternalLink className="ml-1 h-3 w-3" />
              </a>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="text-muted-foreground rounded-md border bg-muted/50 p-4 text-xs">
        <p className="font-medium mb-1">Questions or special requests?</p>
        <p>
          Email{' '}
          <a href="mailto:privacy@matproof.com" className="underline">
            privacy@matproof.com
          </a>{' '}
          and we&apos;ll respond within 5 working days. Common asks: copy of the
          internal DPIA, signed DPA for procurement, security questionnaire
          (SIG, CAIQ, VSA).
        </p>
      </div>
    </div>
  );
}
