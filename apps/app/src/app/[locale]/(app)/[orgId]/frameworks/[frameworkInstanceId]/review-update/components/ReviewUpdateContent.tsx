'use client';

import { useFrameworkSync } from '@/hooks/use-framework-sync';
import { useFrameworkUpdatePreview } from '@/hooks/use-framework-update-preview';
import { usePermissions } from '@/hooks/use-permissions';
import type { UpdatePreview } from '@/types/framework-versioning';
import {
  Badge,
  Button,
  HStack,
  Heading,
  PageHeader,
  PageHeaderDescription,
  Tabs,
  TabsList,
  TabsTrigger,
  Text,
} from '@matproof/ui';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { SyncConfirmDialog } from '../../components/SyncConfirmDialog';

interface Props {
  orgId: string;
  frameworkInstanceId: string;
  frameworkName: string;
  initialPreview: UpdatePreview;
}

type FilterKey = 'all' | 'added' | 'removed' | 'modified';

type ChangeKind = 'added' | 'removed' | 'modified' | 'preserved';

interface ChangeRow {
  key: string;
  identifier?: string;
  name: string;
  description?: string | null;
  kind: ChangeKind;
}

interface ChangeGroup {
  titleKey: string;
  kind: ChangeKind;
  rows: ChangeRow[];
}

export function ReviewUpdateContent({
  orgId,
  frameworkInstanceId,
  frameworkName,
  initialPreview,
}: Props) {
  const t = useTranslations('frameworkVersioning.review');
  const router = useRouter();
  const { hasPermission } = usePermissions();
  const { sync, isSyncing } = useFrameworkSync(frameworkInstanceId);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [filter, setFilter] = useState<FilterKey>('all');

  const { data } = useFrameworkUpdatePreview(frameworkInstanceId, {
    fallbackData: initialPreview,
  });
  const preview = data ?? initialPreview;

  const canApply = hasPermission('framework', 'update');
  const frameworkHref = `/${orgId}/frameworks/${frameworkInstanceId}`;

  const groups = useMemo<ChangeGroup[]>(() => buildGroups(preview), [preview]);

  // Summary counts: link removals/adds fold into the Removed / New totals.
  const edges = preview.edges ?? {
    controlPolicy: { added: [], removed: [] },
    controlTask: { added: [], removed: [] },
    controlRequirement: { added: [], removed: [] },
    controlDocumentType: { added: [], removed: [] },
  };
  const linksAdded =
    edges.controlPolicy.added.length +
    edges.controlTask.added.length +
    edges.controlRequirement.added.length +
    (edges.controlDocumentType?.added.length ?? 0);
  const linksRemoved =
    edges.controlPolicy.removed.length +
    edges.controlTask.removed.length +
    edges.controlRequirement.removed.length +
    (edges.controlDocumentType?.removed.length ?? 0);

  const entitiesAdded =
    preview.controls.added.length +
    preview.policies.added.length +
    preview.tasks.added.length +
    preview.requirements.added.length;
  const entitiesRemoved =
    preview.controls.archived.length +
    preview.policies.archived.length +
    preview.tasks.archived.length +
    preview.requirements.removed.length;
  const modifiedCount =
    preview.controls.updatedApplied.length +
    preview.policies.updatedApplied.length +
    preview.tasks.updatedApplied.length +
    preview.requirements.updated.length;
  const preservedCount =
    preview.controls.updatedPreserved.length +
    preview.tasks.updatedPreserved.length +
    preview.policies.updatedPreserved.length +
    preview.policies.draftAddedForPublished.length;

  const addedTotal = entitiesAdded + linksAdded;
  const removedTotal = entitiesRemoved + linksRemoved;
  const linksTotal = linksAdded + linksRemoved;

  const totalChanges = addedTotal + removedTotal + modifiedCount + preservedCount;

  const visibleGroups = useMemo(() => {
    if (filter === 'all') return groups;
    if (filter === 'added') return groups.filter((g) => g.kind === 'added');
    if (filter === 'removed') return groups.filter((g) => g.kind === 'removed');
    return groups.filter((g) => g.kind === 'modified' || g.kind === 'preserved');
  }, [groups, filter]);

  async function handleApply() {
    if (!preview.toVersion.id) return;
    try {
      await sync(preview.toVersion.id);
      toast.success(t('syncedToast', { version: preview.toVersion.version }));
      router.push(frameworkHref);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('failedToApply'));
    } finally {
      setConfirmOpen(false);
    }
  }

  const showLinkChanges =
    linksTotal > 0 &&
    filter !== 'modified' &&
    (filter === 'all' ||
      (filter === 'added' && linksAdded > 0) ||
      (filter === 'removed' && linksRemoved > 0));

  const showEmpty = visibleGroups.length === 0 && !showLinkChanges;

  return (
    <div className="flex h-[calc(100dvh-7.5rem)] min-h-0 flex-col gap-6 overflow-hidden">
      <div className="shrink-0">
        <PageHeader
          title={`${frameworkName} v${preview.toVersion.version}`}
          backHref={frameworkHref}
          backLabel={t('backToFramework', { framework: frameworkName })}
        >
          <PageHeaderDescription>
            {preview.releaseNotes
              ? t('headerDescriptionWithNotes', {
                  from: preview.fromVersion.version,
                  to: preview.toVersion.version,
                  notes: preview.releaseNotes,
                })
              : t('headerDescription', {
                  from: preview.fromVersion.version,
                  to: preview.toVersion.version,
                })}
          </PageHeaderDescription>
        </PageHeader>
      </div>

      <div className="grid shrink-0 grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label={t('statNew')} value={addedTotal} tone="positive" />
        <StatCard label={t('statRemoved')} value={removedTotal} tone="danger" />
        <StatCard label={t('statModified')} value={modifiedCount + preservedCount} />
        <StatCard label={t('statLinksAffected')} value={linksTotal} />
      </div>

      <div className="shrink-0">
        <Tabs value={filter} onValueChange={(v) => setFilter(v as FilterKey)}>
          <TabsList>
            <TabsTrigger value="all">
              {t('tabAll')} <TabBadge count={totalChanges} />
            </TabsTrigger>
            <TabsTrigger value="added">
              {t('tabAdded')} <TabBadge count={addedTotal} />
            </TabsTrigger>
            <TabsTrigger value="removed">
              {t('tabRemoved')} <TabBadge count={removedTotal} />
            </TabsTrigger>
            <TabsTrigger value="modified">
              {t('tabModified')} <TabBadge count={modifiedCount + preservedCount} />
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pr-2">
        {showEmpty ? (
          <div className="rounded-md border border-dashed p-8 text-center">
            <Text variant="muted">{t('empty')}</Text>
          </div>
        ) : (
          <div className="flex flex-col gap-8">
            {visibleGroups.map((group) => (
              <div key={group.titleKey} className="flex flex-col gap-3">
                <HStack justify="between" align="center">
                  <Text size="sm" weight="medium" variant="muted">
                    {t(group.titleKey)}
                  </Text>
                  <Badge variant="outline">{group.rows.length}</Badge>
                </HStack>
                <div className="flex flex-col gap-2">
                  {group.rows.map((row) => (
                    <ItemRow key={row.key} row={row} />
                  ))}
                </div>
              </div>
            ))}
            {showLinkChanges && (
              <LinkChangesBlock
                edges={edges}
                show={filter === 'all' ? 'both' : filter === 'added' ? 'added' : 'removed'}
              />
            )}
          </div>
        )}
      </div>

      <div className="-mx-4 shrink-0 border-t bg-background px-4 py-4 md:-mx-6 md:px-6">
        <HStack justify="between" align="center">
          <Text size="sm" variant="muted">
            {t('applyDisclaimer')}
          </Text>
          <HStack gap="sm">
            <Button variant="outline" size="lg" onClick={() => router.push(frameworkHref)}>
              {t('cancelButton')}
            </Button>
            <Button
              variant="default"
              size="lg"
              disabled={!canApply || isSyncing || !preview.toVersion.id || totalChanges === 0}
              onClick={() => setConfirmOpen(true)}
            >
              {isSyncing
                ? t('applyingButton')
                : t('applyButton', { count: totalChanges })}
            </Button>
          </HStack>
        </HStack>
      </div>

      <SyncConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        preview={preview}
        isSyncing={isSyncing}
        onConfirm={handleApply}
      />
    </div>
  );
}

function StatCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: 'positive' | 'danger';
}) {
  const valueClass =
    tone === 'positive' && value > 0
      ? 'text-primary'
      : tone === 'danger' && value > 0
        ? 'text-destructive'
        : '';
  return (
    <div className="flex flex-col gap-1 rounded-md border bg-card p-4">
      <div className={valueClass}>
        <Heading level="2">{value}</Heading>
      </div>
      <Text size="sm" variant="muted" weight="medium">
        {label}
      </Text>
    </div>
  );
}

function TabBadge({ count }: { count: number }) {
  return (
    <span className="ml-1 inline-flex items-center justify-center rounded-full bg-muted px-1.5 py-0.5 text-xs tabular-nums">
      {count}
    </span>
  );
}

function ItemRow({ row }: { row: ChangeRow }) {
  const t = useTranslations('frameworkVersioning.review');
  const badge =
    row.kind === 'added'
      ? { label: t('badgeAdded'), variant: 'default' as const }
      : row.kind === 'removed'
        ? { label: t('badgeRemoved'), variant: 'destructive' as const }
        : row.kind === 'modified'
          ? { label: t('badgeModified'), variant: 'secondary' as const }
          : { label: t('badgePreserved'), variant: 'outline' as const };

  const markerTone =
    row.kind === 'added'
      ? 'bg-primary/10 text-primary'
      : row.kind === 'removed'
        ? 'bg-destructive/10 text-destructive'
        : 'bg-muted text-muted-foreground';
  const marker = row.kind === 'added' ? '+' : row.kind === 'removed' ? '−' : '~';

  return (
    <div className="flex items-start justify-between gap-3 rounded-md border bg-card px-4 py-3">
      <HStack gap="3" align="start">
        <span
          className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-sm text-xs font-semibold ${markerTone}`}
        >
          {marker}
        </span>
        <div className="flex flex-col gap-1">
          <HStack gap="2" align="center">
            {row.identifier && (
              <span className="font-mono">
                <Text size="sm" weight="medium" variant="muted">
                  {row.identifier}
                </Text>
              </span>
            )}
            <Text size="sm" weight="medium">
              {row.name}
            </Text>
          </HStack>
          {row.description && (
            <Text size="sm" variant="muted">
              {row.description === '__PRESERVED_TEMPLATE_CHANGED__'
                ? t('preservedTemplateChanged')
                : row.description === '__PRESERVED_DRAFT_CREATED__'
                  ? t('preservedDraftCreated')
                  : row.description}
            </Text>
          )}
        </div>
      </HStack>
      <Badge variant={badge.variant}>{badge.label}</Badge>
    </div>
  );
}

interface LinkRow {
  key: string;
  left: string;
  arrow: '→';
  right: string;
  kind: 'added' | 'removed';
  labelKey: string;
}

function LinkChangesBlock({
  edges,
  show,
}: {
  edges: UpdatePreview['edges'];
  show: 'both' | 'added' | 'removed';
}) {
  const t = useTranslations('frameworkVersioning.review');
  const rows: LinkRow[] = [];
  const wantAdded = show === 'both' || show === 'added';
  const wantRemoved = show === 'both' || show === 'removed';

  if (wantAdded) {
    edges.controlRequirement.added.forEach((e, i) =>
      rows.push({
        key: `cr-add-${i}`,
        left: e.controlName,
        arrow: '→',
        right: `${e.requirementIdentifier ? `${e.requirementIdentifier} — ` : ''}${e.requirementName}`,
        kind: 'added',
        labelKey: 'requirementLinked',
      }),
    );
    edges.controlPolicy.added.forEach((e, i) =>
      rows.push({
        key: `cp-add-${i}`,
        left: e.controlName,
        arrow: '→',
        right: e.policyName,
        kind: 'added',
        labelKey: 'policyLinked',
      }),
    );
    edges.controlTask.added.forEach((e, i) =>
      rows.push({
        key: `ct-add-${i}`,
        left: e.controlName,
        arrow: '→',
        right: e.taskName,
        kind: 'added',
        labelKey: 'taskLinked',
      }),
    );
    (edges.controlDocumentType?.added ?? []).forEach((e, i) =>
      rows.push({
        key: `cd-add-${i}`,
        left: e.controlName,
        arrow: '→',
        right: e.formType.replace(/_/g, ' '),
        kind: 'added',
        labelKey: 'documentTypeLinked',
      }),
    );
  }

  if (wantRemoved) {
    edges.controlRequirement.removed.forEach((e, i) =>
      rows.push({
        key: `cr-rem-${i}`,
        left: e.controlName,
        arrow: '→',
        right: `${e.requirementIdentifier ? `${e.requirementIdentifier} — ` : ''}${e.requirementName}`,
        kind: 'removed',
        labelKey: 'requirementUnlinked',
      }),
    );
    edges.controlPolicy.removed.forEach((e, i) =>
      rows.push({
        key: `cp-rem-${i}`,
        left: e.controlName,
        arrow: '→',
        right: e.policyName,
        kind: 'removed',
        labelKey: 'policyUnlinked',
      }),
    );
    edges.controlTask.removed.forEach((e, i) =>
      rows.push({
        key: `ct-rem-${i}`,
        left: e.controlName,
        arrow: '→',
        right: e.taskName,
        kind: 'removed',
        labelKey: 'taskUnlinked',
      }),
    );
    (edges.controlDocumentType?.removed ?? []).forEach((e, i) =>
      rows.push({
        key: `cd-rem-${i}`,
        left: e.controlName,
        arrow: '→',
        right: e.formType.replace(/_/g, ' '),
        kind: 'removed',
        labelKey: 'documentTypeUnlinked',
      }),
    );
  }

  if (rows.length === 0) return null;

  return (
    <div className="flex flex-col gap-3">
      <HStack justify="between" align="center">
        <Text size="sm" weight="medium" variant="muted">
          {t('linkChangesHeading')}
        </Text>
        <Badge variant="outline">{rows.length}</Badge>
      </HStack>
      <div className="flex flex-col gap-2">
        {rows.map((row) => (
          <LinkRowItem key={row.key} row={row} />
        ))}
      </div>
    </div>
  );
}

function LinkRowItem({ row }: { row: LinkRow }) {
  const t = useTranslations('frameworkVersioning.review');
  const markerTone =
    row.kind === 'added'
      ? 'bg-primary/10 text-primary'
      : 'bg-destructive/10 text-destructive';
  const marker = row.kind === 'added' ? '+' : '−';
  return (
    <div className="flex items-start justify-between gap-3 rounded-md border bg-card px-4 py-3">
      <HStack gap="3" align="start">
        <span
          className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-sm text-xs font-semibold ${markerTone}`}
        >
          {marker}
        </span>
        <div className="flex flex-col gap-1 min-w-0">
          <HStack gap="2" align="center" wrap="wrap">
            <span className="truncate">
              <Text size="sm" weight="medium">
                {row.left}
              </Text>
            </span>
            <Text size="sm" variant="muted">
              {row.arrow}
            </Text>
            <span className="truncate">
              <Text size="sm" weight="medium">
                {row.right}
              </Text>
            </span>
          </HStack>
          <Text size="xs" variant="muted">
            {t(row.labelKey)}
          </Text>
        </div>
      </HStack>
      <Badge variant={row.kind === 'added' ? 'default' : 'destructive'}>
        {row.kind === 'added' ? t('badgeAdded') : t('badgeRemoved')}
      </Badge>
    </div>
  );
}

function buildGroups(preview: UpdatePreview): ChangeGroup[] {
  const out: ChangeGroup[] = [];

  // Removed
  if (preview.requirements.removed.length) {
    out.push({
      titleKey: 'groupRemovedRequirements',
      kind: 'removed',
      rows: preview.requirements.removed.map((r) => ({
        key: `req-rem-${r.id}`,
        identifier: r.identifier,
        name: r.name,
        description: r.description,
        kind: 'removed' as const,
      })),
    });
  }
  if (preview.controls.archived.length) {
    out.push({
      titleKey: 'groupRemovedControls',
      kind: 'removed',
      rows: preview.controls.archived.map(({ instanceId, manifest }) => ({
        key: `ctl-rem-${instanceId}`,
        name: manifest.name,
        description: manifest.description,
        kind: 'removed' as const,
      })),
    });
  }
  if (preview.policies.archived.length) {
    out.push({
      titleKey: 'groupRemovedPolicies',
      kind: 'removed',
      rows: preview.policies.archived.map(({ instanceId, manifest }) => ({
        key: `pol-rem-${instanceId}`,
        name: manifest.name,
        description: manifest.description ?? null,
        kind: 'removed' as const,
      })),
    });
  }
  if (preview.tasks.archived.length) {
    out.push({
      titleKey: 'groupRemovedTasks',
      kind: 'removed',
      rows: preview.tasks.archived.map(({ instanceId, manifest }) => ({
        key: `tsk-rem-${instanceId}`,
        name: manifest.name,
        description: manifest.description,
        kind: 'removed' as const,
      })),
    });
  }

  // Added
  if (preview.requirements.added.length) {
    out.push({
      titleKey: 'groupNewRequirements',
      kind: 'added',
      rows: preview.requirements.added.map((r) => ({
        key: `req-add-${r.id}`,
        identifier: r.identifier,
        name: r.name,
        description: r.description,
        kind: 'added' as const,
      })),
    });
  }
  if (preview.controls.added.length) {
    out.push({
      titleKey: 'groupNewControls',
      kind: 'added',
      rows: preview.controls.added.map((c) => ({
        key: `ctl-add-${c.id}`,
        name: c.name,
        description: c.description,
        kind: 'added' as const,
      })),
    });
  }
  if (preview.policies.added.length) {
    out.push({
      titleKey: 'groupNewPolicies',
      kind: 'added',
      rows: preview.policies.added.map((p) => ({
        key: `pol-add-${p.id}`,
        name: p.name,
        description: p.description ?? null,
        kind: 'added' as const,
      })),
    });
  }
  if (preview.tasks.added.length) {
    out.push({
      titleKey: 'groupNewTasks',
      kind: 'added',
      rows: preview.tasks.added.map((t) => ({
        key: `tsk-add-${t.id}`,
        name: t.name,
        description: t.description,
        kind: 'added' as const,
      })),
    });
  }

  // Modified
  if (preview.requirements.updated.length) {
    out.push({
      titleKey: 'groupModifiedRequirements',
      kind: 'modified',
      rows: preview.requirements.updated.map(({ to }) => ({
        key: `req-mod-${to.id}`,
        identifier: to.identifier,
        name: to.name,
        description: to.description,
        kind: 'modified' as const,
      })),
    });
  }
  if (preview.controls.updatedApplied.length) {
    out.push({
      titleKey: 'groupModifiedControls',
      kind: 'modified',
      rows: preview.controls.updatedApplied.map(({ instance, manifestTo }) => ({
        key: `ctl-mod-${instance.id}`,
        name: manifestTo.name,
        description: manifestTo.description,
        kind: 'modified' as const,
      })),
    });
  }
  if (preview.policies.updatedApplied.length) {
    out.push({
      titleKey: 'groupModifiedPolicies',
      kind: 'modified',
      rows: preview.policies.updatedApplied.map(({ instance, manifestTo }) => ({
        key: `pol-mod-${instance.id}`,
        name: manifestTo.name,
        description: manifestTo.description ?? null,
        kind: 'modified' as const,
      })),
    });
  }
  if (preview.tasks.updatedApplied.length) {
    out.push({
      titleKey: 'groupModifiedTasks',
      kind: 'modified',
      rows: preview.tasks.updatedApplied.map(({ instance, manifestTo }) => ({
        key: `tsk-mod-${instance.id}`,
        name: manifestTo.name,
        description: manifestTo.description,
        kind: 'modified' as const,
      })),
    });
  }

  // Preserved. Description text is set here as the i18n key; the row renderer
  // resolves it with t() at display time. Using a key (not the literal string)
  // keeps buildGroups locale-agnostic, but ItemRow doesn't currently call t()
  // on description — for the preserved row we want translated copy, so
  // resolve here via a sentinel marker. Simpler: keep description as literal
  // and accept that buildGroups runs once per render anyway.
  const preservedRows: ChangeRow[] = [];
  for (const { instance } of preview.controls.updatedPreserved) {
    preservedRows.push({
      key: `ctl-pres-${instance.id}`,
      name: instance.name,
      description: '__PRESERVED_TEMPLATE_CHANGED__',
      kind: 'preserved',
    });
  }
  for (const { instance } of preview.tasks.updatedPreserved) {
    preservedRows.push({
      key: `tsk-pres-${instance.id}`,
      name: instance.title,
      description: '__PRESERVED_TEMPLATE_CHANGED__',
      kind: 'preserved',
    });
  }
  for (const { instance } of preview.policies.updatedPreserved) {
    preservedRows.push({
      key: `pol-pres-${instance.id}`,
      name: instance.name,
      description: '__PRESERVED_TEMPLATE_CHANGED__',
      kind: 'preserved',
    });
  }
  for (const { instance } of preview.policies.draftAddedForPublished) {
    preservedRows.push({
      key: `pol-draft-${instance.id}`,
      name: instance.name,
      description: '__PRESERVED_DRAFT_CREATED__',
      kind: 'preserved',
    });
  }
  if (preservedRows.length) {
    out.push({ titleKey: 'groupYourEditsPreserved', kind: 'preserved', rows: preservedRows });
  }

  return out;
}
