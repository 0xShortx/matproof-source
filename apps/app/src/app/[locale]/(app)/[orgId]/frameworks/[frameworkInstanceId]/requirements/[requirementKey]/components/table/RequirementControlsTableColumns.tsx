'use client';

import { StatusIndicator } from '@/components/status-indicator';
import { isPolicyCompleted } from '@/lib/control-compliance';
import { useUnlinkControlFromRequirement } from '@/hooks/use-unlink-control-from-requirement';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@matproof/ui';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@matproof/ui/tooltip';
import type { Control, Policy, Task } from '@db';
import type { ColumnDef } from '@tanstack/react-table';
import { Link as LinkIcon, MoreVertical } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { getControlStatus } from '../../../../../lib/utils';

export type OrganizationControlType = Control & {
  policies: Policy[];
};

function UnlinkControlAction({
  controlId,
  controlName,
  frameworkInstanceId,
  requirementKey,
}: {
  controlId: string;
  controlName: string;
  frameworkInstanceId: string;
  requirementKey: string;
}) {
  const t = useTranslations('frameworks.unlinkControl');
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { unlink, isUnlinking } = useUnlinkControlFromRequirement(
    frameworkInstanceId,
    requirementKey,
  );

  async function handleUnlink() {
    try {
      await unlink(controlId);
      toast.success(t('success'));
      setConfirmOpen(false);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('failed'));
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            size="sm"
            variant="ghost"
            onClick={(e) => e.stopPropagation()}
            aria-label={t('actionsLabel')}
          >
            <MoreVertical className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
          <DropdownMenuItem
            onSelect={(e) => {
              e.preventDefault();
              setConfirmOpen(true);
            }}
            className="text-destructive focus:text-destructive"
          >
            <LinkIcon className="mr-2 h-4 w-4" />
            {t('action')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent onClick={(e) => e.stopPropagation()}>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('confirmTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('confirmDescription', { name: controlName })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isUnlinking}>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleUnlink}
              disabled={isUnlinking}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isUnlinking ? t('unlinking') : t('confirmAction')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export function RequirementControlsTableColumns({
  tasks,
  isCustomFramework,
  frameworkInstanceId,
  requirementKey,
}: {
  tasks: (Task & { controls: Control[] })[];
  isCustomFramework: boolean;
  frameworkInstanceId: string;
  requirementKey: string;
}): ColumnDef<OrganizationControlType>[] {
  const { orgId } = useParams<{ orgId: string }>();

  const columns: ColumnDef<OrganizationControlType>[] = [
    {
      id: 'name',
      accessorKey: 'name',
      header: 'Control',
      cell: ({ row }) => {
        return (
          <div className="flex w-[300px] flex-col">
            <Link href={`/${orgId}/controls/${row.original.id}`} className="flex flex-col">
              <span className="truncate font-medium">{row.original.name}</span>
            </Link>
          </div>
        );
      },
    },
    {
      id: 'status',
      accessorKey: 'policies',
      header: 'Status',
      cell: ({ row }) => {
        const controlData = row.original;
        const policies = controlData.policies || [];

        const status = getControlStatus(policies, tasks, controlData.id);

        const totalPolicies = policies.length;
        const completedPolicies = policies.filter(isPolicyCompleted).length;

        return (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="w-[200px]">
                  <StatusIndicator status={status} />
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <div className="text-sm">
                  <p>Progress: {Math.round((completedPolicies / totalPolicies) * 100) || 0}%</p>
                  <p>
                    Completed: {completedPolicies}/{totalPolicies} policies
                  </p>
                </div>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        );
      },
    },
  ];

  if (isCustomFramework) {
    columns.push({
      id: 'actions',
      header: '',
      cell: ({ row }) => (
        <div className="flex justify-end" onClick={(e) => e.stopPropagation()}>
          <UnlinkControlAction
            controlId={row.original.id}
            controlName={row.original.name}
            frameworkInstanceId={frameworkInstanceId}
            requirementKey={requirementKey}
          />
        </div>
      ),
    });
  }

  return columns;
}
