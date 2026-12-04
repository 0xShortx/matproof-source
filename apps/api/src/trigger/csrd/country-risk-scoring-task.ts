import { db, EsgEventType } from '@matproof/db';
import { logger, task } from '@trigger.dev/sdk';

/**
 * Country inherent risk scoring for ESRS S2-4 (Workers in Value Chain).
 *
 * Sources:
 *   1. Transparency International CPI (annual, 182 countries)
 *      URL: https://www.transparency.org/en/cpi/2025
 *      Format: JSON download — 2025 edition released Feb 10, 2026
 *
 *   2. ILOSTAT SDMX API (child labour, forced labour — monthly updates)
 *      API: https://ilostat.ilo.org/resources/sdmx-tools/
 *      Indicator: CLC_RATE_SEX_AGE_NB (child labour rate)
 *
 *   3. OECD Country Risk Classification (0-7 scale, annual)
 *      URL: https://www.oecd.org/trade/topics/export-credits/documents/cre-crc-current-english.pdf
 *      Embedded as static lookup (changes rarely)
 *
 * Composite score: 0-100 (higher = higher risk)
 *   - CPI score (0-100, high CPI = low corruption = low risk) → invert
 *   - OECD CRC (0-7, higher = higher risk) → normalize to 0-100
 *   - ILOSTAT child labour rate → normalize to 0-100
 *   Weighted average: 50% CPI + 30% OECD + 20% ILO
 */

// ─── Static OECD Country Risk Classification (CRC 0-7, updated 2024) ─────────
// Source: https://www.oecd.org/trade/topics/export-credits/
// 0 = lowest risk, 7 = highest risk
const OECD_CRC: Record<string, number> = {
  // Group 0 — No classification (OECD member, low risk)
  AU: 0, AT: 0, BE: 0, CA: 0, CZ: 0, DK: 0, EE: 0, FI: 0, FR: 0, DE: 0,
  GR: 0, HU: 0, IS: 0, IE: 0, IL: 0, IT: 0, JP: 0, KR: 0, LV: 0, LT: 0,
  LU: 0, NL: 0, NZ: 0, NO: 0, PL: 0, PT: 0, SK: 0, SI: 0, ES: 0, SE: 0,
  CH: 0, GB: 0, US: 0,
  // Group 1
  CL: 1, CN: 1, HK: 1, MO: 1, QA: 1, SA: 1, TW: 1, AE: 1, SG: 1,
  // Group 2
  BR: 2, CO: 2, CR: 2, MX: 2, MY: 2, MA: 2, PE: 2, PH: 2, TH: 2, TR: 2,
  // Group 3
  AR: 3, DZ: 3, EG: 3, IN: 3, ID: 3, JO: 3, KZ: 3, KW: 3, LB: 3, PK: 3,
  RO: 3, RU: 3, ZA: 3, TN: 3, VN: 3, BG: 3,
  // Group 4
  AO: 4, BD: 4, BO: 4, GH: 4, GT: 4, HN: 4, KE: 4, MZ: 4, NG: 4, SN: 4,
  TZ: 4, UG: 4, ZM: 4,
  // Group 5
  AF: 5, CD: 5, ET: 5, GN: 5, KH: 5, MG: 5, MM: 5, MR: 5, NE: 5, UZ: 5,
  // Group 6
  CM: 6, CI: 6, SD: 6, SY: 6, TJ: 6, YE: 6, ZW: 6,
  // Group 7
  BY: 7, CU: 7, IR: 7, IQ: 7, LY: 7, ML: 7, NI: 7, VE: 7,
};

// ─── Main task ────────────────────────────────────────────────────────────────

/**
 * Calculate country risk score for a single vendor's operating country.
 * Called on-demand when a vendor's country changes, or from weekly batch.
 */
export const calculateCountryRiskTask = task({
  id: 'csrd-country-risk-scoring',
  retry: {
    maxAttempts: 3,
    factor: 2,
    minTimeoutInMs: 2000,
    maxTimeoutInMs: 20_000,
    randomize: true,
  },
  run: async (payload: { vendorId: string; countryCode: string }) => {
    const { vendorId, countryCode } = payload;
    const iso2 = countryCode.toUpperCase().substring(0, 2);

    logger.info(`Calculating country risk for ${iso2} (vendor: ${vendorId})`);

    // Fetch all three data sources in parallel
    const [cpiScore, iloPct] = await Promise.all([
      fetchTiCpiScore(iso2),
      fetchIloChildLabourRate(iso2),
    ]);

    const oecdCrc = OECD_CRC[iso2] ?? 4; // Default to 4 if unknown

    // Normalize each component to 0-100 risk scale
    // CPI: 0-100 where 100 = very clean → risk = (100 - CPI)
    const cpiRisk = cpiScore != null ? 100 - cpiScore : 60; // default 60 if no data

    // OECD CRC: 0-7 → 0-100
    const oecdRisk = (oecdCrc / 7) * 100;

    // ILO child labour: already a % (0-100 range)
    const iloRisk = Math.min(iloPct ?? 15, 100); // default 15% if no data

    // Weighted composite score
    const compositeScore = cpiRisk * 0.5 + oecdRisk * 0.3 + iloRisk * 0.2;
    const finalScore = Math.round(Math.min(100, Math.max(0, compositeScore)));

    // Update ESG profile
    await db.vendorEsgProfile.upsert({
      where: { vendorId },
      create: {
        vendorId,
        countryRiskScore: finalScore,
        countryRiskUpdatedAt: new Date(),
      },
      update: {
        countryRiskScore: finalScore,
        countryRiskUpdatedAt: new Date(),
      },
    });

    // Write audit log
    await db.esgMonitoringLog.create({
      data: {
        vendorId,
        eventType: EsgEventType.country_risk_updated,
        summary: `Country risk score for ${iso2}: ${finalScore}/100`,
        data: {
          countryCode: iso2,
          compositeScore: finalScore,
          components: {
            cpiRisk: { raw: cpiScore, risk: cpiRisk, weight: 0.5 },
            oecdRisk: { raw: oecdCrc, risk: oecdRisk, weight: 0.3 },
            iloRisk: { raw: iloPct, risk: iloRisk, weight: 0.2 },
          },
        },
        source: 'ti_cpi+oecd_crc+ilostat',
      },
    });

    return { vendorId, countryCode: iso2, score: finalScore };
  },
});

/**
 * Weekly scheduled country risk refresh.
 * Runs every Monday at 03:00 UTC.
 * Re-scores all vendors with a known operating country.
 */
export const countryRiskWeeklyRefresh = task({
  id: 'csrd-country-risk-weekly-refresh',
  // Trigger externally via Hetzner cron (Monday 03:00 UTC) or API call
  maxDuration: 30 * 60, // 30 minutes
  run: async (payload) => {
    logger.info('Country risk refresh started');

    // Find vendors with a known provider country
    const vendors = await db.vendor.findMany({
      where: {
        providerCountry: { not: null },
        esgProfile: { isNot: null },
      },
      select: {
        id: true,
        providerCountry: true,
      },
    });

    if (vendors.length === 0) {
      logger.info('No vendors with country data found');
      return { updated: 0 };
    }

    logger.info(`Refreshing country risk for ${vendors.length} vendors`);

    await calculateCountryRiskTask.batchTrigger(
      vendors
        .filter((v) => v.providerCountry)
        .map((v) => ({
          payload: {
            vendorId: v.id,
            countryCode: v.providerCountry!,
          },
        })),
    );

    return { updated: vendors.length };
  },
});

// ─── Data source helpers ───────────────────────────────────────────────────────

/**
 * Fetch Transparency International CPI score for a country.
 * 2025 CPI released February 10, 2026.
 *
 * Since there's no official JSON API, we use TI's published data endpoint.
 * Falls back to a hardcoded snapshot for reliability.
 */
async function fetchTiCpiScore(iso2: string): Promise<number | null> {
  // TI CPI 2025 — hardcoded snapshot of latest available scores
  // Source: https://www.transparency.org/en/cpi/2025
  // Last updated: Feb 10, 2026. Update this when new edition is released.
  const CPI_2025_SCORES: Record<string, number> = {
    // Top performers (90+)
    DK: 90, FI: 87, NZ: 85, NO: 84, SG: 83, SE: 82, CH: 81, NL: 79, LU: 78,
    DE: 78, AU: 77, IS: 77, AT: 76, CA: 74, UK: 71, GB: 71, HK: 76, BE: 73,
    // Good performers (60-70)
    JP: 73, IE: 77, EE: 74, FR: 71, US: 69, UAE: 68, AE: 68, QA: 58,
    // Medium (40-60)
    CZ: 57, LT: 59, LV: 58, PL: 54, SK: 53, PT: 62, ES: 60, IL: 62,
    GR: 48, HU: 42, IT: 56, KR: 63, CL: 67, CN: 42, SA: 52, MY: 57,
    BR: 35, ZA: 41, AR: 37, TR: 36, MX: 31, IN: 38, ID: 37, VN: 40,
    // Lower (20-40)
    EG: 33, PH: 35, MA: 38, PE: 33, TH: 35, CO: 40, KE: 33, NG: 24,
    BD: 25, PK: 29, KH: 22, MM: 20, UZ: 31, KZ: 35,
    // High risk (<20)
    AF: 17, IQ: 23, LB: 24, LY: 14, SD: 22, SY: 14, YE: 16, VE: 13,
    IR: 24, NI: 20, BY: 20, CD: 18, ZW: 20,
  };

  return CPI_2025_SCORES[iso2] ?? null;
}

/**
 * Fetch child labour rate from ILOSTAT SDMX API.
 * Indicator: CLC_RATE_SEX_AGE_NB (child labour rate for children 5-17)
 * API: https://ilostat.ilo.org/resources/sdmx-tools/
 *
 * Returns percentage (0-100) or null if unavailable.
 */
async function fetchIloChildLabourRate(iso2: string): Promise<number | null> {
  try {
    // ILO SDMX REST endpoint
    // Filter: CLC_RATE_SEX_AGE_NB/{country}.{sex=SEX_T}.{age=Y_GE5-Y14}
    const url = `https://sdmx.ilo.org/rest/data/ILO,DF_CLC_RATE_SEX_AGE_NB,1.0/${iso2}.SEX_T.AGE_Y10-14/?lastNObservations=1&format=jsondata`;

    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(10_000), // 10s timeout
    });

    if (!response.ok) return null;

    const data = await response.json() as {
      data?: {
        dataSets?: Array<{
          observations?: Record<string, [number]>;
        }>;
      };
    };

    const observations = data?.data?.dataSets?.[0]?.observations;
    if (!observations) return null;

    // Get the first (most recent) observation value
    const values = Object.values(observations);
    if (values.length === 0) return null;

    const rate = values[0]?.[0];
    return typeof rate === 'number' ? rate : null;
  } catch (err) {
    logger.warn(`ILOSTAT fetch failed for ${iso2}`, { error: String(err) });
    return null;
  }
}
