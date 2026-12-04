/**
 * Which API routes a demo sandbox may not use, and which count against its AI
 * cap. Pure data + a matcher so it is unit-testable without Nest.
 *
 * Paths are matched without the `/v1` prefix and without the query string.
 * Reads stay open: a visitor should be able to look at everything. What is
 * blocked is anything that reaches outside the sandbox (real integrations,
 * billing, email, invites), creates a downloadable artifact (exports), or
 * spends money on our side (pentests, browser sessions, cloud scans).
 */

export type DemoRuleKind = 'block' | 'ai';

export interface DemoRule {
  kind: DemoRuleKind;
  methods: ReadonlyArray<string>; // '*' = any method
  pattern: RegExp;
  reason: string;
}

const MUTATING = ['POST', 'PUT', 'PATCH', 'DELETE'];

export const DEMO_RULES: ReadonlyArray<DemoRule> = [
  // ── Real integrations ───────────────────────────────────────
  { kind: 'block', methods: ['POST'], pattern: /^\/integrations\/oauth\/start$/, reason: 'integration-connect' },
  { kind: 'block', methods: MUTATING, pattern: /^\/integrations\/connections(\/.*)?$/, reason: 'integration-connect' },
  { kind: 'block', methods: MUTATING, pattern: /^\/integrations\/(checks|tasks|sync|variables|oauth-apps|ai-agent-credentials)(\/.*)?$/, reason: 'integration-run' },
  { kind: 'block', methods: MUTATING, pattern: /^\/(cloud-posture|cloud-security|browserbase|browser-connections)(\/.*)?$/, reason: 'integration-run' },

  // ── Billing ─────────────────────────────────────────────────
  { kind: 'block', methods: MUTATING, pattern: /^\/(plan-billing|pentest-billing)(\/.*)?$/, reason: 'billing' },

  // ── Organization danger zone ────────────────────────────────
  { kind: 'block', methods: ['DELETE'], pattern: /^\/organization(\/erase)?$/, reason: 'org-delete' },
  { kind: 'block', methods: ['POST'], pattern: /^\/organization\/transfer-ownership$/, reason: 'org-delete' },

  // ── Members and invitations ─────────────────────────────────
  { kind: 'block', methods: ['POST'], pattern: /^\/people(\/bulk)?$/, reason: 'invite' },

  // ── Outbound email ──────────────────────────────────────────
  { kind: 'block', methods: ['POST'], pattern: /^\/training\/send-completion-email$/, reason: 'email' },
  { kind: 'block', methods: ['POST'], pattern: /^\/trust-access\/admin\/.*$/, reason: 'email' },
  { kind: 'block', methods: ['POST'], pattern: /^\/trust-portal\/(compliance-resources|documents)\/upload$/, reason: 'public-portal' },

  // ── Exports and report downloads ────────────────────────────
  { kind: 'block', methods: ['*'], pattern: /^\/data-export\/organization$/, reason: 'export' },
  { kind: 'block', methods: ['*'], pattern: /^\/evidence-export(\/.*)?$/, reason: 'export' },
  { kind: 'block', methods: ['POST'], pattern: /^\/audit-reports\/[^/]+\/export-pdf$/, reason: 'export' },
  { kind: 'block', methods: ['POST'], pattern: /^\/questionnaire\/(export|answers\/export(\/upload)?)$/, reason: 'export' },

  // ── Paid / costly engines ───────────────────────────────────
  { kind: 'block', methods: MUTATING, pattern: /^\/security-penetration-tests(\/.*)?$/, reason: 'pentest' },

  // ── AI (counted, capped) ────────────────────────────────────
  { kind: 'ai', methods: ['POST'], pattern: /^\/policies\/[^/]+\/ai-chat$/, reason: 'ai' },
  { kind: 'ai', methods: ['POST'], pattern: /^\/questionnaire\/(answer-single|auto-answer|parse|upload-and-parse)(\/.*)?$/, reason: 'ai' },
];

/** Strip the query string and the URI version prefix (`/v1`). */
export function normalizeApiPath(url: string): string {
  const path = (url.split('?')[0] ?? '').replace(/\/+$/, '') || '/';
  return path.replace(/^\/v\d+(?=\/|$)/, '') || '/';
}

export function matchDemoRule(method: string, url: string): DemoRule | null {
  const m = method.toUpperCase();
  const path = normalizeApiPath(url);
  for (const rule of DEMO_RULES) {
    if (!rule.methods.includes('*') && !rule.methods.includes(m)) continue;
    if (rule.pattern.test(path)) return rule;
  }
  return null;
}
