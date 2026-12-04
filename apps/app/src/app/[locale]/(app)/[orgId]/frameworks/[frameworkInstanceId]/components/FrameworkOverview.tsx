'use client';

import { Badge } from '@matproof/ui/badge';
import { Button } from '@matproof/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@matproof/ui/card';
import { cn } from '@matproof/ui/cn';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@matproof/ui/dropdown-menu';
import { Progress } from '@matproof/ui/progress';
import { Control, Task } from '@db';
import { BarChart3, FileDown, MoreVertical, Pencil, Target, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { useDeleteCustomFramework } from '@/hooks/use-delete-custom-framework';
import { downloadDeviceAuditEvidencePdf } from '@/lib/evidence-download';
import { getControlStatus } from '../../lib/utils';
import { FrameworkInstanceWithControls } from '../../types';
import { EditCustomFrameworkSheet } from './EditCustomFrameworkSheet';
import { FrameworkDeleteDialog } from './FrameworkDeleteDialog';

// A framework's catalogue version is the first thing an auditor asks for
// ("which ISO 27001 do you cover?"), so it belongs next to the name rather
// than only inside the PDF export. Placeholder semver values carry no such
// answer, so they stay hidden instead of advertising a data gap.
const PLACEHOLDER_VERSION = /^v?[01](\.0)*$/i;

function catalogVersionLabel(version: string | null | undefined) {
  const trimmed = version?.trim();
  if (!trimmed || PLACEHOLDER_VERSION.test(trimmed)) return null;
  return trimmed;
}

interface FrameworkOverviewProps {
  frameworkInstanceWithControls: FrameworkInstanceWithControls;
  tasks: (Task & { controls: Control[] })[];
}

export function FrameworkOverview({
  frameworkInstanceWithControls,
  tasks,
}: FrameworkOverviewProps) {
  const t = useTranslations('frameworks');
  const tEdit = useTranslations('frameworks.editFramework');
  const router = useRouter();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [editSheetOpen, setEditSheetOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const isCustomFramework =
    frameworkInstanceWithControls.framework.organizationId !== null;
  const { remove: deleteCustomFramework, isDeleting } = useDeleteCustomFramework(
    frameworkInstanceWithControls.id,
  );

  async function handleDeleteCustom() {
    setDropdownOpen(false);
    try {
      await deleteCustomFramework();
      toast.success(tEdit('deleted'));
      router.push(
        `/${frameworkInstanceWithControls.organizationId}/frameworks`,
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : tEdit('deleteFailed'),
      );
    }
  }

  const handleExportDeviceEvidence = async () => {
    setDropdownOpen(false);
    setExportingPdf(true);
    try {
      await downloadDeviceAuditEvidencePdf({
        frameworkInstanceId: frameworkInstanceWithControls.id,
        frameworkName: frameworkInstanceWithControls.framework.name,
        organizationId: frameworkInstanceWithControls.organizationId,
      });
    } catch (err) {
      console.error('Failed to export device evidence PDF', err);
    } finally {
      setExportingPdf(false);
    }
  };

  // Get all controls from all requirements
  const allControls = frameworkInstanceWithControls.controls;
  const totalControls = allControls.length;

  // Calculate compliant controls (all artifacts completed)
  const compliantControls = allControls.filter(
    (control: any) => getControlStatus(control.policies, tasks, control.id) === 'completed',
  ).length;

  // Calculate compliance percentage based on compliant controls
  const compliancePercentage =
    totalControls > 0 ? Math.round((compliantControls / totalControls) * 100) : 0;

  const getComplianceColor = (score: number) => {
    if (score >= 80) return 'text-primary';
    if (score >= 60) return 'text-warning-foreground';
    return 'text-destructive';
  };

  const getComplianceBadgeVariant = () => {
    if (compliancePercentage >= 80) return 'default';
    if (compliancePercentage >= 60) return 'secondary';
    return 'destructive';
  };

  const inProgressControls = totalControls - compliantControls;

  const catalogVersion = catalogVersionLabel(
    frameworkInstanceWithControls.framework.version,
  );

  return (
    <div className="space-y-6">
      {/* Framework Header */}
      <div className="flex items-start justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">
              {frameworkInstanceWithControls.framework.name}
            </h1>
            <Badge variant={getComplianceBadgeVariant()}>{compliancePercentage}%</Badge>
            {catalogVersion && (
              <Badge variant="outline" title={t('catalogVersion')}>
                {catalogVersion}
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground max-w-2xl text-sm">
            {frameworkInstanceWithControls.framework.description}
          </p>
        </div>
        <DropdownMenu open={dropdownOpen} onOpenChange={setDropdownOpen}>
          <DropdownMenuTrigger asChild>
            <Button size="sm" variant="ghost">
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onClick={handleExportDeviceEvidence}
              disabled={exportingPdf}
            >
              <FileDown className="mr-2 h-4 w-4" />
              {exportingPdf ? 'Exporting...' : 'Export device evidence (PDF)'}
            </DropdownMenuItem>
            {isCustomFramework && (
              <DropdownMenuItem
                onClick={() => {
                  setDropdownOpen(false);
                  setEditSheetOpen(true);
                }}
              >
                <Pencil className="mr-2 h-4 w-4" />
                {tEdit('editAction')}
              </DropdownMenuItem>
            )}
            {/* Custom frameworks delete cascades the FrameworkEditorFramework
                row + Requirements + RequirementMaps via the new API endpoint.
                Platform frameworks fall back to the legacy server action that
                only removes this org's FrameworkInstance. */}
            {isCustomFramework ? (
              <DropdownMenuItem
                onClick={handleDeleteCustom}
                disabled={isDeleting}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                {isDeleting ? tEdit('deleting') : tEdit('deleteAction')}
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem
                onClick={() => {
                  setDropdownOpen(false);
                  setDeleteDialogOpen(true);
                }}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                {t('deleteFramework')}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
        {isCustomFramework && (
          <EditCustomFrameworkSheet
            frameworkInstanceId={frameworkInstanceWithControls.id}
            current={{
              name: frameworkInstanceWithControls.framework.name,
              description:
                frameworkInstanceWithControls.framework.description ?? '',
              version: frameworkInstanceWithControls.framework.version ?? '1.0',
            }}
            open={editSheetOpen}
            onOpenChange={setEditSheetOpen}
          />
        )}
      </div>

      {/* Compliance Dashboard */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Progress Card */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="h-4 w-4" />
              {t('complianceProgress')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-end gap-4">
              <div className="flex-1">
                <div className="mb-2 flex items-baseline gap-2">
                  <span
                    className={cn(
                      'text-3xl font-bold tabular-nums',
                      getComplianceColor(compliancePercentage),
                    )}
                  >
                    {compliancePercentage}
                  </span>
                  <span className="text-muted-foreground text-sm">{t('percentComplete')}</span>
                </div>
                <Progress value={compliancePercentage} className="h-2" />
              </div>
            </div>
            <div className="text-muted-foreground flex items-center gap-6 text-sm">
              <span>{t('controlsCompleted', { count: compliantControls })}</span>
              <span>{t('controlsRemaining', { count: inProgressControls })}</span>
              <span>{t('controlsTotal', { count: totalControls })}</span>
            </div>
          </CardContent>
        </Card>

        {/* Stats Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Target className="h-4 w-4" />
              {t('controlStatus')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between py-2">
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-primary"></div>
                <span className="text-sm">{t('complete')}</span>
              </div>
              <span className="font-medium tabular-nums">{compliantControls}</span>
            </div>
            <div className="flex items-center justify-between py-2">
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-warning"></div>
                <span className="text-sm">{t('inProgress')}</span>
              </div>
              <span className="font-medium tabular-nums">{inProgressControls}</span>
            </div>
            <div className="flex items-center justify-between border-t py-2 pt-3">
              <span className="text-sm font-medium">{t('total')}</span>
              <span className="font-semibold tabular-nums">{totalControls}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Delete Dialog */}
      <FrameworkDeleteDialog
        isOpen={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        frameworkInstance={frameworkInstanceWithControls}
      />
    </div>
  );
}
