/**
 * Art. 12 automatic logging specification generator.
 *
 * Art. 12 requires a high-risk AI system to technically allow automatic
 * recording of events over its lifetime, at a level of traceability
 * appropriate to its intended purpose. Art. 19 then requires the provider to
 * KEEP those logs for at least six months.
 *
 * What a provider actually needs going into a conformity assessment is a
 * written specification: which events are recorded, why each is required, how
 * long they are kept, and who holds them. This generates that specification
 * from what we know about the system, and flags what it cannot determine.
 *
 * Pure function. Deterministic so the output can be defended clause by clause.
 */

export interface Art12SystemInput {
  id: string;
  name: string;
  riskCategory?: string | null;
  annexIiiCategory?: string | null;
  humanOversightType?: string | null;
  postMarketMonitoringEnabled?: boolean | null;
}

export interface Art12LogEvent {
  /** Stable key so a UI can map an event to an implementation status. */
  key: string;
  label: string;
  clause: string;
  rationale: string;
  /** False when the event is recommended rather than required for this system. */
  required: boolean;
}

export type Art12GapCode =
  | 'not_high_risk'
  | 'biometric_scope_unconfirmed'
  | 'post_market_monitoring_disabled'
  | 'human_oversight_undefined';

export interface Art12Gap {
  code: Art12GapCode;
  clause: string;
  detail: string;
}

export interface Art12LoggingSpec {
  systemId: string;
  systemName: string;
  generatedAt: string;
  /** Whether Art. 12 applies at all — it is a Chapter III Section 2 duty. */
  applicable: boolean;
  events: Art12LogEvent[];
  retention: {
    /** Art. 19(1) floor. */
    minimumMonths: number;
    basis: string;
    /** Art. 26(6) — the deployer's parallel duty, noted so it is not forgotten. */
    deployerDutyMonths: number;
  };
  responsibilities: {
    provider: string;
    deployer: string;
  };
  gaps: Art12Gap[];
}

/** Events every high-risk system must be able to record (Art. 12(2)(a)-(c)). */
const BASE_EVENTS: Art12LogEvent[] = [
  {
    key: 'risk_situation',
    label: 'Situations that may result in the system presenting a risk',
    clause: 'Art. 12(2)(a)',
    rationale:
      'Logging must enable identification of situations where the system may present a risk within the meaning of Art. 79(1), or where a substantial modification has occurred.',
    required: true,
  },
  {
    key: 'substantial_modification',
    label: 'Events indicating a substantial modification',
    clause: 'Art. 12(2)(a)',
    rationale:
      'A substantial modification under Art. 3(23) triggers a fresh conformity assessment under Art. 43(4); the logs must make it identifiable.',
    required: true,
  },
  {
    key: 'post_market_monitoring',
    label: 'Events supporting post-market monitoring',
    clause: 'Art. 12(2)(b)',
    rationale:
      'Logging must facilitate the post-market monitoring system required by Art. 72.',
    required: true,
  },
  {
    key: 'operation_monitoring',
    label: 'Operational events enabling deployer monitoring',
    clause: 'Art. 12(2)(c)',
    rationale:
      'Logging must support monitoring of the system in operation as referred to in Art. 26(5).',
    required: true,
  },
];

/**
 * Art. 12(3) minimum set. Applies specifically to systems in Annex III
 * point 1(a) — remote biometric identification.
 */
const BIOMETRIC_EVENTS: Art12LogEvent[] = [
  {
    key: 'usage_period',
    label: 'Period of each use (start and end date and time)',
    clause: 'Art. 12(3)(a)',
    rationale: 'Minimum logging content for remote biometric identification systems.',
    required: true,
  },
  {
    key: 'reference_database',
    label: 'Reference database against which input data was checked',
    clause: 'Art. 12(3)(b)',
    rationale: 'Minimum logging content for remote biometric identification systems.',
    required: true,
  },
  {
    key: 'matched_input_data',
    label: 'Input data for which the search led to a match',
    clause: 'Art. 12(3)(c)',
    rationale: 'Minimum logging content for remote biometric identification systems.',
    required: true,
  },
  {
    key: 'verifying_persons',
    label: 'Identification of the natural persons verifying the results',
    clause: 'Art. 12(3)(d)',
    rationale:
      'Required in conjunction with the human oversight duty in Art. 14(5) for remote biometric identification.',
    required: true,
  },
];

export function generateArt12LoggingSpec(input: {
  aiSystem: Art12SystemInput;
  now: Date;
}): Art12LoggingSpec {
  const { aiSystem, now } = input;
  const isHighRisk = aiSystem.riskCategory === 'high_risk';
  const isBiometric = aiSystem.annexIiiCategory === 'biometric';

  const gaps: Art12Gap[] = [];
  const events: Art12LogEvent[] = isHighRisk ? [...BASE_EVENTS] : [];

  if (!isHighRisk) {
    gaps.push({
      code: 'not_high_risk',
      clause: 'Art. 12(1)',
      detail:
        'Art. 12 is a Chapter III Section 2 requirement and applies to high-risk systems. This system is not classified high-risk, so no logging specification is generated. Re-generate if the classification changes.',
    });
  }

  if (isHighRisk && isBiometric) {
    events.push(...BIOMETRIC_EVENTS);
    // Our Annex III category is "biometric" at the level of Annex III point 1
    // as a whole. Art. 12(3) is narrower — point 1(a), remote biometric
    // identification. We must not assert the narrower scope on the provider's
    // behalf, so the extra events are included and the ambiguity is declared.
    gaps.push({
      code: 'biometric_scope_unconfirmed',
      clause: 'Art. 12(3)',
      detail:
        'The Art. 12(3) minimum logging set has been included because this system is categorised under Annex III point 1 (biometrics). Art. 12(3) applies specifically to point 1(a), remote biometric identification. Confirm whether the system falls under 1(a); if it does not, these four events are recommended rather than required.',
    });
  }

  if (isHighRisk && !aiSystem.postMarketMonitoringEnabled) {
    gaps.push({
      code: 'post_market_monitoring_disabled',
      clause: 'Art. 12(2)(b)',
      detail:
        'Logging must facilitate post-market monitoring under Art. 72, but post-market monitoring is not enabled for this system.',
    });
  }

  if (isHighRisk && (!aiSystem.humanOversightType || aiSystem.humanOversightType === 'none')) {
    gaps.push({
      code: 'human_oversight_undefined',
      clause: 'Art. 12(2)(c)',
      detail:
        'No human oversight arrangement is recorded, so the operational events a deployer would monitor under Art. 26(5) cannot be specified.',
    });
  }

  return {
    systemId: aiSystem.id,
    systemName: aiSystem.name,
    generatedAt: now.toISOString(),
    applicable: isHighRisk,
    events,
    retention: {
      minimumMonths: 6,
      basis:
        'Art. 19(1): providers shall keep the logs automatically generated by their high-risk AI systems, to the extent those logs are under their control, for a period appropriate to the intended purpose and of at least six months, unless provided otherwise under applicable Union or national law.',
      deployerDutyMonths: 6,
    },
    responsibilities: {
      provider:
        'Art. 19(1) — keep automatically generated logs under the provider\'s control for at least six months.',
      deployer:
        'Art. 26(6) — deployers keep the logs automatically generated by the high-risk AI system, to the extent those logs are under their control, for at least six months.',
    },
    gaps,
  };
}
