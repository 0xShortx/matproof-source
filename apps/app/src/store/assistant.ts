import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * Whether the assistant panel is open.
 *
 * This used to live in the URL (`?assistant=true` via nuqs). A query parameter
 * belongs to one URL, so the panel closed itself on the next click of any
 * navigation link: a customer who asked the assistant a question and then
 * opened the page it was about lost the answer and the question. Nothing in the
 * app links to `?assistant=true`, so the parameter bought nothing in exchange.
 *
 * Persisted, so the panel is still there after a reload — the "keep it visible"
 * half of the same report.
 */
interface AssistantState {
  isOpen: boolean;
  setOpen: (isOpen: boolean) => void;
  toggle: () => void;
}

export const useAssistantStore = create<AssistantState>()(
  persist(
    (set) => ({
      isOpen: false,
      setOpen: (isOpen) => set({ isOpen }),
      toggle: () => set((state) => ({ isOpen: !state.isOpen })),
    }),
    {
      name: 'matproof.assistant',
      // The server renders with isOpen=false and localStorage is read after
      // hydration. Persisting anything else would widen that mismatch for no
      // gain — the conversation itself is server-side, in Redis.
      partialize: (state) => ({ isOpen: state.isOpen }),
    },
  ),
);
