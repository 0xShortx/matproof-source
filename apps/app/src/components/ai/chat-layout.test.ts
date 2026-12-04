import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Guards the assistant's height chain.
 *
 * Reported from production 2026-08-05: after the first message the input sat
 * below the bottom of the window and a second message could not be sent. The
 * scroll area was pinned to `h-[calc(100vh-100px)]`, assuming the chat owned the
 * viewport. It does not — it renders inside a Sheet on desktop (md:p-4 outside,
 * p-6 inside) and a Drawer on mobile, with a header above and the input plus the
 * Art. 50 disclosure below. That chrome exceeds 100px, so the scroll area
 * overflowed and pushed the input off-screen.
 *
 * These assertions read source rather than render, deliberately. Reproducing the
 * bug through a render test would need a real layout engine — jsdom computes no
 * geometry, so a jsdom test would pass just as happily with the broken value.
 * The invariant that actually matters is structural: fill the space you are
 * given, never assume how much there is.
 */
/**
 * Comments are stripped before matching. Both components explain the old broken
 * value in prose, so a naive search finds `h-[calc(100vh-100px)]` inside the very
 * comment describing why it is gone — the first version of this test failed for
 * exactly that reason. Assert on the code, not on the story about the code.
 */
function code(path: string): string {
  return readFileSync(path, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

const chatSource = code(join(__dirname, 'chat.tsx'));
const sheetSource = code(join(__dirname, '..', 'sheets', 'assistant-sheet.tsx'));
const panelSource = code(
  join(
    __dirname,
    '..',
    '..',
    '..',
    '..',
    '..',
    'packages',
    'design-system',
    'src',
    'components',
    'molecules',
    'ai-chat.tsx',
  ),
);

describe('assistant layout invariants', () => {
  it('does not pin the message area to a viewport-derived height', () => {
    expect(chatSource).not.toMatch(/h-\[calc\(100vh/);
    expect(chatSource).not.toMatch(/h-\[calc\(100dvh/);
  });

  it('lets the message area take the leftover space instead', () => {
    expect(chatSource).toMatch(/flex-1/);
    // min-h-0 is load-bearing: a flex child defaults to min-height:auto and
    // refuses to shrink below its content, which reintroduces the overflow once
    // the conversation grows.
    expect(chatSource).toMatch(/min-h-0/);
  });

  it('keeps the parent a full-height flex column, or flex-1 has nothing to fill', () => {
    expect(chatSource).toMatch(/flex\s+h-full\s+flex-col/);
  });

  /**
   * Reported from the PoC 2026-09: "the chat disappears on every further click,
   * which makes the menus hard to use". The panel rendered a backdrop at
   * `fixed inset-0` with `onClick={handleClose}`, so while it was open every
   * click in the application hit the backdrop instead of the element beneath
   * it — the panel closed and the menu item was never opened. The panel is a
   * dock, not a modal: Escape, its own button and the navbar trigger close it.
   */
  it('never lets the backdrop swallow clicks meant for the app', () => {
    const backdrop = panelSource.slice(
      panelSource.indexOf('data-slot="ai-chat-backdrop"'),
      panelSource.indexOf('data-slot="ai-chat-panel"'),
    );
    expect(backdrop).not.toMatch(/onClick/);
    expect(backdrop).toMatch(/pointer-events-none/);
  });

  it('offers a wide mode, so a long answer does not need browser zoom', () => {
    expect(panelSource).toMatch(/max-w-3xl/);
  });

  it('shows the scrollbar without waiting for a hover', () => {
    expect(chatSource).toMatch(/type="always"/);
  });

  it('gives the mobile drawer a definite height', () => {
    // DrawerContent is h-auto, so without this the chat's h-full resolves against
    // nothing, flex-1 collapses to zero, and the drawer renders as a sliver —
    // a worse regression than the bug being fixed. dvh, not vh, so mobile browser
    // chrome cannot push the input out of reach.
    expect(sheetSource).toMatch(/DrawerContent[^>]*className="[^"]*h-\[\d+dvh\]/);
  });
});
