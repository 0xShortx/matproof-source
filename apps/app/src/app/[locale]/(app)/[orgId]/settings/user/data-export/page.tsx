import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@matproof/ui/card';
import { DataExportButtons } from './components/DataExportButtons';

interface PageProps {
  params: Promise<{ locale: string; orgId: string }>;
}

/**
 * Self-service Art. 15 + Art. 20 GDPR data export.
 *
 * - Personal export (Art. 15): every signed-in user can download their own
 *   profile + member roles.
 * - Organization export (Art. 20): owner-only. Returns the full org dataset
 *   from /v1/data-export/organization as a JSON file.
 *
 * Closes audit finding F-007 (~/Business/Matproof/2026-05-20_GDPR-Audit_v1.md).
 */
export default async function DataExportPage({ params }: PageProps) {
  const { locale, orgId } = await params;

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) redirect(`/${locale}/auth`);

  const ownerMember = await db.member.findFirst({
    where: {
      organizationId: orgId,
      userId: session.user.id,
      role: { contains: 'owner' },
    },
    select: { id: true },
  });
  const isOwner = !!ownerMember;

  return (
    <div className="container max-w-3xl space-y-6 py-8">
      <div>
        <h1 className="text-2xl font-bold">Data export</h1>
        <p className="text-muted-foreground mt-2 text-sm">
          Download a copy of your personal data or — if you&apos;re an organization
          owner — the full organization dataset. Fulfils Art. 15 and Art. 20
          GDPR. Files are returned as JSON.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Personal data (Art. 15 GDPR)</CardTitle>
          <CardDescription>
            Your user profile + the organizations you belong to. Available to
            every signed-in user without owner role.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataExportButtons orgId={orgId} isOwner={isOwner} variant="user" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Organization data (Art. 20 GDPR)</CardTitle>
          <CardDescription>
            The full dataset for this organization — members, frameworks,
            controls, policies, vendors, risks, findings, tasks, attachments
            metadata, audit logs, comments. Owner-only.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isOwner ? (
            <DataExportButtons orgId={orgId} isOwner={isOwner} variant="organization" />
          ) : (
            <p className="text-muted-foreground text-sm">
              Only organization owners can export the full organization data.
              Ask the owner of this workspace, or contact{' '}
              <a href="mailto:privacy@matproof.com" className="underline">
                privacy@matproof.com
              </a>{' '}
              for an out-of-band export.
            </p>
          )}
        </CardContent>
      </Card>

      <div className="text-muted-foreground text-xs">
        <p>
          File contents (uploaded attachments) are listed by metadata + S3 keys
          but not inlined in the export. Request the actual files via{' '}
          <a href="mailto:privacy@matproof.com" className="underline">
            privacy@matproof.com
          </a>{' '}
          if needed for portability to another vendor.
        </p>
      </div>
    </div>
  );
}
