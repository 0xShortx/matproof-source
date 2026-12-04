import { Badge } from '@matproof/ui/badge';
import type { BadgeProps } from '@matproof/ui';
import { GitBranch, ArrowRight, FileCheck } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import type { EvidenceInheritance } from '@db';

type RequirementSummary = {
  id: string;
  name: string;
  identifier: string | null;
  framework: { id: string; name: string };
};

type Crosswalk = {
  id: string;
  evidenceInheritance: EvidenceInheritance;
  rationale: string | null;
  curatorNotes: string | null;
  // Set on outgoing rows
  targetRequirement?: RequirementSummary;
  // Set on incoming rows
  sourceRequirement?: RequirementSummary;
};

type InheritedEvidenceItem = {
  id: string;
  evidenceSubmission: { id: string; formType: string | null; status: string };
  control: { id: string; name: string };
};

type InheritedEvidenceGroup = {
  crosswalkId: string;
  inheritance: 'full' | 'partial';
  evidenceLinks: InheritedEvidenceItem[];
};

interface RequirementInheritedEvidenceProps {
  orgId: string;
  outgoing: Crosswalk[];
  incoming: Crosswalk[];
  // Map of frameworkId → frameworkInstanceId for the current org, so we can
  // link to the related requirement inside the org's enabled instances.
  // If the related framework is not enabled in this org, the link is omitted.
  frameworkInstanceByFrameworkId: Record<string, string>;
  // Evidence that actually reaches this requirement through an incoming
  // crosswalk, keyed back to the crosswalk that carried it. Only `full` and
  // `partial` crosswalks appear — `none` means the curator recorded that
  // evidence does not transfer, and the resolver drops those before querying.
  inheritedEvidence?: InheritedEvidenceGroup[];
}

function inheritanceVariant(inheritance: EvidenceInheritance): BadgeProps['variant'] {
  switch (inheritance) {
    case 'full':
      return 'success';
    case 'partial':
      return 'warning';
    case 'none':
    default:
      return 'outline';
  }
}

export async function RequirementInheritedEvidence({
  orgId,
  outgoing,
  incoming,
  frameworkInstanceByFrameworkId,
  inheritedEvidence = [],
}: RequirementInheritedEvidenceProps) {
  const t = await getTranslations('requirements.inheritedEvidence');
  const evidenceByCrosswalkId = new Map(inheritedEvidence.map((g) => [g.crosswalkId, g]));

  if (outgoing.length === 0 && incoming.length === 0) {
    return null;
  }

  return (
    <div className="space-y-4 rounded-lg border p-4">
      <div className="flex items-center gap-2 border-b pb-3">
        <GitBranch className="size-4 text-muted-foreground" />
        <h2 className="text-base font-medium">{t('heading')}</h2>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div>
          <h3 className="mb-2 text-sm font-semibold text-muted-foreground">
            {t('inheritedFrom', { count: incoming.length })}
          </h3>
          {incoming.length === 0 ? (
            <p className="text-xs text-muted-foreground">{t('noIncoming')}</p>
          ) : (
            <ul className="space-y-2">
              {incoming.map((cw) => {
                const req = cw.sourceRequirement!;
                const targetInstanceId = frameworkInstanceByFrameworkId[req.framework.id];
                const group = evidenceByCrosswalkId.get(cw.id);
                // Frameworks disagree about where the clause reference lives:
                // Grundschutz++ populates `identifier` (ASST.3.13) while the
                // ISO 27001 seed leaves it empty and carries the clause in the
                // name ("A.7.10 Physical Controls"). Falling back to the name
                // keeps the label specific instead of degrading to a bare
                // "ISO 27001", which would not tell a reader which control
                // their evidence came from.
                const sourceLabel = req.identifier
                  ? `${req.framework.name} ${req.identifier}`
                  : `${req.framework.name} ${req.name}`.trim();
                return (
                  <CrosswalkRow
                    key={cw.id}
                    orgId={orgId}
                    requirement={req}
                    frameworkInstanceId={targetInstanceId}
                    inheritance={cw.evidenceInheritance}
                    rationale={cw.rationale}
                    notEnabledLabel={t('frameworkNotEnabled')}
                    inheritanceLabel={t(`inheritance.${cw.evidenceInheritance}`)}
                    rationaleLabel={t('rationale')}
                    evidence={group?.evidenceLinks}
                    // `partial` is the common case — 296 of 341 curated
                    // crosswalks — so its qualifier is the default reading, not
                    // an edge case. Rendering a partial inheritance as
                    // "satisfied by" would be the overclaim this feature exists
                    // to avoid.
                    evidenceLabel={
                      group?.inheritance === 'full'
                        ? t('satisfiedBy', { source: sourceLabel })
                        : t('partiallyCoveredBy', { source: sourceLabel })
                    }
                    evidenceCountLabel={
                      group ? t('evidenceCount', { count: group.evidenceLinks.length }) : ''
                    }
                    // Shown only when the curator said evidence transfers but
                    // nothing has been attached upstream yet. Staying silent
                    // there reads as "no mapping exists", which is wrong.
                    emptyEvidenceLabel={
                      !group && cw.evidenceInheritance !== 'none' && targetInstanceId
                        ? t('mappedNoEvidence')
                        : undefined
                    }
                  />
                );
              })}
            </ul>
          )}
        </div>

        <div>
          <h3 className="mb-2 text-sm font-semibold text-muted-foreground">
            {t('covers', { count: outgoing.length })}
          </h3>
          {outgoing.length === 0 ? (
            <p className="text-xs text-muted-foreground">{t('noOutgoing')}</p>
          ) : (
            <ul className="space-y-2">
              {outgoing.map((cw) => {
                const req = cw.targetRequirement!;
                const targetInstanceId = frameworkInstanceByFrameworkId[req.framework.id];
                return (
                  <CrosswalkRow
                    key={cw.id}
                    orgId={orgId}
                    requirement={req}
                    frameworkInstanceId={targetInstanceId}
                    inheritance={cw.evidenceInheritance}
                    rationale={cw.rationale}
                    notEnabledLabel={t('frameworkNotEnabled')}
                    inheritanceLabel={t(`inheritance.${cw.evidenceInheritance}`)}
                    rationaleLabel={t('rationale')}
                  />
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

interface CrosswalkRowProps {
  orgId: string;
  requirement: RequirementSummary;
  frameworkInstanceId: string | undefined;
  inheritance: EvidenceInheritance;
  rationale: string | null;
  notEnabledLabel: string;
  inheritanceLabel: string;
  rationaleLabel: string;
  evidence?: InheritedEvidenceItem[];
  evidenceLabel?: string;
  evidenceCountLabel?: string;
  emptyEvidenceLabel?: string;
}

function CrosswalkRow({
  orgId,
  requirement,
  frameworkInstanceId,
  inheritance,
  rationale,
  notEnabledLabel,
  inheritanceLabel,
  rationaleLabel,
  evidence,
  evidenceLabel,
  evidenceCountLabel,
  emptyEvidenceLabel,
}: CrosswalkRowProps) {
  const reqLabel = (
    <>
      {requirement.identifier && (
        <span className="font-mono text-xs text-muted-foreground">
          {requirement.identifier}
        </span>
      )}{' '}
      <span>{requirement.name}</span>
    </>
  );

  return (
    <li className="rounded-md border bg-muted/20 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="text-xs text-muted-foreground">
            {requirement.framework.name}
          </div>
          <div className="mt-0.5 text-sm">
            {frameworkInstanceId ? (
              <Link
                href={`/${orgId}/frameworks/${frameworkInstanceId}/requirements/${requirement.id}`}
                className="hover:underline"
              >
                {reqLabel} <ArrowRight className="inline size-3" />
              </Link>
            ) : (
              <span title={notEnabledLabel} className="text-muted-foreground">
                {reqLabel}
              </span>
            )}
          </div>
          {rationale && (
            <div className="mt-1.5 text-xs text-muted-foreground">
              <span className="font-medium">{rationaleLabel}:</span> {rationale}
            </div>
          )}

          {evidence && evidence.length > 0 && (
            <div className="mt-2 border-t border-border/50 pt-2">
              <div className="flex items-center gap-1.5 text-xs">
                <FileCheck className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="font-medium">{evidenceLabel}</span>
                <span className="text-muted-foreground">· {evidenceCountLabel}</span>
              </div>
              <ul className="mt-1.5 space-y-1">
                {evidence.map((link) => (
                  <li
                    key={link.id}
                    className="flex items-center gap-2 text-xs text-muted-foreground"
                  >
                    <span className="truncate">{link.control.name}</span>
                    <Badge
                      variant={
                        link.evidenceSubmission.status === 'approved' ? 'success' : 'outline'
                      }
                      className="shrink-0"
                    >
                      {link.evidenceSubmission.status}
                    </Badge>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {emptyEvidenceLabel && (
            <div className="mt-2 border-t border-border/50 pt-2 text-xs text-muted-foreground">
              {emptyEvidenceLabel}
            </div>
          )}
        </div>
        <Badge variant={inheritanceVariant(inheritance)} className="shrink-0">
          {inheritanceLabel}
        </Badge>
      </div>
    </li>
  );
}
