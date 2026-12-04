'use client';

import { Button } from '@matproof/ui';
import { useState } from 'react';
import { CreateWorkpaperSheet } from '../../../components/CreateWorkpaperSheet';
import { AddAuditorSheet } from '../../../components/AddAuditorSheet';

interface PlanDetailActionsProps {
  planId: string;
  members: Array<{ id: string; user?: { name?: string; email?: string } }>;
}

export function PlanDetailActions({ planId, members }: PlanDetailActionsProps) {
  const [workpaperOpen, setWorkpaperOpen] = useState(false);
  const [auditorOpen, setAuditorOpen] = useState(false);

  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="sm" onClick={() => setAuditorOpen(true)}>
        Assign Auditor
      </Button>
      <Button size="sm" onClick={() => setWorkpaperOpen(true)}>
        Add Workpaper
      </Button>
      <CreateWorkpaperSheet planId={planId} open={workpaperOpen} onOpenChange={setWorkpaperOpen} />
      <AddAuditorSheet planId={planId} members={members} open={auditorOpen} onOpenChange={setAuditorOpen} />
    </div>
  );
}
