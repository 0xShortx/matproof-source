import { validateIntegrationDefinition } from '../dsl';
import type { DynamicIntegrationDefinition } from '../dsl/types';
import { buildDslGuide } from './dsl-guide';

/**
 * Turns a vendor brief into a validated integration definition.
 *
 * The model is injected rather than imported. Authoring is a validate-and-repair
 * loop, and the loop is the part worth testing: it must feed real schema errors
 * back, it must stop, and it must never return something that would fail at
 * runtime. Keeping the model behind a function means those properties are tested
 * without a network call or a bill.
 */

export interface VendorBrief {
  /** Lowercase slug, e.g. "cloudflare". */
  slug: string;
  name: string;
  /** What the integration proves, in one sentence. */
  description: string;
  category: string;
  /** Vendor API documentation URL. */
  docsUrl: string;
  /** API base URL, e.g. https://api.cloudflare.com/client/v4 */
  baseUrl: string;
  /** How the API authenticates, described for the model. */
  authNotes: string;
  /**
   * The claims each check must prove, in plain language. One per check.
   * These come from a human, not the model: what to prove is a compliance
   * decision, not a code-generation one.
   */
  checkIntents: string[];
  /** Excerpts of the vendor docs: endpoints, response shapes, field names. */
  apiNotes?: string;
}

/** A single call to a model. Returns the raw JSON text it produced. */
export type GenerateFn = (input: {
  system: string;
  prompt: string;
  attempt: number;
}) => Promise<string>;

export interface AuthorResult {
  /** Always inactive: an authored definition is never trusted before verification. */
  definition: DynamicIntegrationDefinition & { isActive: false };
  /** How many model calls it took. 1 means it was valid first time. */
  attempts: number;
  /** Validation errors seen on the way, one entry per failed attempt. */
  repairedErrors: string[][];
}

export class AuthoringError extends Error {
  constructor(
    message: string,
    readonly attempts: number,
    readonly lastErrors: string[],
  ) {
    super(message);
    this.name = 'AuthoringError';
  }
}

const SYSTEM = `You write compliance integration definitions as JSON.
You output JSON only: no prose, no markdown fence, no commentary.
You never invent an API endpoint or a field name that the notes do not support.
When the notes do not say how to read something, you leave that check out rather
than guessing, because a check built on a guess reports compliance that was never
measured.`;

export function buildPrompt(brief: VendorBrief): string {
  return `${buildDslGuide()}

# Your task

Write one integration definition for ${brief.name}.

Return a single JSON object with these fields:
  slug: "${brief.slug}"
  name: "${brief.name}"
  description: "${brief.description}"
  category: "${brief.category}"
  logoUrl: "https://img.logo.dev/${hostOf(brief.docsUrl)}"
  docsUrl: "${brief.docsUrl}"
  baseUrl: "${brief.baseUrl}"
  authConfig: an object with "type" and "config" matching the auth below
  capabilities: ["checks"]
  isActive: false
  checks: one entry per claim below

Each check needs: checkSlug (lower_snake_case), name, description,
defaultSeverity, and definition ({ "steps": [...] }).

## Authentication
${brief.authNotes}

## Claims to prove, one check each
${brief.checkIntents.map((intent, i) => `${i + 1}. ${intent}`).join('\n')}

## API notes
${brief.apiNotes?.trim() || 'None supplied. Use only endpoints you are certain exist.'}`;
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'example.com';
  }
}

/** Render a validation issue as "path: message", or "message" at the root. */
export function formatValidationErrors(
  errors: Array<{ path: string; message: string }> | undefined,
): string[] {
  if (!errors || errors.length === 0) return ['Unknown validation failure'];
  return errors.map((e) => (e.path ? `${e.path}: ${e.message}` : e.message));
}

function buildRepairPrompt(previous: string, errors: string[]): string {
  return `The JSON you returned failed schema validation.

Errors:
${errors.map((e) => `- ${e}`).join('\n')}

Fix exactly these problems and return the complete corrected JSON object.
Change nothing else. Output JSON only.

Your previous answer:
${previous}`;
}

/** Strip a markdown fence if the model added one despite instructions. */
export function extractJson(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/);
  const text = fenced ? fenced[1]! : trimmed;
  return JSON.parse(text);
}

/**
 * Author a definition, repairing it against real schema errors.
 *
 * `maxAttempts` counts model calls in total, not retries. Two is usually enough:
 * a model that cannot satisfy the schema twice is not going to on the fifth try,
 * and each attempt costs money.
 */
export async function authorDefinition(
  brief: VendorBrief,
  generate: GenerateFn,
  opts: { maxAttempts?: number } = {},
): Promise<AuthorResult> {
  const maxAttempts = opts.maxAttempts ?? 3;
  if (maxAttempts < 1) throw new Error('maxAttempts must be at least 1');

  const repairedErrors: string[][] = [];
  let prompt = buildPrompt(brief);
  let previous = '';
  let lastErrors: string[] = [];

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const raw = await generate({ system: SYSTEM, prompt, attempt });
    previous = raw;

    let parsed: unknown;
    try {
      parsed = extractJson(raw);
    } catch (error) {
      lastErrors = [`Response was not JSON: ${error instanceof Error ? error.message : error}`];
      repairedErrors.push(lastErrors);
      prompt = buildRepairPrompt(previous, lastErrors);
      continue;
    }

    // The slug decides where the definition lands. A model that renames it would
    // create a second integration instead of the one that was asked for.
    if (parsed && typeof parsed === 'object') {
      (parsed as Record<string, unknown>).slug = brief.slug;
    }

    const result = validateIntegrationDefinition(parsed);
    if (result.success) {
      // isActive is not part of the definition schema, so validation strips it.
      // Set it on the way out: an authored definition must never arrive active,
      // and no caller should have to remember that.
      const definition = { ...result.data!, isActive: false as const };
      return { definition, attempts: attempt, repairedErrors };
    }

    lastErrors = formatValidationErrors(result.errors);
    repairedErrors.push(lastErrors);
    prompt = buildRepairPrompt(previous, lastErrors);
  }

  throw new AuthoringError(
    `Could not produce a valid definition for "${brief.slug}" in ${maxAttempts} attempts`,
    maxAttempts,
    lastErrors,
  );
}
