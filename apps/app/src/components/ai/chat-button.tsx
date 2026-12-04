'use client';

import { Button } from '@matproof/ui/button';
import { useAssistantStore } from '@/store/assistant';

export function AssistantButton() {
  const setOpen = useAssistantStore((state) => state.setOpen);

  return (
    <Button variant="ghost" size="default" onClick={() => setOpen(true)}>
      <span className="truncate">Ask a question...</span>
    </Button>
  );
}
