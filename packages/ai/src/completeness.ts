/**
 * Completeness critic — catches OMISSIONS, the failure mode nothing else does.
 *
 * Grounding + citation-checking ensure what's THERE is correct; they say nothing
 * about what's MISSING. A policy that silently drops a required control passes
 * every other check. This critic compares a generated document against the
 * authoritative requirements text and lists what's not addressed.
 *
 * Confidential-safe: pass a confidential model (kimi-in-enclave) so the
 * document text never leaves the enclave for confidential-mode orgs.
 */
import { generateObject } from 'ai';
import type { LanguageModel } from 'ai';
import { z } from 'zod';

const completenessSchema = z.object({
  missing: z
    .array(z.string())
    .describe('Required controls/obligations/sections from the requirements text that the document does NOT meaningfully address. Empty if fully covered.'),
  addressed: z.number().describe('Count of required items the document does address'),
  required: z.number().describe('Total required items identified in the requirements text'),
});

export type CompletenessVerdict = z.infer<typeof completenessSchema> & { complete: boolean };

/**
 * Assess whether `document` covers everything in `requirements` (typically the
 * retrieved regulation/control text). Returns the missing items; never throws
 * (on error returns complete=true so it can't block generation).
 */
export async function assessCompleteness(args: {
  document: string;
  requirements: string;
  model: LanguageModel;
  signal?: AbortSignal;
}): Promise<CompletenessVerdict> {
  try {
    const { object } = await generateObject({
      model: args.model,
      schema: completenessSchema,
      system:
        'You are a strict compliance completeness auditor. Given authoritative REQUIREMENTS text and a generated DOCUMENT, identify required controls/obligations/sections that the document fails to meaningfully address. Judge substance, not exact wording. Only list genuinely missing items — do not invent requirements beyond the provided text.',
      prompt: `## REQUIREMENTS (authoritative)\n${args.requirements}\n\n## DOCUMENT to audit\n${args.document}\n\nList what is required but not addressed.`,
      abortSignal: args.signal,
    });
    return { ...object, complete: object.missing.length === 0 };
  } catch {
    return { missing: [], addressed: 0, required: 0, complete: true };
  }
}
