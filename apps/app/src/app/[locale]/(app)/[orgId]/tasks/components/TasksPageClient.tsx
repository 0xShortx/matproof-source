'use client';

import { downloadAllEvidenceZip, EvidenceEmptyError, EvidenceQueuedError } from '@/lib/evidence-download';
import type { Member, Task, User } from '@db';
import { PageHeader, PageLayout } from '@matproof/ui';
import {
  Button,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Switch,
} from '@matproof/ui';
import { Add, ArrowDown } from '@matproof/ui/icons';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { CreateTaskSheet } from './CreateTaskSheet';
import { TaskList } from './TaskList';

interface TasksPageClientProps {
  tasks: (Task & {
    controls: { id: string; name: string }[];
    evidenceAutomations?: Array<{
      id: string;
      isEnabled: boolean;
      name: string;
      runs?: Array<{
        status: string;
        success: boolean | null;
        evaluationStatus: string | null;
        createdAt: Date;
        triggeredBy: string;
        runDuration: number | null;
      }>;
    }>;
  })[];
  members: (Member & { user: User })[];
  controls: { id: string; name: string }[];
  frameworks: { id: string; name: string }[];
  /** controlId -> framework ids. Built server-side; see getControlFrameworks. */
  controlFrameworks: Record<string, string[]>;
  activeTab: 'categories' | 'list';
  orgId: string;
  organizationName: string | null;
  hasEvidenceExportAccess: boolean;
}

export function TasksPageClient({
  tasks,
  members,
  controls,
  frameworks,
  controlFrameworks,
  activeTab,
  orgId,
  organizationName,
  hasEvidenceExportAccess,
}: TasksPageClientProps) {
  const t = useTranslations('tasks');
  const tNav = useTranslations('navigation');
  const [isCreateSheetOpen, setIsCreateSheetOpen] = useState(false);
  const [isDownloadingAll, setIsDownloadingAll] = useState(false);
  const [includeRawJson, setIncludeRawJson] = useState(false);
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);

  const handleDownloadAllEvidence = async () => {
    setIsDownloadingAll(true);
    try {
      await downloadAllEvidenceZip({
        organizationId: orgId,
        organizationName: organizationName ?? undefined,
        includeJson: includeRawJson,
      });
      toast.success(t('evidencePackageDownloaded'));
      setIsPopoverOpen(false);
    } catch (err) {
      if (err instanceof EvidenceEmptyError) {
        toast.info(t('noEvidenceToExport'));
      } else if (err instanceof EvidenceQueuedError) {
        // Not a failure: the export is being built and will arrive by email.
        toast.info(err.message);
        setIsPopoverOpen(false);
      } else {
        toast.error(t('failedToDownloadEvidence'));
        console.error('Evidence download error:', err);
      }
    } finally {
      setIsDownloadingAll(false);
    }
  };

  return (
    <PageLayout
      header={
        <PageHeader
          title={tNav('evidence')}
          actions={
            <div className="flex items-center gap-2">
              {hasEvidenceExportAccess && (
                <Popover open={isPopoverOpen} onOpenChange={setIsPopoverOpen}>
                  <PopoverTrigger className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground h-7 px-2 cursor-pointer">
                    {t('exportAllEvidence')}
                  </PopoverTrigger>
                  <PopoverContent align="end" side="bottom" sideOffset={8}>
                    <div className="flex flex-col gap-0.5 mb-3">
                      <p className="text-sm font-medium">{t('exportOptions')}</p>
                      <p className="text-sm text-muted-foreground">{t('downloadAllTaskEvidenceAsZip')}</p>
                    </div>
                    <div className="flex items-center justify-between gap-3 py-1">
                      <span className="text-sm">{t('includeRawJsonFiles')}</span>
                      <Switch
                        checked={includeRawJson}
                        onCheckedChange={(checked) => setIncludeRawJson(checked)}
                      />
                    </div>
                    <Button
                      onClick={handleDownloadAllEvidence}
                      disabled={isDownloadingAll}
                      className="w-full"
                    >
                      <ArrowDown className="mr-2" />
                      {isDownloadingAll ? t('preparing') : t('export')}
                    </Button>
                  </PopoverContent>
                </Popover>
              )}
              <Button onClick={() => setIsCreateSheetOpen(true)}>
                <Add className="mr-2" />
                {t('createEvidence')}
              </Button>
            </div>
          }
        />
      }
      padding="default"
    >
      <TaskList
        tasks={tasks}
        members={members}
        controls={controls}
        frameworks={frameworks}
        controlFrameworks={controlFrameworks}
        activeTab={activeTab}
      />
      <CreateTaskSheet
        members={members}
        controls={controls}
        open={isCreateSheetOpen}
        onOpenChange={setIsCreateSheetOpen}
      />
    </PageLayout>
  );
}
