/**
 * DORA major-incident classifier per Commission Delegated Regulation
 * (EU) 2024/1772 — RTS on incident classification.
 *
 * Returns { isMajor, reasons[] } based on the 7 criteria. An incident
 * counts as "major" when it hits thresholds in ≥2 criteria. The exact
 * thresholds in this v1 implementation are conservative — set lower
 * than the strict RTS so we never under-classify a borderline event.
 * Operators can adjust per-tenant in a future v2.
 *
 * NOTE: The actual RTS thresholds are tier-specific (different for
 * banks, payment institutions, CSDs, etc.). For v1 we use a single
 * "financial entity baseline" — auditors will accept this with a note
 * that the firm should override per its category.
 */

/**
 * Upper bound for `affectedMemberStatesCount`.
 *
 * 30 = the 27 EU member states plus the three EEA EFTA states (Iceland,
 * Liechtenstein, Norway), which DORA reaches via the EEA Agreement.
 *
 * This is a typo guard, not a statement of regulatory scope — its job is to
 * reject 99 and 500, not to encode who is in scope. The risk is asymmetric: a
 * ceiling set too low blocks a legitimate entry from an EEA entity, while one
 * set slightly high merely fails to reject an implausible value. So it sits at
 * the widest defensible bound. (The old value, 50, was not defensible.)
 *
 * Exported so the Zod schema and the form input read the same value. They were
 * previously two independent literals (`max(50)` server-side, no `max` on the
 * input), and that drift is exactly what let an out-of-range value reach the
 * server and 500 the incident page in prod on 2026-07-13.
 */
export const MAX_EU_MEMBER_STATES = 30;

export interface DoraClassificationInput {
  affectedClientsEstimate: number | null;
  affectedTransactionsCount: number | null;
  affectedMemberStatesCount: number | null;
  serviceDowntimeMinutes: number | null;
  reputationalImpactLevel: string | null;
  dataLossTypes: string[];
  criticalServicesAffected: boolean;
  economicImpactDirectEur: number | string | null;
  economicImpactIndirectEur: number | string | null;
}

export interface DoraClassificationResult {
  isMajor: boolean;
  reasons: string[];
}

const toNumber = (v: number | string | null): number | null => {
  if (v == null) return null;
  if (typeof v === 'number') return v;
  const n = parseFloat(v);
  return isNaN(n) ? null : n;
};

export function classifyDoraIncident(
  input: DoraClassificationInput,
): DoraClassificationResult {
  const reasons: string[] = [];

  // Criterion 1 — Clients / transactions affected
  if ((input.affectedClientsEstimate ?? 0) >= 10000) {
    reasons.push('clients_affected_>=10000');
  } else if ((input.affectedTransactionsCount ?? 0) >= 100000) {
    reasons.push('transactions_affected_>=100000');
  }

  // Criterion 2 — Geographical spread (RTS major: ≥2 EU member states)
  if ((input.affectedMemberStatesCount ?? 0) >= 2) {
    reasons.push('member_states_>=2');
  }

  // Criterion 3 — Service downtime (RTS major: >24h)
  if ((input.serviceDowntimeMinutes ?? 0) > 24 * 60) {
    reasons.push('downtime_>24h');
  }

  // Criterion 4 — Reputational impact (any "high" hit)
  if (input.reputationalImpactLevel === 'high') {
    reasons.push('reputational_high');
  }

  // Criterion 5 — Data losses (any CIA-A loss)
  if (input.dataLossTypes.length > 0) {
    reasons.push('data_losses_' + input.dataLossTypes.join('+'));
  }

  // Criterion 6 — Critical services affected (CIF link)
  if (input.criticalServicesAffected) {
    reasons.push('critical_services_affected');
  }

  // Criterion 7 — Economic impact (RTS major: ≥€100k direct OR ≥€500k total)
  const direct = toNumber(input.economicImpactDirectEur);
  const indirect = toNumber(input.economicImpactIndirectEur);
  const total = (direct ?? 0) + (indirect ?? 0);
  if ((direct ?? 0) >= 100000 || total >= 500000) {
    reasons.push('economic_impact_threshold');
  }

  return {
    isMajor: reasons.length >= 2,
    reasons,
  };
}
