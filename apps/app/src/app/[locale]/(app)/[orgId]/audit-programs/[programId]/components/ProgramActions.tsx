'use client';

import { Button } from '@matproof/ui';
import { useState } from 'react';
import { CreateAuditPlanSheet } from './CreateAuditPlanSheet';

export function ProgramActions({ programId }: { programId: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setOpen(true)}>Create Plan</Button>
      <CreateAuditPlanSheet
        programId={programId}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}
