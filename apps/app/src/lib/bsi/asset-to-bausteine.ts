/**
 * BSI IT-Grundschutz modeling step (BSI-Standard 200-2 §8.4):
 * map an Asset's type + Schutzbedarf onto the recommended Bausteine
 * + which Anforderung tiers apply.
 *
 * Rule per BSI 200-2:
 *   - Schutzbedarf normal     → Basis-Anforderungen apply
 *   - Schutzbedarf hoch       → Basis + Standard
 *   - Schutzbedarf sehr_hoch  → Basis + Standard + Hoch (+ Risikoanalyse 200-3)
 *
 * The crosswalk from AssetType → BSI layer is heuristic (the
 * Kreuzreferenztabelle would give a more precise per-Baustein mapping —
 * we ship the v1 layer-level crosswalk and refine in v2 if customers
 * push back).
 */

export type SchutzbedarfTier = 'basis' | 'basis_standard' | 'basis_standard_hoch';

export interface AssetCrosswalkInput {
  type: string;
  confidentialityRating: string;
  integrityRating: string;
  availabilityRating: string;
}

export interface BausteinMatch {
  bausteinCode: string;
  bausteinTitleDe: string;
  bausteinTitleEn: string;
  layer: string;
  requiredTier: SchutzbedarfTier;
  // Total Anforderung IDs required per the tier
  requiredAnforderungenCount: number;
  requiredAnforderungenIds: string[];
}

/**
 * BSI Schichten that apply per AssetType. v1 layer-level mapping; in
 * v2 this should be replaced with a Baustein-level mapping pulled from
 * the BSI Kreuzreferenztabelle 2023 we already have on disk.
 */
const LAYERS_FOR_TYPE: Record<string, string[]> = {
  BUSINESS_PROCESS: ['ISMS', 'ORP', 'CON', 'OPS', 'DER'],
  APPLICATION: ['APP', 'CON', 'OPS'],
  IT_SYSTEM: ['SYS', 'OPS', 'CON'],
  INFORMATION: ['CON', 'ORP'],
  ROOM: ['INF'],
  PERSONNEL: ['ORP'],
  COMMUNICATION: ['NET'],
  OTHER: ['ISMS', 'ORP', 'CON'],
};

/**
 * Map V/I/V ratings to the worst-case Anforderungs-Tier.
 * Rule: highest single rating drives the tier (Maximumprinzip).
 */
export function ratingsToTier(
  c: string,
  i: string,
  a: string,
): SchutzbedarfTier {
  const ratings = [c, i, a];
  if (ratings.includes('sehr_hoch')) return 'basis_standard_hoch';
  if (ratings.includes('hoch')) return 'basis_standard';
  return 'basis';
}

/**
 * Decide which Bausteine apply for an asset by combining the layer
 * filter (from AssetType) with the full Baustein catalog from the DB.
 * The caller fetches `allBausteine` so we don't pull a Prisma dependency
 * into this helper.
 */
export function crosswalkAssetToBausteine(
  asset: AssetCrosswalkInput,
  allBausteine: Array<{
    code: string;
    titleDe: string;
    titleEn: string;
    layer: string;
    anforderungenBasis: string[];
    anforderungenStandard: string[];
    anforderungenHoch: string[];
  }>,
): BausteinMatch[] {
  const allowedLayers = new Set(LAYERS_FOR_TYPE[asset.type] ?? LAYERS_FOR_TYPE.OTHER);
  const tier = ratingsToTier(
    asset.confidentialityRating,
    asset.integrityRating,
    asset.availabilityRating,
  );

  const matches: BausteinMatch[] = [];
  for (const b of allBausteine) {
    if (!allowedLayers.has(b.layer)) continue;

    const required: string[] = [];
    required.push(...b.anforderungenBasis);
    if (tier === 'basis_standard' || tier === 'basis_standard_hoch') {
      required.push(...b.anforderungenStandard);
    }
    if (tier === 'basis_standard_hoch') {
      required.push(...b.anforderungenHoch);
    }

    matches.push({
      bausteinCode: b.code,
      bausteinTitleDe: b.titleDe,
      bausteinTitleEn: b.titleEn,
      layer: b.layer,
      requiredTier: tier,
      requiredAnforderungenCount: required.length,
      requiredAnforderungenIds: required,
    });
  }

  // Stable layer order matching BSI documentation (ISMS first, INF last)
  const LAYER_ORDER = ['ISMS', 'ORP', 'CON', 'OPS', 'DER', 'APP', 'SYS', 'NET', 'INF'];
  matches.sort((a, b) => {
    const la = LAYER_ORDER.indexOf(a.layer);
    const lb = LAYER_ORDER.indexOf(b.layer);
    if (la !== lb) return la - lb;
    return a.bausteinCode.localeCompare(b.bausteinCode);
  });

  return matches;
}
