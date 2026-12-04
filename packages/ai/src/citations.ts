/**
 * Regulatory citation ground-truth + verification.
 *
 * Why: the policy-prose eval showed confidential-mode (kimi) producing
 * well-structured policies but mis-numbering articles — e.g. citing the DORA
 * major-incident reporting timeline as Art. 11 when it is Art. 19. Wrong
 * article numbers are a serious defect for a compliance product.
 *
 * Two defences, both exported:
 *  1. CITATION_GUIDE — authoritative article→title reference, injected into the
 *     generation system prompt so the model cites correctly the FIRST time
 *     (works with streaming + structured output, zero extra latency).
 *  2. verifyCitations() — a second LLM pass grounded in the same reference that
 *     corrects ONLY citation numbers in already-generated text.
 *
 * Keep the reference accurate — it is the source of truth the model trusts.
 */
import { generateText } from 'ai';
import type { LanguageModel } from 'ai';

/** Authoritative article/control → topic reference for the live frameworks.
 *  Focused on the error-prone, frequently-cited provisions (not exhaustive). */
export const CITATION_GUIDE = `AUTHORITATIVE REGULATORY CITATION REFERENCE — cite article/control numbers EXACTLY as below. Never attach a requirement to the wrong number.

DORA (Regulation (EU) 2022/2554):
- Art. 5 Governance and organisation (management body responsibilities)
- Art. 6 ICT risk management framework
- Art. 8 Identification (of ICT-supported functions, assets, risks)
- Art. 9 Protection and prevention (access control, strong authentication, least privilege, network security)
- Art. 10 Detection (mechanisms to detect anomalous activities)
- Art. 11 Response and recovery (ICT business continuity policy, response plans)
- Art. 12 Backup policies, restoration and recovery
- Art. 17 ICT-related incident management process
- Art. 18 Classification of ICT-related incidents and cyber threats (major-incident criteria)
- Art. 19 Reporting of major ICT-related incidents to the competent authority — the 24h initial / 72h intermediate / 1-month final reporting timeline (specified by RTS 2025/301)
- Art. 24–27 Digital operational resilience testing (incl. TLPT)
- Art. 28 General principles for sound management of ICT third-party risk
- Art. 30 Key contractual provisions with ICT third-party providers

ISO/IEC 27001:2022 Annex A:
- A.5.15 Access control · A.5.16 Identity management · A.5.17 Authentication information · A.5.18 Access rights
- A.5.3 Segregation of duties · A.5.12 Classification of information
- A.8.2 Privileged access rights · A.8.3 Information access restriction · A.8.5 Secure authentication
- A.8.15 Logging · A.8.16 Monitoring activities

GDPR (Regulation (EU) 2016/679):
- Art. 5 Principles · Art. 6 Lawfulness · Art. 25 Data protection by design and by default
- Art. 28 Processor obligations · Art. 32 Security of processing
- Art. 33 Breach notification to the supervisory authority (within 72 hours) · Art. 34 Breach communication to the data subject · Art. 35 DPIA

NIS2 (Directive (EU) 2022/2555):
- Art. 21 Cybersecurity risk-management measures · Art. 23 Reporting obligations (24h early warning / 72h incident notification / 1-month final report)

EU AI Act (Regulation (EU) 2024/1689):
- Art. 6 Classification rules for high-risk AI · Art. 9 Risk management system · Art. 10 Data and data governance
- Art. 50 Transparency obligations · Annex IV Technical documentation

SOC 2: Trust Services Criteria CC1–CC9 (CC6 = logical & physical access controls; CC7 = system operations/incident).`;

/** Returns the citation guide, optionally filtered to a hint string (cheap
 *  substring scope; pass framework keys/names you know are in play). */
export function buildCitationGuide(): string {
  return CITATION_GUIDE;
}

/**
 * Second-pass citation correction. Returns the policy text with wrong
 * article/control numbers fixed and everything else left intact. Idempotent
 * and safe to skip (on error, returns the original text).
 */
export async function verifyCitations(
  text: string,
  opts: { model: LanguageModel; signal?: AbortSignal },
): Promise<string> {
  try {
    const { text: corrected } = await generateText({
      model: opts.model,
      system: `You are a regulatory citation checker for compliance policies. ${CITATION_GUIDE}

TASK: Review the policy document the user provides. For every regulatory citation, verify the article/control NUMBER matches the topic it is attached to, using the reference above as the sole source of truth. Correct ONLY wrong numbers (and obviously-wrong framework attributions). Do NOT rewrite, reword, restructure, summarise, or add content — preserve the document verbatim except for corrected citation numbers. Return the FULL corrected document and nothing else.`,
      prompt: text,
      abortSignal: opts.signal,
    });
    // Guard against a model that ignored instructions and returned a stub.
    if (corrected && corrected.length > text.length * 0.6) return corrected;
    return text;
  } catch {
    return text;
  }
}
