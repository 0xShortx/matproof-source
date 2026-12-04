import { PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import { C2paValidatorClient } from './C2paValidatorClient';

export default async function C2paValidatorPage(props: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await props.params;

  return (
    <PageLayout>
      <PageHeader
        title="C2PA Content Provenance Validator"
        description="Detects C2PA content credentials on uploaded media. EU AI Act Art. 50 — disclosure obligation for AI-generated content (mandatory from Dec 2026)."
      />

      <div className="space-y-4">
        <div className="rounded-md border border-warning/30 bg-warning/5 px-4 py-3 text-xs text-warning-foreground">
          <strong>Triage tool, not evidence-grade verification.</strong> This
          validator detects the JUMBF C2PA marker and surfaces best-effort
          manifest metadata. It does NOT cryptographically verify signatures
          or the asset hash. For Art. 50 conformity evidence, pair with
          Adobe&rsquo;s{' '}
          <a
            href="https://verify.contentauthenticity.org"
            target="_blank"
            rel="noreferrer"
            className="underline"
          >
            verify.contentauthenticity.org
          </a>{' '}
          or a hardened c2pa-rs sidecar for the full trust chain.
        </div>

        <C2paValidatorClient orgId={orgId} />
      </div>
    </PageLayout>
  );
}

export const metadata: Metadata = { title: 'C2PA Validator' };
