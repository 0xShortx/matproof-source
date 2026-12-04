'use client';

import type { Control, FrameworkEditorRequirement, Policy, RequirementMap, Task } from '@db';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@matproof/ui';
import { MoreVertical, Pencil, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRouter, useParams } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { useDeleteCustomRequirement } from '@/hooks/use-delete-custom-requirement';
import { EditCustomRequirementSheet } from '../../../components/EditCustomRequirementSheet';
import { RequirementControlsTable } from './table/RequirementControlsTable';
import {
  LinkExistingControlSheet,
  type LinkableControl,
} from './LinkExistingControlSheet';

interface RequirementControlsProps {
  requirement: FrameworkEditorRequirement;
  tasks: (Task & { controls: Control[] })[];
  relatedControls: (RequirementMap & { control: Control & { policies: Policy[] } })[];
  frameworkInstanceId: string;
  requirementKey: string;
  isCustomFramework: boolean;
  linkableControls: LinkableControl[];
}

export function RequirementControls({
  requirement,
  tasks,
  relatedControls,
  frameworkInstanceId,
  requirementKey,
  isCustomFramework,
  linkableControls,
}: RequirementControlsProps) {
  const tEdit = useTranslations('frameworks.editRequirement');
  const router = useRouter();
  const params = useParams<{ orgId: string }>();
  const [editSheetOpen, setEditSheetOpen] = useState(false);
  const isOrgOwnedRequirement =
    isCustomFramework && requirement.organizationId !== null;
  const { remove: deleteRequirement, isDeleting } = useDeleteCustomRequirement(
    frameworkInstanceId,
    requirementKey,
  );

  async function handleDeleteRequirement() {
    try {
      await deleteRequirement();
      toast.success(tEdit('deleted'));
      // Navigate back to the framework detail page (requirement no longer exists)
      if (params?.orgId) {
        router.push(`/${params.orgId}/frameworks/${frameworkInstanceId}`);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : tEdit('deleteFailed'));
    }
  }

  const severityStyles: Record<string, string> = {
    critical: 'bg-destructive/15 text-destructive font-semibold',
    high: 'bg-destructive/10 text-destructive',
    medium: 'bg-warning/10 text-warning-foreground',
    low: 'bg-primary/10 text-primary',
  };

  const hasMetadata = requirement.severity || requirement.module || requirement.enforcementDate || (requirement.tags && requirement.tags.length > 0);

  return (
    <div className="space-y-6">
      {/* Requirement Header */}
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-4">
          <h1 className="text-xl font-semibold">{requirement.name}</h1>
          <div className="flex items-center gap-2">
            {requirement.severity && (
              <span
                className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${severityStyles[requirement.severity] ?? 'bg-muted text-muted-foreground'}`}
              >
                {requirement.severity}
              </span>
            )}
            {isOrgOwnedRequirement && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="sm" variant="ghost">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => setEditSheetOpen(true)}>
                    <Pencil className="mr-2 h-4 w-4" />
                    {tEdit('editAction')}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={handleDeleteRequirement}
                    disabled={isDeleting}
                    className="text-destructive focus:text-destructive"
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    {isDeleting ? tEdit('deleting') : tEdit('deleteAction')}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
        {isOrgOwnedRequirement && (
          <EditCustomRequirementSheet
            frameworkInstanceId={frameworkInstanceId}
            requirementKey={requirementKey}
            current={{
              name: requirement.name,
              identifier: requirement.identifier ?? '',
              description: requirement.description ?? '',
            }}
            open={editSheetOpen}
            onOpenChange={setEditSheetOpen}
          />
        )}
        {requirement.identifier && (
          <p className="text-xs font-medium text-muted-foreground">{requirement.identifier}</p>
        )}
        {requirement.description && (
          // max-w-prose caps the measure at a readable line length. Without it
          // the paragraph stretches the full viewport, which is how a long
          // Grundschutz++ requirement ends up as one unbroken line on a wide
          // display. break-words keeps unhyphenated German compounds from
          // pushing the layout wider than its container.
          <p className="text-muted-foreground text-sm leading-relaxed max-w-prose break-words">
            {requirement.description}
          </p>
        )}
      </div>

      {/* Metadata */}
      {hasMetadata && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-muted/30 px-4 py-3 text-sm">
          {requirement.module && (
            <div className="flex items-center gap-1.5">
              <span className="font-medium text-muted-foreground">Module:</span>
              <span>{requirement.module}</span>
            </div>
          )}
          {requirement.enforcementDate && (
            <div className="flex items-center gap-1.5">
              <span className="font-medium text-muted-foreground">Enforcement:</span>
              <span>
                {new Date(requirement.enforcementDate).toLocaleDateString('en-GB', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </span>
            </div>
          )}
          {requirement.tags && requirement.tags.length > 0 && (
            <div className="flex items-center gap-1.5">
              <span className="font-medium text-muted-foreground">Tags:</span>
              <div className="flex flex-wrap gap-1">
                {requirement.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center rounded-md bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Controls Section */}
      <div className="space-y-4">
        <div className="border-muted flex items-center justify-between border-b pb-3">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-medium">Controls</h2>
            <span className="text-muted-foreground bg-muted/50 rounded-xs px-2 py-1 text-xs tabular-nums">
              {relatedControls.length}
            </span>
          </div>
          {isCustomFramework && (
            <LinkExistingControlSheet
              frameworkInstanceId={frameworkInstanceId}
              requirementKey={requirementKey}
              linkableControls={linkableControls}
            />
          )}
        </div>

        <RequirementControlsTable
          controls={relatedControls.map((control) => control.control)}
          tasks={tasks}
          isCustomFramework={isCustomFramework}
          frameworkInstanceId={frameworkInstanceId}
          requirementKey={requirementKey}
        />
      </div>
    </div>
  );
}
