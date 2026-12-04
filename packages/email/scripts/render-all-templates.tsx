/**
 * Render every React Email template in packages/email/emails with the current
 * runtime and report which fail.
 *
 *   NODE_ENV=production bun scripts/render-all-templates.tsx
 *
 * Renders through @react-email/render, the same path Resend's `react` option
 * uses in lib/resend.ts. NODE_ENV=production matters: only the production
 * react-dom server builds contain the `else a: if (...)` labelled statement
 * that Bun 1.2.x/1.3.x cannot parse. Run it with the API image's Bun
 * (oven/bun:1.2.8) to reproduce prod; apps/api/scripts/patch-react-dom-for-bun.mjs
 * is the fix.
 * Templates get their PreviewProps when defined, else {}; templates that need
 * props and crash on {} are reported as "props" failures, not runtime failures.
 */
import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createElement } from 'react';
import { render } from '@react-email/render';

const root = join(import.meta.dir, '..', 'emails');

function listTemplates(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return listTemplates(full);
    return name.endsWith('.tsx') ? [full] : [];
  });
}

async function renderOne(node: React.ReactElement): Promise<string> {
  return render(node);
}

const results: Array<{ file: string; ok: boolean; kind?: string; error?: string }> = [];
for (const file of listTemplates(root)) {
  const rel = relative(root, file);
  try {
    const mod = await import(file);
    const Component =
      mod.default ??
      Object.values(mod).find((v) => typeof v === 'function' && /Email$/.test((v as Function).name));
    if (typeof Component !== 'function') {
      results.push({ file: rel, ok: false, kind: 'no-component' });
      continue;
    }
    const props = (Component as { PreviewProps?: object }).PreviewProps ?? {};
    const html = await renderOne(createElement(Component as React.FC, props));
    results.push({ file: rel, ok: html.includes('<html') });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    const kind = /Unexpected keyword|Cannot find scope for the label|SyntaxError/.test(msg)
      ? 'runtime-parse'
      : 'props';
    results.push({ file: rel, ok: false, kind, error: msg.split('\n')[0]?.slice(0, 120) });
  }
}

for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.file}${r.ok ? '' : `  [${r.kind}] ${r.error ?? ''}`}`);
}
const failed = results.filter((r) => !r.ok);
console.log(
  `\nBun ${Bun.version} | NODE_ENV=${process.env.NODE_ENV ?? ''} | ${results.length - failed.length}/${results.length} pass, ` +
    `${failed.filter((r) => r.kind === 'runtime-parse').length} runtime-parse failures, ` +
    `${failed.filter((r) => r.kind === 'props').length} props failures`,
);
process.exit(failed.some((r) => r.kind === 'runtime-parse') ? 1 : 0);
