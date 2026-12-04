import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { Badge } from '@matproof/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
  PageLayout,
} from '@matproof/ui';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { headers } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { BausteineCrosswalkCard } from './bausteine-crosswalk-card';
import { ChangeLogCard } from './change-log-card';
import { DependencyEditorSheet } from './dependency-editor-sheet';
import { StrideAnalysisForm } from './stride-analysis-form';

interface PageProps {
  params: Promise<{ locale: string; orgId: string; assetId: string }>;
}

export default async function AssetDetailPage({ params }: PageProps) {
  const { orgId, assetId } = await params;
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session?.user.id) {
    redirect('/auth');
  }

  const member = await db.member.findFirst({
    where: { organizationId: orgId, userId: session.user.id, deactivated: false },
  });

  if (!member) {
    redirect('/');
  }

  const asset = await db.asset.findFirst({
    where: { id: assetId, organizationId: orgId },
    include: {
      informationDomain: { select: { code: true, name: true } },
      parent: { select: { id: true, code: true, name: true } },
      children: { select: { id: true, code: true, name: true }, orderBy: { code: 'asc' } },
      strideAnalysis: true,
      dependsOn: { select: { id: true, code: true, name: true }, orderBy: { code: 'asc' } },
      dependents: { select: { id: true, code: true, name: true }, orderBy: { code: 'asc' } },
    },
  });

  if (!asset) {
    redirect(`/${orgId}/assets`);
  }

  const reviewer = asset.strideAnalysis?.reviewedBy
    ? await db.member.findUnique({
        where: { id: asset.strideAnalysis.reviewedBy },
        select: { user: { select: { name: true, email: true } } },
      })
    : null;

  // Candidate assets for the dependency editor — everything in this org
  // except the current asset itself. Cycle detection (direct cycles) is
  // enforced server-side in the saveAssetDependenciesAction.
  const candidates = await db.asset.findMany({
    where: { organizationId: orgId, NOT: { id: asset.id } },
    orderBy: [{ type: 'asc' }, { code: 'asc' }],
    select: { id: true, code: true, name: true, type: true },
  });

  const t = await getTranslations('securityHub.assets');
  const tForm = await getTranslations('securityHub.assets.form');
  const tStride = await getTranslations('securityHub.assets.stride');
  const tType = await getTranslations('securityHub.assets.types');
  const tRating = await getTranslations('securityHub.assets.ratings');
  const tDerivation = await getTranslations('securityHub.assets.derivations');
  const tDep = await getTranslations('securityHub.assets.dependencyEditor');

  return (
    <PageLayout>
      <PageHeader
        title={asset.name}
        description={`${asset.code} · ${tType(asset.type)}`}
        breadcrumbs={[
          { label: t('title'), href: `/${orgId}/assets` },
          { label: `${asset.code} ${asset.name}`, isCurrent: true },
        ]}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Schutzbedarf summary */}
        <Card>
          <CardHeader>
            <CardTitle>{tForm('schutzbedarfHeading')}</CardTitle>
            <CardDescription>{tStride('schutzbedarfSummary')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <DimensionRow
              label={tForm('dimensions.confidentiality')}
              rating={asset.confidentialityRating}
              derivation={asset.confidentialityDerivation}
              justification={asset.confidentialityJustification}
              tRating={tRating}
              tDerivation={tDerivation}
            />
            <DimensionRow
              label={tForm('dimensions.integrity')}
              rating={asset.integrityRating}
              derivation={asset.integrityDerivation}
              justification={asset.integrityJustification}
              tRating={tRating}
              tDerivation={tDerivation}
            />
            <DimensionRow
              label={tForm('dimensions.availability')}
              rating={asset.availabilityRating}
              derivation={asset.availabilityDerivation}
              justification={asset.availabilityJustification}
              tRating={tRating}
              tDerivation={tDerivation}
            />
          </CardContent>
        </Card>

        {/* Metadata + relations */}
        <Card>
          <CardHeader>
            <CardTitle>{tStride('metadata.title')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {asset.description && (
              <div>
                <p className="text-xs uppercase text-muted-foreground">
                  {tForm('fields.description')}
                </p>
                <p className="mt-1">{asset.description}</p>
              </div>
            )}
            <div>
              <p className="text-xs uppercase text-muted-foreground">
                {tForm('fields.informationDomain')}
              </p>
              <p className="mt-1">
                {asset.informationDomain
                  ? `${asset.informationDomain.code} · ${asset.informationDomain.name}`
                  : tStride('metadata.noDomain')}
              </p>
            </div>
            {asset.parent && (
              <div>
                <p className="text-xs uppercase text-muted-foreground">{tStride('metadata.parent')}</p>
                <p className="mt-1">
                  <Link
                    href={`/${orgId}/assets/${asset.parent.id}`}
                    className="hover:underline"
                  >
                    {asset.parent.code} · {asset.parent.name}
                  </Link>
                </p>
              </div>
            )}
            {asset.children.length > 0 && (
              <div>
                <p className="text-xs uppercase text-muted-foreground">
                  {tStride('metadata.children', { count: asset.children.length })}
                </p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {asset.children.map((child) => (
                    <Link key={child.id} href={`/${orgId}/assets/${child.id}`}>
                      <Badge variant="outline" className="hover:bg-muted">
                        {child.code}
                      </Badge>
                    </Link>
                  ))}
                </div>
              </div>
            )}
            {asset.dependents.length > 0 && (
              <div>
                <p className="text-xs uppercase text-muted-foreground">
                  {tStride('metadata.dependents', { count: asset.dependents.length })}
                </p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {asset.dependents.map((d) => (
                    <Link key={d.id} href={`/${orgId}/assets/${d.id}`}>
                      <Badge variant="outline" className="hover:bg-muted">
                        {d.code} · {d.name}
                      </Badge>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Dependencies (Strukturanalyse-Abhängigkeiten) */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <div>
              <CardTitle>{tDep('cardTitle')}</CardTitle>
              <CardDescription className="mt-1">{tDep('cardDescription')}</CardDescription>
            </div>
            <DependencyEditorSheet
              assetId={asset.id}
              candidates={candidates}
              initial={asset.dependsOn.map((d) => d.id)}
            />
          </div>
        </CardHeader>
        <CardContent>
          {asset.dependsOn.length === 0 ? (
            <p className="text-sm text-muted-foreground">{tDep('empty')}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {asset.dependsOn.map((dep) => (
                <Link key={dep.id} href={`/${orgId}/assets/${dep.id}`}>
                  <Badge variant="secondary" className="hover:bg-muted">
                    <span className="font-mono text-xs">{dep.code}</span>
                    <span className="ml-1">{dep.name}</span>
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* BSI-Standard 200-2 §8.4 Modellierung — Bausteine crosswalk */}
      <BausteineCrosswalkCard orgId={orgId} assetId={asset.id} />

      {/* STRIDE analysis */}
      <StrideAnalysisForm
        assetId={asset.id}
        initial={asset.strideAnalysis}
        reviewerName={reviewer?.user?.name ?? reviewer?.user?.email ?? null}
      />

      {/* Audit trail (BAIT §8.4 + DORA Art. 9(2)(b)) */}
      <ChangeLogCard assetId={asset.id} />
    </PageLayout>
  );
}

function DimensionRow({
  label,
  rating,
  derivation,
  justification,
  tRating,
  tDerivation,
}: {
  label: string;
  rating: string;
  derivation: string;
  justification: string | null;
  tRating: (key: string) => string;
  tDerivation: (key: string) => string;
}) {
  return (
    <div className="border-l-2 border-muted pl-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">{label}</p>
        <div className="flex items-center gap-2">
          <Badge variant="outline">{tRating(rating)}</Badge>
          <Badge variant="secondary" className="text-[10px]">
            {tDerivation(derivation)}
          </Badge>
        </div>
      </div>
      {justification && (
        <p className="mt-1 text-xs text-muted-foreground whitespace-pre-line">{justification}</p>
      )}
    </div>
  );
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { orgId, assetId } = await params;
  const asset = await db.asset.findFirst({
    where: { id: assetId, organizationId: orgId },
    select: { code: true, name: true },
  });
  return { title: asset ? `${asset.code} ${asset.name}` : 'Asset' };
}
