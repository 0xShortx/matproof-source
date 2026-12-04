'use client';

import { useApiSWR } from '@/hooks/use-api-swr';
import { Button } from '@matproof/ui/button';
import { Badge } from '@matproof/ui/badge';
import { Loader2, Plus, Shield, ShieldCheck } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useState } from 'react';
import { CreateCorrectiveActionSheet } from '@/app/[locale]/(app)/[orgId]/corrective-actions/components/CreateCorrectiveActionSheet';

interface CorrectiveAction {
  id: string;
  title: string;
  status: string;
  priority: string;
  plannedAction: string;
  dueDate?: string | null;
  completedAt?: string | null;
  verifiedAt?: string | null;
  verificationNote?: string | null;
  createdAt: string;
  assignee?: { user?: { name?: string; email?: string } } | null;
  verifiedBy?: { user?: { name?: string; email?: string } } | null;
}

interface CorrectiveActionsPanelProps {
  findingId: string;
  isAuditor: boolean;
  canCreate: boolean;
}

const statusColors: Record<string, string> = {
  draft: 'bg-muted text-muted-foreground',
  open: 'bg-secondary text-secondary-foreground',
  in_progress: 'bg-warning/10 text-warning-foreground',
  pending_verification: 'bg-primary/10 text-primary',
  verified: 'bg-primary/10 text-primary',
  closed: 'bg-muted text-muted-foreground',
};

const priorityColors: Record<string, string> = {
  urgent: 'bg-destructive/15 text-destructive font-semibold',
  high: 'bg-destructive/10 text-destructive',
  medium: 'bg-warning/10 text-warning-foreground',
  low: 'bg-primary/10 text-primary',
};

export function CorrectiveActionsPanel({
  findingId,
  isAuditor,
  canCreate,
}: CorrectiveActionsPanelProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const { data, isLoading, mutate } = useApiSWR<CorrectiveAction[]>(
    `/v1/corrective-actions?findingId=${findingId}`,
  );

  const caps = data?.data || [];

  return (
    <div className="mt-3 border-t pt-3">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <Shield className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-xs font-medium text-muted-foreground">
            Corrective Actions ({caps.length})
          </span>
        </div>
        {canCreate && (
          <Button
            variant="ghost"
            size="sm"
            className="h-6 text-xs"
            onClick={() => setCreateOpen(true)}
          >
            <Plus className="h-3 w-3 mr-1" />
            Add CAP
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-3">
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        </div>
      ) : caps.length === 0 ? (
        <p className="text-xs text-muted-foreground py-1">
          No corrective actions linked to this finding
        </p>
      ) : (
        <div className="space-y-1.5">
          {caps.map((cap) => (
            <div
              key={cap.id}
              className="rounded-md border bg-muted/30 p-2.5 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-foreground truncate">{cap.title}</p>
                  <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                    <span
                      className={`inline-flex rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                        statusColors[cap.status] || statusColors.draft
                      }`}
                    >
                      {cap.status?.replace(/_/g, ' ')}
                    </span>
                    <span
                      className={`inline-flex rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                        priorityColors[cap.priority] || priorityColors.medium
                      }`}
                    >
                      {cap.priority}
                    </span>
                    {cap.assignee?.user && (
                      <span className="text-muted-foreground">
                        {cap.assignee.user.name || cap.assignee.user.email}
                      </span>
                    )}
                    {cap.dueDate && (
                      <span className="text-muted-foreground">
                        Due {new Date(cap.dueDate).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                  {cap.verifiedAt && cap.verifiedBy?.user && (
                    <div className="flex items-center gap-1 mt-1.5 text-primary">
                      <ShieldCheck className="h-3 w-3" />
                      <span>
                        Verified by {cap.verifiedBy.user.name || cap.verifiedBy.user.email}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <CreateCorrectiveActionSheet
        findingId={findingId}
        open={createOpen}
        onOpenChange={(open) => {
          setCreateOpen(open);
          if (!open) mutate();
        }}
      />
    </div>
  );
}
