import { aiModel, proseModel, CITATION_GUIDE, assessCompleteness, type AiRouting, STANDARD_ROUTING } from '@matproof/ai';
import { retrieveComplianceContext } from '../../../lib/vector/core/retrieve-compliance-context';
import { resolveAiRouting } from '@matproof/db';
import { FrameworkEditorFramework, FrameworkEditorPolicyTemplate, type Policy } from '@db';
import { db } from '@db/server';
import type { JSONContent } from '@tiptap/react';
import { logger } from '@trigger.dev/sdk';
import { generateObject, NoObjectGeneratedError } from 'ai';
import { z } from 'zod';
import { generatePrompt } from '../../lib/prompts';
import {
  getLocaleInstruction,
  getLocaleName,
  type SupportedLocale,
} from '../../lib/locale-prompts';
import { processTemplate, hasUnresolvedMarkers } from './process-policy-template';
import { decideTailoredWrite, type TailoredWrite, type TailoringSource } from './core-policies';
import {
  policyContentEquals,
  snapshotPolicyOnPublish,
} from '@/actions/policies/lib/snapshot-policy-version';

// Sanitization utilities
const PLACEHOLDER_REGEX = /<<\s*TO\s*REVIEW\s*>>/gi;

function extractText(node: Record<string, unknown>): string {
  const text = node && typeof node['text'] === 'string' ? (node['text'] as string) : '';
  const content = Array.isArray((node as any)?.content)
    ? ((node as any).content as Record<string, unknown>[])
    : null;
  if (content && content.length > 0) {
    return content.map(extractText).join('');
  }
  return text || '';
}

function sanitizeNodePlaceholders(node: Record<string, unknown>): Record<string, unknown> {
  const cloned: Record<string, unknown> = { ...node };
  if (typeof cloned['text'] === 'string') {
    const replaced = (cloned['text'] as string)
      .replace(PLACEHOLDER_REGEX, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    cloned['text'] = replaced;
  }
  const content = Array.isArray((cloned as any).content)
    ? ((cloned as any).content as Record<string, unknown>[])
    : null;
  if (content) {
    (cloned as any).content = content.map(sanitizeNodePlaceholders);
  }
  return cloned;
}

function shouldRemoveAuditorArtifactsHeading(headingText: string): boolean {
  const lower = headingText.trim().toLowerCase();
  // Match variations: artefacts/artifacts and with/without "evidence"
  return lower.includes('auditor') && (lower.includes('artefact') || lower.includes('artifact'));
}

function removeAuditorArtifactsSection(
  content: Record<string, unknown>[],
): Record<string, unknown>[] {
  const result: Record<string, unknown>[] = [];
  let i = 0;
  while (i < content.length) {
    const node = content[i] as Record<string, unknown>;
    const nodeType = typeof node['type'] === 'string' ? (node['type'] as string) : '';
    if (nodeType === 'heading') {
      const headingText = extractText(node);
      if (shouldRemoveAuditorArtifactsHeading(headingText)) {
        // Skip this heading and subsequent nodes until next heading or end
        i += 1;
        while (i < content.length) {
          const nextNode = content[i] as Record<string, unknown>;
          const nextType = typeof nextNode['type'] === 'string' ? (nextNode['type'] as string) : '';
          if (nextType === 'heading') break;
          i += 1;
        }
        continue;
      }
    }
    result.push(sanitizeNodePlaceholders(node));
    i += 1;
  }
  return result;
}

function sanitizeDocument(document: { type: 'document'; content: Record<string, unknown>[] }) {
  const content = Array.isArray(document.content) ? document.content : [];
  const withoutAuditorArtifacts = removeAuditorArtifactsSection(content);
  return {
    type: 'document' as const,
    content: withoutAuditorArtifacts,
  };
}

/**
 * Extract text from a heading node
 */
function extractHeadingText(node: Record<string, unknown>): string {
  const type = typeof node['type'] === 'string' ? (node['type'] as string) : '';
  if (type !== 'heading') return '';
  return extractText(node).trim();
}

/**
 * Get allowed top-level heading titles from the original/template content
 * We consider headings with level 1 or 2 as top-level anchors for section boundaries.
 */
function getAllowedTopLevelHeadings(originalContent: Record<string, unknown>[]): string[] {
  const allowed: string[] = [];
  for (const node of originalContent) {
    const type = typeof node['type'] === 'string' ? (node['type'] as string) : '';
    if (type === 'heading') {
      const level = (node as any)?.attrs?.level;
      if (typeof level === 'number' && level >= 1 && level <= 2) {
        const text = extractHeadingText(node);
        if (text) allowed.push(text.toLowerCase());
      }
    }
  }
  return allowed;
}

/**
 * Remove sections that should not exist (Table of Contents, Mapping sections) and
 * drop any new top-level sections not present in the original/template headings.
 */
function alignToTemplateStructure(
  updated: { type: 'document'; content: Record<string, unknown>[] },
  originalContent: Record<string, unknown>[],
): { type: 'document'; content: Record<string, unknown>[] } {
  const allowedTopHeadings = getAllowedTopLevelHeadings(originalContent);
  if (allowedTopHeadings.length === 0) {
    // Nothing to enforce; return as-is
    return updated;
  }

  const isForbiddenHeading = (headingText: string): boolean => {
    const lower = headingText.toLowerCase();
    if (lower.includes('table of contents')) return true;
    if (lower.includes('mapping') && lower.includes('soc')) return true; // e.g., SOC 2 mappings
    return false;
  };

  const result: Record<string, unknown>[] = [];
  let i = 0;
  const content = Array.isArray(updated.content) ? updated.content : [];

  while (i < content.length) {
    const node = content[i] as Record<string, unknown>;
    const nodeType = typeof node['type'] === 'string' ? (node['type'] as string) : '';

    if (nodeType === 'heading') {
      const level = (node as any)?.attrs?.level;
      const headingText = extractHeadingText(node);

      // Skip forbidden sections entirely
      if (isForbiddenHeading(headingText)) {
        i += 1;
        while (i < content.length) {
          const nextNode = content[i] as Record<string, unknown>;
          const nextType = typeof nextNode['type'] === 'string' ? (nextNode['type'] as string) : '';
          if (nextType === 'heading') break;
          i += 1;
        }
        continue;
      }

      // Enforce allowed top-level headings
      if (typeof level === 'number' && level >= 1 && level <= 2) {
        const normalized = headingText.toLowerCase();
        if (!allowedTopHeadings.includes(normalized)) {
          // Drop this new top-level section and its content until next heading
          i += 1;
          while (i < content.length) {
            const nextNode = content[i] as Record<string, unknown>;
            const nextType =
              typeof nextNode['type'] === 'string' ? (nextNode['type'] as string) : '';
            if (nextType === 'heading') break;
            i += 1;
          }
          continue;
        }
      }
    }

    // Keep node (with placeholder sanitization already applied earlier)
    result.push(node);
    i += 1;
  }

  return { type: 'document', content: result };
}

/**
 * AI reconciliation step: ensure the draft keeps the same top-level section structure
 * as the original template while using the new content where headings match.
 * - Preserve the order and heading levels from the original.
 * - For each top-level heading in the original, use the draft section content if present
 *   (matched by heading text, case-insensitive); otherwise keep the original section content.
 * - Do not introduce new top-level sections, TOC, or mapping sections.
 */
export async function reconcileFormatWithTemplate(
  originalContent: Record<string, unknown>[],
  draft: { type: 'document'; content: Record<string, unknown>[] },
  locale?: SupportedLocale,
  /** Policy content is the canonical confidential case; resolved by the caller. */
  routing: AiRouting = STANDARD_ROUTING,
): Promise<{ type: 'document'; content: Record<string, unknown>[] }> {
  const langNote =
    locale && locale !== 'en'
      ? `\n- LANGUAGE: The DRAFT content may be in ${getLocaleName(locale)}. Preserve the language of the DRAFT content as-is. Do NOT translate content back to English.`
      : '';

  try {
    const { object } = await generateObject({
      model: aiModel('fast', routing),
      system: `You are an expert policy editor.
Given an ORIGINAL policy TipTap JSON and a DRAFT TipTap JSON, produce a FINAL TipTap JSON that:
- Preserves the ORIGINAL top-level section structure (order and presence of titles) and visual presentation of titles.
- VISUAL CONSISTENCY: For each ORIGINAL top-level title, match its visual style in the FINAL exactly:
  - If the ORIGINAL uses a heading, keep the same heading level in the FINAL.
  - If the ORIGINAL uses a bold paragraph as the title, use a bold paragraph for that title in the FINAL (single text node with a bold mark).
  - After each title, ensure at least one paragraph node exists (may be empty if content is not provided).
- CONTENT SELECTION: For each ORIGINAL title, prefer the DRAFT's corresponding section content when the title text matches (case-insensitive). If no matching DRAFT section exists, keep the ORIGINAL section content.
- COMPLETENESS: Include every ORIGINAL top-level title exactly once and in the same order as the ORIGINAL. Do not omit any original section, even if the DRAFT lacks content for it (in that case, keep the ORIGINAL section or include an empty paragraph placeholder under the title).
- PROHIBITIONS: Do not add new top-level sections. Do not include a Table of Contents. Do not add framework mapping sections unless they already exist in the ORIGINAL.
- OUTPUT FORMAT: Valid TipTap JSON with root {"type":"document","content":[...]}.${langNote}`,
      prompt: `ORIGINAL (TipTap JSON):\n${JSON.stringify({ type: 'document', content: originalContent })}\n\nDRAFT (TipTap JSON):\n${JSON.stringify(draft)}\n\nReturn ONLY the FINAL TipTap JSON document with type "document" and a "content" array.
Follow the structure rules above strictly.`,
      schema: z.object({
        type: z.literal('document'),
        content: z.array(z.record(z.string(), z.unknown())),
      }),
    });
    return object;
  } catch (error) {
    logger.error('AI reconcile format step failed; falling back to deterministic alignment', {
      error: error instanceof Error ? error.message : String(error),
    });
    return draft;
  }
}

/**
 * AI format checker: returns whether DRAFT conforms to ORIGINAL's format
 */
export async function aiCheckFormatWithTemplate(
  originalContent: Record<string, unknown>[],
  draft: { type: 'document'; content: Record<string, unknown>[] },
  locale?: SupportedLocale,
  /** Policy content is the canonical confidential case; resolved by the caller. */
  routing: AiRouting = STANDARD_ROUTING,
): Promise<{ isConforming: boolean; reasons: string[] }> {
  const langNote =
    locale && locale !== 'en'
      ? `\n- Note: The DRAFT content may be in ${getLocaleName(locale)}. Section titles may be translated. Match by meaning/position, not exact text.`
      : '';

  try {
    const { object } = await generateObject({
      model: aiModel('balanced', routing),
      system: `You are validating policy layout.
Compare ORIGINAL vs DRAFT (TipTap JSON). Determine if DRAFT conforms to ORIGINAL format:
- Same top-level section titles present and in the same order
- Title visual style matches (heading level vs bold paragraph)
- No new top-level sections added; no Table of Contents; no framework mapping sections if not in ORIGINAL
- After every title there is at least one paragraph node${langNote}
Return JSON { isConforming: boolean, reasons: string[] }.
`,
      prompt: `ORIGINAL:\n${JSON.stringify({ type: 'document', content: originalContent })}\n\nDRAFT:\n${JSON.stringify(draft)}\n\nRespond only with the JSON object.`,
      schema: z.object({
        isConforming: z.boolean(),
        reasons: z.array(z.string()).default([]),
      }),
    });
    return object;
  } catch (error) {
    logger.error('AI format check failed, defaulting to not conforming', {
      error: error instanceof Error ? error.message : String(error),
    });
    return { isConforming: false, reasons: ['checker_failed'] };
  }
}

/**
 * VISUAL LAYOUT ENFORCEMENT
 * Make the draft visually match the template with respect to section title presentation:
 * - If the template uses a heading (level 1/2) for a title, ensure the draft uses the same heading level for that title
 * - If the template uses a bold paragraph as a title, ensure the draft does the same (single text node, bold mark)
 * - After each title, ensure at least one paragraph node exists
 */
function isBoldParagraphTitle(node: Record<string, unknown>): boolean {
  if ((node as any)?.type !== 'paragraph') return false;
  const content = Array.isArray((node as any)?.content) ? ((node as any).content as any[]) : [];
  if (content.length !== 1) return false;
  const t = content[0];
  if (!t || t.type !== 'text' || typeof t.text !== 'string') return false;
  const marks = Array.isArray(t.marks) ? (t.marks as any[]) : [];
  return marks.some((m) => m?.type === 'bold');
}

function toBoldTitleParagraph(text: string): Record<string, unknown> {
  return {
    type: 'paragraph',
    content: [
      {
        type: 'text',
        text,
        marks: [{ type: 'bold' }],
      },
    ],
  } as Record<string, unknown>;
}

type TitlePattern = { kind: 'heading'; level: number } | { kind: 'boldParagraph' };

function getTitlePatternMap(original: Record<string, unknown>[]): Map<string, TitlePattern> {
  const map = new Map<string, TitlePattern>();
  for (const node of original) {
    const type = (node as any)?.type as string;
    if (type === 'heading') {
      const level = (node as any)?.attrs?.level;
      const text = extractHeadingText(node);
      if (text && typeof level === 'number') {
        map.set(text.trim().toLowerCase(), { kind: 'heading', level });
      }
    } else if (isBoldParagraphTitle(node)) {
      const text = extractText(node);
      if (text) {
        map.set(text.trim().toLowerCase(), { kind: 'boldParagraph' });
      }
    }
  }
  return map;
}

export function enforceVisualLayoutWithTemplate(
  original: Record<string, unknown>[],
  draft: { type: 'document'; content: Record<string, unknown>[] },
): { type: 'document'; content: Record<string, unknown>[] } {
  const content = Array.isArray(draft.content) ? draft.content : [];
  const patternMap = getTitlePatternMap(original);
  if (patternMap.size === 0) return draft;

  const out: Record<string, unknown>[] = [];

  for (let i = 0; i < content.length; i += 1) {
    const node = content[i] as Record<string, unknown>;
    const type = (node as any)?.type as string;
    let pushed = false;

    if (type === 'heading' || isBoldParagraphTitle(node)) {
      const titleText = (type === 'heading' ? extractHeadingText(node) : extractText(node)).trim();
      const key = titleText.toLowerCase();
      const pattern = titleText ? patternMap.get(key) : undefined;

      if (pattern) {
        if (pattern.kind === 'heading') {
          out.push({
            type: 'heading',
            attrs: { level: pattern.level },
            content: [{ type: 'text', text: titleText }],
          });
          pushed = true;
        } else if (pattern.kind === 'boldParagraph') {
          out.push(toBoldTitleParagraph(titleText));
          pushed = true;
        }

        if (pushed) {
          // Ensure at least one paragraph follows a title
          const next = content[i + 1] as Record<string, unknown> | undefined;
          const nextType = (next as any)?.type as string | undefined;
          if (!next || nextType === 'heading') {
            out.push({ type: 'paragraph', content: [] });
          }
          continue;
        }
      }
    }

    out.push(node);
  }

  return { type: 'document', content: out };
}

// Types
export type OrganizationData = {
  id: string;
  name: string | null;
  website: string | null;
};

// Use Prisma `Policy` type downstream instead of a local narrow type

export type UpdatePolicyParams = {
  organizationId: string;
  policyId: string;
  contextHub: string;
  frameworks: FrameworkEditorFramework[];
  locale?: SupportedLocale;
  /** Defaults to 'manual' (Regenerate button). The onboarding job passes 'onboarding'. */
  source?: TailoringSource;
};

export type PolicyUpdateResult = {
  policyId: string;
  contextHub: string;
  policyName: string;
  updatedContent: {
    type: 'document';
    content: Record<string, unknown>[];
  };
};

/**
 * Fetches organization and policy data from database
 */
export async function fetchOrganizationAndPolicy(
  organizationId: string,
  policyId: string,
): Promise<{
  organization: OrganizationData;
  policy: Policy;
  policyTemplate: FrameworkEditorPolicyTemplate;
  locale: SupportedLocale;
}> {
  const [organization, policy] = await Promise.all([
    db.organization.findUnique({
      where: { id: organizationId },
      select: { id: true, name: true, website: true, locale: true },
    }),
    db.policy.findUnique({
      where: { id: policyId, organizationId },
    }),
  ]);

  if (!organization) {
    throw new Error(`Organization not found for ${organizationId}`);
  }

  if (!policy) {
    throw new Error(`Policy not found for ${policyId}`);
  }

  if (!policy.policyTemplateId) {
    throw new Error(`Policy template not found for ${policyId}`);
  }

  const policyTemplate = await db.frameworkEditorPolicyTemplate.findUnique({
    where: { id: policy.policyTemplateId },
  });

  if (!policyTemplate) {
    throw new Error(`Policy template not found for ${policy.policyTemplateId}`);
  }

  // Extract locale from org
  const supported: SupportedLocale[] = ['en', 'de', 'fr', 'es', 'nl', 'it'];
  const orgLocale = (organization as any)?.locale;
  const locale: SupportedLocale =
    orgLocale && supported.includes(orgLocale as SupportedLocale)
      ? (orgLocale as SupportedLocale)
      : 'en';

  return { organization, policy, policyTemplate, locale };
}

/**
 * Generates the prompt for policy content generation
 */
export async function generatePolicyPrompt(
  policyTemplate: FrameworkEditorPolicyTemplate,
  contextHub: string,
  organization: OrganizationData,
  frameworks: FrameworkEditorFramework[],
  locale?: SupportedLocale,
): Promise<string> {
  return generatePrompt({
    contextHub,
    policyTemplate,
    companyName: organization.name ?? 'Company',
    companyWebsite: organization.website ?? '',
    frameworks,
    locale,
  });
}

/** Flatten a TipTap document's text nodes to plain text (for the completeness critic). */
function tiptapToText(node: unknown): string {
  if (!node || typeof node !== 'object') return '';
  const n = node as Record<string, unknown>;
  if (n.type === 'text' && typeof n.text === 'string') return n.text;
  const content = Array.isArray(n.content) ? n.content : [];
  return content.map(tiptapToText).join(' ');
}

/**
 * Output ceiling for a generated policy, stated explicitly.
 *
 * @ai-sdk/anthropic derives this from a hardcoded model table when it is not
 * set. That table predates the models we run: it caps unrecognised ids at 4096
 * tokens, which truncates most policies and then fails schema validation. Never
 * rely on the default here, especially when changing STD_PROSE_MODEL.
 */
const POLICY_MAX_OUTPUT_TOKENS = 32_000;

/**
 * Bounded-depth TipTap subset, shaped to satisfy Anthropic's native structured
 * outputs. Every constraint here was forced by the API, verified against
 * claude-opus-4-8 on 2026-08-07 — do not "tidy" any of it without re-testing:
 *
 *  - No recursion. Nesting is spelled out (doc > list > listItem > paragraph >
 *    text) because recursive schemas are rejected outright.
 *  - `.strict()` on every object: "For 'object' type, 'additionalProperties'
 *    must be explicitly set to false".
 *  - Heading level is a union of literals, not `z.number().int()`: int emits
 *    `minimum`/`maximum`, and "For 'integer' type, properties maximum, minimum
 *    are not supported".
 *  - No `.optional()` anywhere — strict mode wants every property in `required`,
 *    so `marks` is always present and may be an empty array.
 *
 * This is the same node set the system prompt already documents.
 */
const markSchema = z.object({ type: z.enum(['bold', 'italic']) }).strict();
const textNodeSchema = z
  .object({ type: z.literal('text'), text: z.string(), marks: z.array(markSchema) })
  .strict();
const paragraphSchema = z
  .object({ type: z.literal('paragraph'), content: z.array(textNodeSchema) })
  .strict();
const headingSchema = z
  .object({
    type: z.literal('heading'),
    attrs: z
      .object({
        level: z.union([
          z.literal(1),
          z.literal(2),
          z.literal(3),
          z.literal(4),
          z.literal(5),
          z.literal(6),
        ]),
      })
      .strict(),
    content: z.array(textNodeSchema),
  })
  .strict();
const listItemSchema = z
  .object({ type: z.literal('listItem'), content: z.array(paragraphSchema) })
  .strict();
const bulletListSchema = z
  .object({ type: z.literal('bulletList'), content: z.array(listItemSchema) })
  .strict();
const orderedListSchema = z
  .object({ type: z.literal('orderedList'), content: z.array(listItemSchema) })
  .strict();

/** Enforced server-side via native structured outputs (non-confidential path). */
const strictDocSchema = z
  .object({
    type: z.literal('document'),
    content: z.array(
      z.union([paragraphSchema, headingSchema, bulletListSchema, orderedListSchema]),
    ),
  })
  .strict();

/**
 * Permissive fallback for the confidential path, which runs on a non-Anthropic
 * enclave model whose structured-output support we cannot verify from here.
 * Same shape the whole task used before 2026-08-07.
 */
const looseDocSchema = z.object({
  type: z.literal('document'),
  content: z.array(z.record(z.string(), z.unknown())),
});

/**
 * Generates policy content using AI with TipTap JSON schema
 */
export async function generatePolicyContent(
  prompt: string,
  locale?: SupportedLocale,
  routing: AiRouting = STANDARD_ROUTING,
  grounding = '',
): Promise<{
  type: 'document';
  content: Record<string, unknown>[];
}> {
  const localeSystemSuffix =
    locale && locale !== 'en'
      ? `\n\nIMPORTANT: Generate ALL policy content in ${getLocaleName(locale)}. All text, headings, and descriptions must be written in ${getLocaleName(locale)}. ${getLocaleInstruction(locale)}`
      : '';

  // RAG grounding: when relevant regulation text was retrieved, instruct the
  // model to quote/cite it rather than recall from memory.
  const groundingSuffix = grounding
    ? `\n\nAUTHORITATIVE REGULATION TEXT (retrieved from the compliance knowledge base). Ground every requirement and citation in this text; cite only article/control numbers it supports; do NOT invent citations beyond it:\n${grounding}`
    : '';

  // STABLE system block — byte-identical for every policy in an onboarding run
  // (40-105 of them). Kept first and separate so it can carry a cache
  // breakpoint; everything org-specific lives in the variable block below.
  const stableSystemPrompt = `You are an expert at writing security policies. Generate content directly as TipTap JSON format.

TipTap JSON structure:
- Root: {"type": "document", "content": [array of nodes]}
- Paragraphs: {"type": "paragraph", "content": [text nodes]}
- Headings: {"type": "heading", "attrs": {"level": 1-6}, "content": [text nodes]}
- Lists: {"type": "orderedList"/"bulletList", "content": [listItem nodes]}
- List items: {"type": "listItem", "content": [paragraph nodes]}
- Text: {"type": "text", "text": "content", "marks": [formatting]}
- Bold: {"type": "bold"} in marks array
- Italic: {"type": "italic"} in marks array

IMPORTANT: Follow ALL formatting instructions in the prompt, implementing them as proper TipTap JSON structures.

${CITATION_GUIDE}`;

  // VARIABLE system block — per-policy RAG grounding and locale. Must stay
  // AFTER the stable block, or it would change the cached prefix and every
  // policy in the run would miss the cache.
  const variableSystemPrompt = `${groundingSuffix}${localeSystemSuffix}`.trim();

  const buildUserPrompt = (
    extra = '',
  ) => `Generate a SOC 2 compliant security policy as a complete TipTap JSON document.

INSTRUCTIONS TO IMPLEMENT IN TIPTAP JSON:
${prompt.replace(/\\n/g, '\n')}${extra}

Return the complete TipTap document following ALL the above requirements using proper TipTap JSON structure.`;

  try {
    // Confidential mode → Privatemode; Mistral orgs → mistral-medium; else the
    // Anthropic default. Anthropic-only request options apply to none of the
    // other two.
    const model = proseModel(routing);
    const nonAnthropic = routing.confidential || routing.provider === 'mistral';

    // Skipped in confidential mode, which routes to a non-Anthropic enclave
    // model with a lower output ceiling.
    //
    // maxOutputTokens is stated explicitly because @ai-sdk/anthropic derives it
    // from a hardcoded model table that predates the models we run: it caps
    // anything unrecognised (e.g. `claude-sonnet-5`) at 4096 tokens, which
    // truncates most policies. Do not remove it when swapping STD_PROSE_MODEL.
    //
    // `structuredOutputMode: 'outputFormat'` moves schema enforcement to the
    // API. The provider's default `jsonTool` mode does NOT enforce the schema
    // server-side — the model free-forms the JSON and the SDK throws
    // AI_NoObjectGeneratedError when it does not match. That was 9 of 144 runs
    // on 2026-08-07, each exhausting all 5 retries. Reproduced and fixed
    // against claude-opus-4-8: with `strictDocSchema`, jsonTool still fails and
    // outputFormat succeeds.
    //
    // The provider only reports supportsStructuredOutput:true for models its
    // hardcoded table recognises, and 2.0.58 predates claude-opus-4-8, so
    // 'auto' would silently pick jsonTool. Forcing it is required until the SDK
    // is upgraded.
    const docSchema = nonAnthropic ? looseDocSchema : strictDocSchema;
    const anthropicOptions = nonAnthropic
      ? {}
      : {
          maxOutputTokens: POLICY_MAX_OUTPUT_TOKENS,
          providerOptions: {
            anthropic: { structuredOutputMode: 'outputFormat' as const },
          },
        };

    // Two consecutive system blocks: the stable one carries the cache
    // breakpoint, the variable one follows it. The Anthropic provider maps
    // consecutive system messages to separate system text blocks, each with its
    // own cache_control, so the shared prefix is written once per onboarding run
    // and read by every policy after the first.
    const buildMessages = (extra = '') => [
      {
        role: 'system' as const,
        content: stableSystemPrompt,
        ...(nonAnthropic
          ? {}
          : {
              providerOptions: {
                anthropic: { cacheControl: { type: 'ephemeral' as const } },
              },
            }),
      },
      ...(variableSystemPrompt ? [{ role: 'system' as const, content: variableSystemPrompt }] : []),
      { role: 'user' as const, content: buildUserPrompt(extra) },
    ];

    let { object } = await generateObject({
      model,
      messages: buildMessages(),
      schema: docSchema,
      ...anthropicOptions,
    });

    // Completeness critic: if grounded and the draft omits required controls,
    // regenerate ONCE calling out the gaps. Catches omissions that grounding
    // and citation-checking can't. Confidential-safe (same in-enclave model).
    if (grounding) {
      const verdict = await assessCompleteness({
        document: tiptapToText(object),
        requirements: grounding,
        // The critic only checks for omissions — it writes no prose — so the
        // frontier prose model is over-specified for it. It was roughly one in
        // three of the Opus calls in an onboarding run. Still enclave-routed
        // when confidential.
        model: aiModel('balanced', routing),
      });
      if (!verdict.complete && verdict.missing.length) {
        logger.info('Policy completeness gaps — regenerating', { missing: verdict.missing });
        ({ object } = await generateObject({
          model,
          messages: buildMessages(
            `\n\nIMPORTANT — your previous draft OMITTED these REQUIRED items. You MUST fully address every one:\n- ${verdict.missing.join('\n- ')}`,
          ),
          schema: docSchema,
          ...anthropicOptions,
        }));
      }
    }

    return object;
  } catch (aiError) {
    logger.error(`Error generating AI content: ${aiError}`);

    if (NoObjectGeneratedError.isInstance(aiError)) {
      logger.error(
        `NoObjectGeneratedError: ${JSON.stringify({
          cause: aiError.cause,
          text: aiError.text,
          response: aiError.response,
          usage: aiError.usage,
        })}`,
      );
    }
    throw aiError;
  }
}

/**
 * Updates policy content in the database
 */
export async function updatePolicyInDatabase(
  policyId: string,
  content: Record<string, unknown>[],
  options: { organizationId?: string; source?: TailoringSource } = {},
): Promise<TailoredWrite> {
  const source = options.source ?? 'manual';
  try {
    if (source === 'manual') {
      await db.policy.update({
        where: { id: policyId },
        data: { content: content as JSONContent[] },
      });
      return 'overwrite';
    }

    // Onboarding: the user may publish (or edit) policies while this job runs.
    // Decide inside a transaction so a publish that lands between generation
    // and this write is seen.
    return await db.$transaction(async (tx) => {
      // Lock the row so a publish (snapshotPolicyOnPublish) cannot commit
      // between this read and the write below.
      await tx.$queryRaw`SELECT 1 FROM "Policy" WHERE id = ${policyId} FOR UPDATE`;
      const current = await tx.policy.findUnique({
        where: { id: policyId },
        select: { status: true, content: true, organizationId: true },
      });
      if (!current) throw new Error(`Policy ${policyId} not found`);
      const latest = await tx.policyVersion.findFirst({
        where: { policyId },
        orderBy: { version: 'desc' },
        select: { content: true },
      });
      const decision = decideTailoredWrite({
        source,
        status: current.status,
        hasVersion: !!latest,
        contentEqualsLatestVersion: !!latest && policyContentEquals(latest.content, current.content),
      });

      if (decision === 'skip') {
        logger.info('Skipping tailored content: the user changed this policy during setup', {
          policyId,
          status: current.status,
        });
        return decision;
      }

      await tx.policy.update({
        where: { id: policyId },
        data: { content: content as JSONContent[] },
      });

      if (decision === 'overwriteAndVersion') {
        // New version for the tailored text. Signatures were for the generic
        // template, so they are cleared (same rule as accepting changes).
        await snapshotPolicyOnPublish(tx, {
          policyId,
          organizationId: options.organizationId ?? current.organizationId,
          publishedById: null,
          changelog: 'Tailored to your company during setup',
          extraPolicyData: { signedBy: [] },
        });
      }
      return decision;
    });
  } catch (dbError) {
    logger.error(`Failed to update policy in database: ${dbError}`);
    throw dbError;
  }
}

/**
 * Complete policy update workflow
 */

/**
 * Returns the template with every placeholder and conditional already resolved.
 *
 * Deliberately non-throwing. A template we cannot parse is still a template the
 * model can work from, and failing the whole policy over a substitution problem
 * would trade a cosmetic defect for a missing document. The warning is the
 * signal; `hasUnresolvedMarkers` is the post-condition that catches the case
 * where substitution ran but did not finish.
 */
function substituteTemplatePlaceholders(
  policyTemplate: FrameworkEditorPolicyTemplate,
  organization: OrganizationData,
  contextHub: string,
  frameworks: FrameworkEditorFramework[],
): FrameworkEditorPolicyTemplate {
  const raw = policyTemplate.content as unknown;
  const document = raw as { type?: string; content?: Record<string, unknown>[] } | null;
  const nodes = Array.isArray(document?.content) ? document.content : null;

  if (!nodes) {
    logger.warn('Policy template has no content array; skipping substitution', {
      policyTemplateId: policyTemplate.id,
    });
    return policyTemplate;
  }

  try {
    const substituted = processTemplate({
      content: nodes,
      companyName: organization.name ?? 'Company',
      contextHub,
      frameworks,
    });

    if (hasUnresolvedMarkers(substituted)) {
      // Not fatal, but it means a marker shape exists that the parser does not
      // know. Worth a look rather than a silent pass to the model.
      logger.warn('Placeholders survived substitution', {
        policyTemplateId: policyTemplate.id,
        policyTemplateName: policyTemplate.name,
      });
    }

    return {
      ...policyTemplate,
      content: {
        ...(document ?? {}),
        type: document?.type ?? 'doc',
        content: substituted,
      } as never,
    };
  } catch (error) {
    logger.warn('Template substitution failed; falling back to the raw template', {
      policyTemplateId: policyTemplate.id,
      error: error instanceof Error ? error.message : String(error),
    });
    return policyTemplate;
  }
}

export async function processPolicyUpdate(params: UpdatePolicyParams): Promise<PolicyUpdateResult> {
  const { organizationId, policyId, contextHub, frameworks } = params;

  // Fetch organization and policy data
  const { organization, policyTemplate, locale } = await fetchOrganizationAndPolicy(
    organizationId,
    policyId,
  );

  // Use locale from params if provided, otherwise use org locale
  const effectiveLocale = params.locale || locale;

  // Resolve {{PLACEHOLDER}} and {{#if flag}} deterministically BEFORE the model
  // sees anything. Until 2026-08-27 this was delegated to the prompt, and 40
  // percent of production policies shipped with the raw markers still in them.
  // See docs/POLICY-GENERATION-COST-REDESIGN.md.
  const substitutedTemplate = substituteTemplatePlaceholders(
    policyTemplate,
    organization,
    contextHub,
    frameworks,
  );

  // Generate prompt for AI
  const prompt = await generatePolicyPrompt(
    substitutedTemplate,
    contextHub,
    organization,
    frameworks,
    effectiveLocale,
  );

  // Generate new policy content (confidential-mode orgs → Privatemode enclave)
  const routing = await resolveAiRouting(db, organizationId);
  // RAG: ground generation in real regulation text for this policy + frameworks.
  const grounding = await retrieveComplianceContext(
    `${policyTemplate.name} ${frameworks.map((f) => f.name).join(' ')}`.trim(),
    organizationId,
  );
  const updatedContent = await generatePolicyContent(
    prompt,
    effectiveLocale,
    routing,
    grounding,
  );

  // Update policy in database
  await updatePolicyInDatabase(policyId, updatedContent.content, {
    organizationId,
    source: params.source,
  });

  return {
    policyId,
    contextHub,
    updatedContent,
    policyName: policyTemplate.name,
  };
}
