'use client';

import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import type { ComponentProps } from 'react';

type ResizablePanelGroupProps = Omit<ComponentProps<typeof PanelGroup>, 'className'>;

function ResizablePanelGroup({ direction = 'horizontal', ...props }: ResizablePanelGroupProps) {
  return (
    <PanelGroup
      data-slot="resizable-panel-group"
      data-orientation={direction}
      direction={direction}
      className="flex h-full w-full data-[orientation=vertical]:flex-col"
      {...props}
    />
  );
}

type ResizablePanelProps = Omit<ComponentProps<typeof Panel>, 'className'>;

function ResizablePanel({ ...props }: ResizablePanelProps) {
  return <Panel data-slot="resizable-panel" {...props} />;
}

type ResizableHandleProps = Omit<ComponentProps<typeof PanelResizeHandle>, 'className'> & {
  withHandle?: boolean;
};

function ResizableHandle({ withHandle, ...props }: ResizableHandleProps) {
  return (
    <PanelResizeHandle
      data-slot="resizable-handle"
      className="bg-border hover:bg-muted-foreground/20 focus-visible:ring-ring relative flex w-px items-center justify-center transition-colors after:absolute after:inset-y-0 after:left-1/2 after:w-1 after:-translate-x-1/2 focus-visible:ring-1 focus-visible:ring-offset-1 focus-visible:outline-hidden [&[data-orientation=vertical]]:h-px [&[data-orientation=vertical]]:w-full [&[data-orientation=vertical]]:after:left-0 [&[data-orientation=vertical]]:after:h-1 [&[data-orientation=vertical]]:after:w-full [&[data-orientation=vertical]]:after:translate-x-0 [&[data-orientation=vertical]]:after:-translate-y-1/2 [&[data-orientation=vertical]>div]:rotate-90"
      {...props}
    >
      {withHandle && <div className="bg-border z-10 flex h-4 w-1 shrink-0 rounded-full" />}
    </PanelResizeHandle>
  );
}

export { ResizableHandle, ResizablePanel, ResizablePanelGroup };
