/**
 * Deterministic substitution of template placeholders, before any model call.
 *
 * Our policy templates carry 1,307 `{{...}}` tokens across 168 of 201 seed
 * rows, inherited from the fork. Until this file existed, nothing in the
 * pipeline resolved them: `apps/app/src/trigger/lib/prompts.ts` asked the model
 * in English to do it, and billed the result at Opus output rates.
 *
 * That failed. Measured against production on 2026-08-27:
 *
 *   total  any_marker  conditional_left  literal_company
 *    1286         521               194              512
 *
 * 40 percent of policies shipped with raw markers, and 62 published documents
 * still read "{{COMPANY}} shall …". The conditional blocks were worse: the
 * prompt's placeholder legend covered the value tokens only and said nothing
 * about `{{#if soc2}} … {{/if}}`, so the model was handed control flow with no
 * rule and left 194 policies carrying it.
 *
 * Substitution is a lookup, not judgement. It belongs in code.
 *
 * Ported from `trycompai/comp@main:.../process-policy-template.ts` with two
 * deliberate changes, both noted at their definitions.
 */

type JsonNode = Record<string, unknown>;

/**
 * Maps a placeholder to the knowledge-base question whose *answer* fills it.
 *
 * `contextHub` is a flat transcript: a question on one line, its answer on the
 * next. So the match is on the question and the value is the following line.
 *
 * Our corpus uses eight of these. `SOFTWARE` and `COMPANYINFO` appear only in
 * upstream templates today, and are kept so an edited or re-imported template
 * does not silently regress to `N/A`.
 */
const PLACEHOLDER_QUESTIONS: Array<[string, RegExp]> = [
  ['COMPANYINFO', /describe your company/i],
  ['INDUSTRY', /what industry/i],
  ['EMPLOYEES', /how many employees/i],
  ['DEVICES', /what devices/i],
  ['SOFTWARE', /what software/i],
  ['LOCATION', /how does your team work/i],
  ['CRITICAL', /where do you host/i],
  ['DATA', /what type(s)? of data/i],
  ['GEO', /where is your data/i],
];

/**
 * Maps a `{{#if flag}}` name to a test against the org's framework names.
 *
 * ⚠️ Divergence from upstream. Their matcher list has no `nen7510` entry, yet
 * their corpus contains `{{#if nen7510}}`. The flag is therefore always false
 * there and the block is always dropped, including for Dutch healthcare
 * customers who hold exactly that framework. We ship NEN 7510 as a framework,
 * so the entry is added here.
 *
 * Only five flags appear in our corpus today (soc2, hipaa, gdpr, nen7510, pci).
 * The rest are carried so an imported template resolves rather than vanishes.
 */
const FRAMEWORK_MATCHERS: Array<[string, (name: string) => boolean]> = [
  ['soc2', (n) => /soc\s*2/.test(n)],
  ['hipaa', (n) => n.includes('hipaa')],
  ['gdpr', (n) => n.includes('gdpr')],
  ['nen7510', (n) => /nen\s*7510/.test(n)],
  ['pci', (n) => n.includes('pci')],
  ['iso27001', (n) => /iso\s*27001/.test(n)],
  ['iso42001', (n) => /iso\s*42001/.test(n)],
  ['iso9001', (n) => /iso\s*9001/.test(n)],
  ['nist', (n) => n.includes('nist')],
  ['nis2', (n) => /nis\s*2/.test(n)],
  ['dora', (n) => n.includes('dora')],
  ['euaiact', (n) => n.includes('ai act')],
  ['cra', (n) => n.includes('cyber resilience')],
  ['marisk', (n) => n.includes('marisk')],
  ['csrd', (n) => n.includes('csrd')],
  ['pipeda', (n) => n.includes('pipeda')],
  ['ccpa', (n) => n.includes('ccpa')],
];

/** Placeholder value when the knowledge base has no answer. Never invent one. */
export const UNRESOLVED = 'N/A';

export function buildVariables({
  companyName,
  contextHub,
}: {
  companyName: string;
  contextHub: string;
}): Record<string, string> {
  const vars: Record<string, string> = { COMPANY: companyName };
  const lines = contextHub.split('\n');

  for (let i = 0; i < lines.length - 1; i++) {
    for (const [key, pattern] of PLACEHOLDER_QUESTIONS) {
      if (!vars[key] && pattern.test(lines[i] ?? '')) {
        vars[key] = (lines[i + 1] ?? '').trim() || UNRESOLVED;
      }
    }
  }

  return vars;
}

export function buildFlags(frameworks: Array<{ name: string }>): Record<string, boolean> {
  const flags: Record<string, boolean> = {};
  const names = frameworks.map((f) => (f.name ?? '').toLowerCase());
  for (const [flag, test] of FRAMEWORK_MATCHERS) {
    flags[flag] = names.some(test);
  }
  return flags;
}

function extractText(node: JsonNode): string {
  if (typeof node.text === 'string') return node.text;
  if (Array.isArray(node.content)) {
    return (node.content as JsonNode[]).map(extractText).join('');
  }
  return '';
}

function replacePlaceholdersInText(text: string, vars: Record<string, string>): string {
  // Only ALLCAPS names, so a stray `{{#if x}}` never matches here.
  return text.replace(
    /\{\{([A-Z][A-Z0-9_]*)\}\}/g,
    (_match, key: string) => vars[key] ?? UNRESOLVED,
  );
}

/** Resolves a `{{#if flag}}…{{/if}}` that opens and closes inside one string. */
function processInlineConditionals(text: string, flags: Record<string, boolean>): string {
  return text.replace(
    /\{\{#if\s+(\w+)\}\}([\s\S]*?)\{\{\/if\}\}/g,
    (_match, flag: string, inner: string) => (flags[flag] ? inner : ''),
  );
}

function processTextNode(
  node: JsonNode,
  vars: Record<string, string>,
  flags: Record<string, boolean>,
): JsonNode | null {
  if (typeof node.text !== 'string') return node;

  let text = node.text;
  text = processInlineConditionals(text, flags);
  text = replacePlaceholdersInText(text, vars);

  // TipTap rejects a text node with an empty string, so drop the node.
  if (!text) return null;
  return { ...node, text };
}

function processNode(
  node: JsonNode,
  vars: Record<string, string>,
  flags: Record<string, boolean>,
): JsonNode | null {
  if (node.type === 'text') return processTextNode(node, vars, flags);
  if (!Array.isArray(node.content)) return node;

  const processed = processContentArray(node.content as JsonNode[], vars, flags);
  // An emptied paragraph is removed; an emptied document is still a document.
  if (processed.length === 0 && node.type !== 'document') return null;

  return { ...node, content: processed };
}

/**
 * Walks a TipTap content array and resolves both forms of conditional.
 *
 * The hard case is a block whose `{{#if}}` and `{{/if}}` sit in *different*
 * sibling nodes, which is what a template author produces by putting the marker
 * on its own line. Those cannot be handled by a regex over one string, so this
 * tracks nesting depth across siblings and drops everything inside a false
 * branch. Fully deterministic. No model call.
 */
export function processContentArray(
  nodes: JsonNode[],
  vars: Record<string, string>,
  flags: Record<string, boolean>,
): JsonNode[] {
  const result: JsonNode[] = [];
  // Depth of *false* branches we are currently inside. Above zero means skip.
  let skipDepth = 0;
  // Depth of true branches, tracked so their `{{/if}}` does not close a false one.
  let keepDepth = 0;

  for (const node of nodes) {
    const text = extractText(node);
    const openMatch = text.match(/\{\{#if\s+(\w+)\}\}/);
    const hasClose = text.includes('{{/if}}');
    const selfContained = openMatch && hasClose;

    if (selfContained) {
      // Opens and closes in the same node: the inline regex handles it.
      if (skipDepth === 0) {
        const processed = processNode(node, vars, flags);
        if (processed) result.push(processed);
      }
      continue;
    }

    if (openMatch) {
      const flag = openMatch[1] ?? '';
      if (skipDepth > 0) {
        skipDepth++; // already skipping; this nested block is skipped too
      } else if (flags[flag]) {
        keepDepth++;
      } else {
        skipDepth++;
      }
      // The marker line itself never renders. If it carried other text, keep
      // that text minus the marker.
      const remainder = text.replace(/\{\{#if\s+\w+\}\}/g, '').trim();
      if (skipDepth === 0 && remainder) {
        const processed = processNode(stripMarkers(node), vars, flags);
        if (processed) result.push(processed);
      }
      continue;
    }

    if (hasClose) {
      if (skipDepth > 0) skipDepth--;
      else if (keepDepth > 0) keepDepth--;
      const remainder = text.replace(/\{\{\/if\}\}/g, '').trim();
      if (skipDepth === 0 && remainder) {
        const processed = processNode(stripMarkers(node), vars, flags);
        if (processed) result.push(processed);
      }
      continue;
    }

    if (skipDepth > 0) continue;

    const processed = processNode(node, vars, flags);
    if (processed) result.push(processed);
  }

  return result;
}

/** Removes `{{#if x}}` and `{{/if}}` text, keeping everything else in the node. */
function stripMarkers(node: JsonNode): JsonNode {
  if (typeof node.text === 'string') {
    return {
      ...node,
      text: node.text.replace(/\{\{#if\s+\w+\}\}|\{\{\/if\}\}/g, '').trim(),
    };
  }
  if (Array.isArray(node.content)) {
    return { ...node, content: (node.content as JsonNode[]).map(stripMarkers) };
  }
  return node;
}

/**
 * Resolves every placeholder and conditional in a policy template.
 *
 * Returns the substituted content. The caller hands this to the model instead
 * of the raw template, so the model never sees a `{{` and cannot be blamed for
 * one that survives.
 */
export function processTemplate({
  content,
  companyName,
  contextHub,
  frameworks,
}: {
  content: JsonNode[];
  companyName: string;
  contextHub: string;
  frameworks: Array<{ name: string }>;
}): JsonNode[] {
  const vars = buildVariables({ companyName, contextHub });
  const flags = buildFlags(frameworks);
  return processContentArray(content, vars, flags);
}

/** True when any `{{` marker survives. Used as a post-condition, not a fix. */
export function hasUnresolvedMarkers(content: unknown): boolean {
  return JSON.stringify(content ?? null).includes('{{');
}
