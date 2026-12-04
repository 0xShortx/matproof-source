import { db, EsgEventType, EsgRating, EsgDataQuality } from '@matproof/db';
import { logger, task } from '@trigger.dev/sdk';

/**
 * Enrich vendor ESG profiles with Wikirate data.
 *
 * Wikirate API: https://wikirate.org/API_Documentation
 * CC BY 4.0 — free to use commercially.
 * Coverage: 7M+ data points, 145k+ companies.
 *
 * We search by company name and populate:
 *   - wikirateData (raw JSON from API)
 *   - esgRating (derived from available metrics)
 *   - esgDataQuality (updated to estimated or average_data)
 */
export const wikirateEnrichmentTask = task({
  id: 'csrd-wikirate-enrichment',
  retry: {
    maxAttempts: 3,
    factor: 2,
    minTimeoutInMs: 2000,
    maxTimeoutInMs: 30_000,
    randomize: true,
  },
  run: async (payload: { vendorId: string; vendorName: string }) => {
    const { vendorId, vendorName } = payload;

    logger.info(`Enriching ESG data from Wikirate for "${vendorName}"`);

    // Step 1: Search for the company on Wikirate
    const company = await searchWikirateCompany(vendorName);

    if (!company) {
      logger.info(`No Wikirate company found for "${vendorName}"`);

      await db.vendorEsgProfile.upsert({
        where: { vendorId },
        create: { vendorId, esgDataQuality: EsgDataQuality.no_data },
        update: { wikirateUpdatedAt: new Date() },
      });

      return { vendorId, found: false };
    }

    logger.info(`Found Wikirate company: ${company.name} (id: ${company.id})`);

    // Step 2: Fetch key ESG metrics for the company
    const metrics = await fetchWikirateMetrics(company.id);

    // Step 3: Derive an ESG rating from available data points
    const esgRating = deriveEsgRating(metrics);

    // Step 4: Update ESG profile
    await db.vendorEsgProfile.upsert({
      where: { vendorId },
      create: {
        vendorId,
        wikidataId: String(company.id),
        wikirateData: { company, metrics },
        wikirateUpdatedAt: new Date(),
        esgRating,
        esgRatingSource: 'wikirate',
        esgRatingUpdatedAt: new Date(),
        esgDataQuality: metrics.length > 0
          ? EsgDataQuality.average_data
          : EsgDataQuality.estimated,
      },
      update: {
        wikidataId: String(company.id),
        wikirateData: { company, metrics },
        wikirateUpdatedAt: new Date(),
        esgRating,
        esgRatingSource: 'wikirate',
        esgRatingUpdatedAt: new Date(),
        esgDataQuality: metrics.length > 0
          ? EsgDataQuality.average_data
          : EsgDataQuality.estimated,
      },
    });

    // Step 5: Write audit log
    await db.esgMonitoringLog.create({
      data: {
        vendorId,
        eventType: EsgEventType.esg_data_enriched,
        summary: `Wikirate enrichment: ${metrics.length} metrics found for "${vendorName}" (rating: ${esgRating ?? 'not_rated'})`,
        data: {
          wikirateCompanyId: company.id,
          metricsCount: metrics.length,
          esgRating,
          metricNames: metrics.slice(0, 10).map((m) => m.metric),
        },
        source: 'wikirate_api',
      },
    });

    return {
      vendorId,
      found: true,
      wikirateCompanyId: company.id,
      metricsCount: metrics.length,
      esgRating,
    };
  },
});

/**
 * Weekly scheduled enrichment — refreshes all ESG profiles that haven't
 * been enriched in the last 7 days.
 * Runs Sundays at 02:00 UTC.
 */
export const wikirateWeeklyEnrichment = task({
  id: 'csrd-wikirate-weekly-enrichment',
  // Trigger externally via Hetzner cron (Sunday 02:00 UTC) or API call
  maxDuration: 60 * 60, // 1 hour
  run: async () => {
    logger.info('Wikirate ESG enrichment started');

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    // Find profiles not enriched recently
    const profiles = await db.vendorEsgProfile.findMany({
      where: {
        OR: [
          { wikirateUpdatedAt: null },
          { wikirateUpdatedAt: { lt: sevenDaysAgo } },
        ],
      },
      select: {
        vendorId: true,
        vendor: { select: { name: true } },
      },
      take: 200, // Process up to 200 per run
    });

    if (profiles.length === 0) {
      logger.info('All ESG profiles are up to date');
      return { enriched: 0 };
    }

    logger.info(`Enriching ${profiles.length} vendor profiles from Wikirate`);

    await wikirateEnrichmentTask.batchTrigger(
      profiles.map((p) => ({
        payload: { vendorId: p.vendorId, vendorName: p.vendor.name },
      })),
    );

    return { enriched: profiles.length };
  },
});

// ─── Wikirate API helpers ──────────────────────────────────────────────────────

interface WikirateCompany {
  id: number;
  name: string;
  type: string;
}

interface WikirateMetric {
  metric: string;
  value: string | number;
  year: number;
  source: string;
}

/**
 * Search Wikirate for a company by name.
 * GET https://wikirate.org/Company+Search.json?name={name}&limit=1
 */
async function searchWikirateCompany(name: string): Promise<WikirateCompany | null> {
  const url = `https://wikirate.org/Company+Search.json?${new URLSearchParams({
    name: name,
    limit: '3',
  })}`;

  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    if (response.status === 404) return null;
    throw new Error(`Wikirate search error ${response.status}`);
  }

  const data = await response.json() as {
    items?: Array<{ id: number; name: string; type: string }>;
  };

  const items = data.items ?? [];

  if (items.length === 0) return null;

  // Find best match by name similarity (prefer exact match)
  const exactMatch = items.find(
    (item) => item.name.toLowerCase() === name.toLowerCase(),
  );

  return (exactMatch ?? items[0]) as WikirateCompany;
}

/**
 * Fetch ESG metrics for a Wikirate company.
 * GET https://wikirate.org/Company/{id}+Answers.json?limit=50
 *
 * We focus on key ESG metrics:
 *   - GHG emissions (Scope 1, 2, 3)
 *   - Renewable energy %
 *   - Gender pay gap
 *   - Board diversity
 *   - Code of conduct
 *   - Anti-corruption policy
 */
async function fetchWikirateMetrics(companyId: number): Promise<WikirateMetric[]> {
  // Key metrics to fetch (Wikirate metric identifiers)
  const keyMetrics = [
    'GHG_emissions_Scope_1',
    'GHG_emissions_Scope_2',
    'GHG_emissions_Scope_3',
    'Renewable_energy_percentage',
    'Gender_pay_gap',
    'Female_board_members',
    'Code_of_conduct',
    'Anti-corruption_policy',
    'Living_wage_commitment',
    'Human_rights_policy',
  ];

  const url = `https://wikirate.org/~${companyId}+Answers.json?${new URLSearchParams({
    limit: '50',
    filter: JSON.stringify({ metric_name: keyMetrics }),
  })}`;

  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) {
      logger.warn(`Wikirate metrics fetch error ${response.status} for company ${companyId}`);
      return [];
    }

    const data = await response.json() as {
      items?: Array<{
        metric: string;
        value: string | number;
        year: number;
        source?: string;
      }>;
    };

    return (data.items ?? []).map((item) => ({
      metric: item.metric,
      value: item.value,
      year: item.year,
      source: item.source ?? 'wikirate',
    }));
  } catch {
    logger.warn(`Failed to fetch Wikirate metrics for company ${companyId}`);
    return [];
  }
}

/**
 * Derive an ESG rating from available Wikirate metrics.
 * Simple scoring: each policy indicator = +10, each quantitative metric = +5
 */
function deriveEsgRating(metrics: WikirateMetric[]): EsgRating {
  if (metrics.length === 0) return EsgRating.not_rated;

  let score = 0;
  const metricNames = metrics.map((m) => m.metric.toLowerCase());

  // Policy indicators (binary yes/no)
  const policyIndicators = [
    'code_of_conduct',
    'anti-corruption_policy',
    'human_rights_policy',
    'living_wage_commitment',
  ];

  for (const indicator of policyIndicators) {
    if (metricNames.some((m) => m.includes(indicator.replace('-', '_')))) {
      score += 15;
    }
  }

  // Quantitative data available
  if (metricNames.some((m) => m.includes('ghg_emissions'))) score += 20;
  if (metricNames.some((m) => m.includes('renewable'))) score += 10;
  if (metricNames.some((m) => m.includes('gender') || m.includes('female'))) score += 10;

  // Penalize if no climate data
  const hasClimateData = metricNames.some((m) => m.includes('ghg') || m.includes('emission'));
  if (!hasClimateData) score -= 10;

  score = Math.max(0, Math.min(100, score));

  if (score >= 80) return EsgRating.a_prime;
  if (score >= 70) return EsgRating.a;
  if (score >= 60) return EsgRating.b_prime;
  if (score >= 50) return EsgRating.b;
  if (score >= 30) return EsgRating.c;
  return EsgRating.d;
}
