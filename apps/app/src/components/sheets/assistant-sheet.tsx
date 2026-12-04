'use client';

import { useMediaQuery } from '@matproof/ui/hooks';
import { Sheet, SheetContent } from '@matproof/ui/sheet';

import { Drawer, DrawerContent, DrawerTitle } from '@matproof/ui/drawer';
import '@/styles/editor.css';
import { useAssistantStore } from '@/store/assistant';
import Chat from '../ai/chat';

export function AssistantSheet() {
  const isDesktop = useMediaQuery('(min-width: 768px)');

  // Open state lives in a persisted store, not in the URL. See
  // src/store/assistant.ts: as a query parameter it was dropped by the first
  // navigation, so the panel closed itself whenever the reader clicked
  // anything.
  const isOpen = useAssistantStore((state) => state.isOpen);
  const setIsOpen = useAssistantStore((state) => state.setOpen);

  if (isDesktop) {
    return (
      <Sheet open={isOpen} onOpenChange={setIsOpen}>
        <SheetContent>
          <Chat />
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Drawer open={isOpen} onOpenChange={setIsOpen}>
      <DrawerTitle hidden>Assistant</DrawerTitle>
      {/* An explicit height is required, not cosmetic. DrawerContent is `h-auto`
          (content-driven), so Chat's `h-full` has nothing to resolve against and
          its `flex-1` message area would collapse to zero — the drawer is
          anchored bottom-0, so it would render as a sliver. The desktop Sheet
          does not need this: its inner container is already `h-full`.
          dvh, not vh, so mobile browser chrome doesn't push the input out of
          reach — which is the bug being fixed. */}
      <DrawerContent className="h-[85dvh] p-6">
        <Chat />
      </DrawerContent>
    </Drawer>
  );
}
