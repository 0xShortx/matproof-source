'use client';

import { StatusIndicator } from '@/components/status-indicator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@matproof/ui/tabs';
import type {
  Control,
  EvidenceLink,
  EvidenceSubmission,
  FrameworkEditorFramework,
  FrameworkEditorRequirement,
  FrameworkInstance,
  Member,
  Policy,
  RequirementMap,
  Task,
  User,
} from '@db';
import { useTranslations } from 'next-intl';
import { useParams } from 'next/navigation';
import { useMemo } from 'react';
import type { ControlProgressResponse } from '../data/getOrganizationControlProgress';
import { EvidenceLinksTable } from './EvidenceLinksTable';
import { LinkEvidenceSheet } from './LinkEvidenceSheet';
import { PoliciesTable } from './PoliciesTable';
import { RequirementsTable } from './RequirementsTable';
import { SingleControlSkeleton } from './SingleControlSkeleton';
import { TasksTable } from './TasksTable';
import { ControlTestsTab } from './ControlTestsTab';
import { ControlOverviewForm } from './ControlOverviewForm';

type EvidenceLinkWithRelations = EvidenceLink & {
  evidenceSubmission: Pick<
    EvidenceSubmission,
    'id' | 'formType' | 'status' | 'submittedAt' | 'category'
  > & {
    submittedBy: Pick<Member, 'id'> & {
      user: Pick<User, 'name' | 'email'>;
    };
  };
  requirementMap:
    | (Pick<RequirementMap, 'id'> & {
        requirement: Pick<FrameworkEditorRequirement, 'id' | 'name' | 'identifier'>;
      })
    | null;
  linkedBy: Pick<Member, 'id'> & {
    user: Pick<User, 'name' | 'email'>;
  };
};

interface SingleControlProps {
  control: Control & {
    requirementsMapped: (RequirementMap & {
      frameworkInstance: FrameworkInstance & {
        framework: FrameworkEditorFramework;
      };
      requirement: FrameworkEditorRequirement;
    })[];
  };
  controlProgress: ControlProgressResponse;
  relatedPolicies: Policy[];
  relatedTasks: Task[];
  evidenceLinks: EvidenceLinkWithRelations[];
  evidenceSubmissions: Pick<EvidenceSubmission, 'id' | 'formType' | 'status' | 'submittedAt'>[];
}

export function SingleControl({
  control,
  controlProgress,
  relatedPolicies,
  relatedTasks,
  evidenceLinks,
  evidenceSubmissions,
}: SingleControlProps) {
  const params = useParams<{ orgId: string; controlId: string }>();
  const t = useTranslations('controls.tabs');
  const orgIdFromParams = params.orgId;
  const controlIdFromParams = params.controlId;

  const progressStatus = useMemo(() => {
    if (!controlProgress) return 'not_started';
    if (controlProgress.total === controlProgress.completed) return 'completed';
    if (controlProgress.completed > 0) return 'in_progress';

    // Check if any task is not "todo" or any policy is not "draft"
    const anyTaskInProgress = relatedTasks.some((task) => task.status !== 'todo');
    const anyPolicyInProgress = relatedPolicies.some((policy) => policy.status !== 'draft');
    if (anyTaskInProgress || anyPolicyInProgress) return 'in_progress';

    return 'not_started';
  }, [controlProgress, relatedPolicies, relatedTasks]);

  if (!control || !controlProgress) {
    return <SingleControlSkeleton />;
  }

  return (
    <div className="space-y-6">
      {/* Tabbed Content */}
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="grid w-full grid-cols-6">
          <TabsTrigger value="overview" className="flex items-center gap-2">
            <span>{t('overview')}</span>
          </TabsTrigger>
          <TabsTrigger value="policies" className="flex items-center gap-2">
            <span>{t('policies')}</span>
            <span className="bg-muted/50 rounded-xs px-1.5 py-0.5 text-xs tabular-nums">
              {relatedPolicies.length}
            </span>
          </TabsTrigger>
          <TabsTrigger value="tasks" className="flex items-center gap-2">
            <span>{t('evidence')}</span>
            <span className="bg-muted/50 rounded-xs px-1.5 py-0.5 text-xs tabular-nums">
              {relatedTasks.length}
            </span>
          </TabsTrigger>
          <TabsTrigger value="evidence" className="flex items-center gap-2">
            <span>{t('submissions')}</span>
            <span className="bg-muted/50 rounded-xs px-1.5 py-0.5 text-xs tabular-nums">
              {evidenceLinks.length}
            </span>
          </TabsTrigger>
          <TabsTrigger value="requirements" className="flex items-center gap-2">
            <span>{t('requirements')}</span>
            <span className="bg-muted/50 rounded-xs px-1.5 py-0.5 text-xs tabular-nums">
              {control.requirementsMapped.length}
            </span>
          </TabsTrigger>
          <TabsTrigger value="tests" className="flex items-center gap-2">
            <span>{t('tests')}</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-0">
          <ControlOverviewForm
            control={{
              id: control.id,
              name: control.name,
              description: control.description,
              lastReviewDate: control.lastReviewDate,
              nextReviewDate: control.nextReviewDate,
            }}
          />
        </TabsContent>

        <TabsContent value="policies" className="space-y-0">
          <PoliciesTable policies={relatedPolicies} orgId={orgIdFromParams} />
        </TabsContent>

        <TabsContent value="tasks" className="space-y-0">
          <TasksTable tasks={relatedTasks} orgId={orgIdFromParams} />
        </TabsContent>

        <TabsContent value="evidence" className="space-y-4">
          <div className="flex justify-end">
            <LinkEvidenceSheet
              controlId={control.id}
              evidenceSubmissions={evidenceSubmissions}
              requirementMaps={control.requirementsMapped.map((rm) => ({
                id: rm.id,
                requirement: {
                  id: rm.requirement.id,
                  name: rm.requirement.name,
                  identifier: rm.requirement.identifier,
                },
              }))}
            />
          </div>
          <EvidenceLinksTable evidenceLinks={evidenceLinks} />
        </TabsContent>

        <TabsContent value="requirements" className="space-y-0">
          <RequirementsTable requirements={control.requirementsMapped} orgId={orgIdFromParams} />
        </TabsContent>

        <TabsContent value="tests" className="space-y-0">
          <ControlTestsTab controlId={controlIdFromParams} orgId={orgIdFromParams} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
