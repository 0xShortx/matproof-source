import { z } from 'zod';

/**
 * Per-section drafting specs for the Annex IV generator.
 *
 * WHY THE GENERATOR IS SPLIT
 * --------------------------
 * It used to be ONE generateObject call carrying an 86-field schema for all
 * nine sections. The model had to emit one enormous strictly-constrained JSON
 * document in a single shot. On the first real system it ran 21 minutes, blew
 * its own 20-minute ceiling, and persisted NOTHING — twenty minutes of work
 * discarded because the last section never landed.
 *
 * All-or-nothing is the wrong shape for a compliance artifact. Eight good
 * sections and one honest gap beat a blank document, so each section is now its
 * own call, saved the moment it completes.
 *
 * The section SHAPES are deliberately imported from the original result schema
 * rather than rewritten — the wording of those field descriptions is what the
 * model keys on, and re-typing them by hand would have silently changed the
 * output.
 */

/** The nine Annex IV sections, in the order the Annex enumerates them. */
export const SECTION_ORDER = [
  'generalDescription',
  'detailedDescription',
  'monitoringControlling',
  'performanceLimitations',
  'riskManagement',
  'changesMade',
  'standardsApplied',
  'euDeclaration',
  'postMarketMonitoring',
] as const;

export type SectionKey = (typeof SECTION_ORDER)[number];

/**
 * What each section must cover, lifted verbatim from the Annex IV enumeration
 * that previously lived in the single system prompt. Given to the model as the
 * focused instruction for its one section.
 */
export const SECTION_BRIEFS: Record<SectionKey, string> = {
  generalDescription:
    '§1 — General description of the AI system, including its intended purpose, the provider\'s name and address, the version, how the system interacts with other software or hardware, the relevant user interfaces, the marketing materials, and the forms in which the system is placed on the market.',
  detailedDescription:
    '§2 — Detailed description of the elements of the AI system and of the process for its development, including: the methods and steps performed for the development, the system architecture, the computational resources used, the data sheets describing training/validation/testing data, the training/validation/testing methodologies, the cybersecurity measures, and any third-party pre-trained AI systems or tools used.',
  monitoringControlling:
    '§3 — Detailed information about monitoring, functioning, and control of the AI system, including its capabilities and limitations in performance, the degrees of accuracy expected, the foreseeable unintended outcomes, the human oversight measures needed, and the specifications on input data.',
  performanceLimitations:
    '§4 — Description of the appropriateness of the performance metrics for the specific AI system. Performance metrics MUST be quantified (e.g. accuracy ≥ 0.85 on the test set, F1 ≥ 0.78). List known limitations, foreseeable risk groups, input data limitations, geographic and temporal scope.',
  riskManagement:
    '§5 — Risk management system per Article 9. Document the iterative risk-management process, identified risks (with likelihood, severity, mitigation, residual risk), testing procedures, and the criteria the provider applied to accept residual risk.',
  changesMade:
    '§6 — Description of any change made to the system through its lifecycle. Maintain a change log with date, version, description, impact assessment, approver. Document the change-management procedure.',
  standardsApplied:
    '§7 — List of harmonised standards applied in full or in part. Where harmonised standards are not applied or applied only in part, list the common specifications or alternative solutions adopted to meet the requirements in Chapter III, Section 2.',
  euDeclaration:
    '§8 — Copy of the EU declaration of conformity referred to in Article 47. Draft the declaration TEXT only; signing and S3 upload are manual steps performed by the provider. Always set `declarationGenerated: false`.',
  postMarketMonitoring:
    '§9 — Post-market monitoring plan per Article 72, including the objectives, the data sources monitored, the review frequency, the roles responsible, the procedure for incident reporting (Art. 73), the threshold for serious incidents, and how findings feed back into the Article 9 risk management system.',
};

/**
 * Wrap one section's shape so the model returns its own confidence and
 * citations alongside the content. Aggregated across sections afterwards —
 * a document is only as trustworthy as its least confident section, so the
 * overall figure is the MINIMUM, not the mean.
 */
export function sectionEnvelope<T extends z.ZodTypeAny>(content: T) {
  return z.object({
    content,
    confidence: z
      .number()
      .min(0)
      .max(1)
      .describe(
        'Confidence in THIS section (0-1). Be conservative: 0.55-0.7 is right for a first-pass AI scaffold awaiting provider review.',
      ),
    citations: z
      .array(
        z.object({
          article: z.string().describe('EU AI Act article / Annex section cited'),
          relevance: z.string().describe('Why this article applies'),
        }),
      )
      .describe('Articles relied on for this section'),
  });
}

export interface SectionOutcome {
  key: SectionKey;
  ok: boolean;
  content?: unknown;
  confidence?: number;
  citations?: { article: string; relevance: string }[];
  error?: string;
}

/** Aggregate per-section outcomes into the document-level summary. */
export function summarise(outcomes: SectionOutcome[]) {
  const succeeded = outcomes.filter((o) => o.ok);
  const failed = outcomes.filter((o) => !o.ok);
  const confidences = succeeded
    .map((o) => o.confidence)
    .filter((c): c is number => typeof c === 'number');

  return {
    succeededKeys: succeeded.map((o) => o.key),
    failedKeys: failed.map((o) => o.key),
    // Minimum, not mean: a document with one weak section is a weak document,
    // and averaging would hide exactly the section a reviewer should look at.
    confidence: confidences.length > 0 ? Math.min(...confidences) : 0,
    citations: succeeded.flatMap((o) => o.citations ?? []),
  };
}
