import { db, EsgEventType, EsgDataQuality, GhgCalculationMethod, Scope3Category } from '@matproof/db';
import { logger, task } from '@trigger.dev/sdk';

/**
 * Scope 3 GHG Emissions Calculator for ESRS E1-6.
 *
 * Data quality hierarchy (GHG Protocol Scope 3 Standard § 7.5):
 *   1. supplier_specific — Primary data from supplier questionnaire
 *   2. hybrid            — Mix of primary + secondary
 *   3. average_data      — Activity data × average emission factors (DEFRA/Climatiq)
 *   4. spend_based       — Spend × EEIO spend-based emission factor (lowest quality)
 *
 * Climatiq API: https://www.climatiq.io/docs
 * Free tier: 250 calls/month. Paid for higher volume.
 * Aggregates: DEFRA, EPA, IPCC, ecoinvent, ADEME
 *
 * ESRS E1-6 requires:
 *   - Total gross Scope 3 tCO₂e
 *   - All 15 categories assessed (not all need to be material)
 *   - Material categories disclosed individually
 *   - Calculation method documented per category
 *   - Data quality noted
 */
export const scope3CalculationTask = task({
  id: 'csrd-scope3-calculation',
  retry: {
    maxAttempts: 3,
    factor: 2,
    minTimeoutInMs: 3000,
    maxTimeoutInMs: 60_000,
    randomize: true,
  },
  run: async (payload: {
    vendorId: string;
    vendorEsgProfileId: string;
    reportingYear: number;
    /**
     * Spend data by category (EUR) for spend-based calculation.
     * Key: Scope3Category enum value. Value: spend in EUR.
     */
    spendDataEur?: Partial<Record<Scope3Category, number>>;
    /**
     * Activity data for specific categories (optional, higher quality).
     * Array of { category, activityAmount, activityUnit, activityType }
     */
    activityData?: Array<{
      category: Scope3Category;
      activityAmount: number;
      activityUnit: string;
      /** Climatiq activity ID, e.g. "electricity-supply_grid-source_residual_mix" */
      climatiqActivityId?: string;
    }>;
  }) => {
    const {
      vendorId,
      vendorEsgProfileId,
      reportingYear,
      spendDataEur = {},
      activityData = [],
    } = payload;

    logger.info(`Calculating Scope 3 for vendor ${vendorId}, FY${reportingYear}`);

    const results: Array<{
      category: Scope3Category;
      activityAmount: number;
      activityUnit: string;
      emissionFactorKgCo2e: number;
      emissionFactorSource: string;
      totalEmissionsTco2e: number;
      calculationMethod: GhgCalculationMethod;
      dataQuality: EsgDataQuality;
      isMaterialCategory: boolean;
    }> = [];

    // Step 1: Process activity data (higher quality — average_data method)
    for (const activity of activityData) {
      const emissionFactor = await fetchClimatiqEmissionFactor(
        activity.activityAmount,
        activity.activityUnit,
        activity.climatiqActivityId,
        activity.category,
      );

      if (emissionFactor) {
        const totalTco2e = (activity.activityAmount * emissionFactor.kgCo2ePerUnit) / 1000;
        results.push({
          category: activity.category,
          activityAmount: activity.activityAmount,
          activityUnit: activity.activityUnit,
          emissionFactorKgCo2e: emissionFactor.kgCo2ePerUnit,
          emissionFactorSource: emissionFactor.source,
          totalEmissionsTco2e: totalTco2e,
          calculationMethod: GhgCalculationMethod.average_data,
          dataQuality: EsgDataQuality.average_data,
          isMaterialCategory: totalTco2e > 1000, // Flag categories >1,000 tCO₂e as material
        });
      }
    }

    // Step 2: Fill remaining categories with spend-based calculation
    const coveredCategories = new Set(results.map((r) => r.category));

    for (const [categoryStr, spendEur] of Object.entries(spendDataEur)) {
      const category = categoryStr as Scope3Category;
      if (coveredCategories.has(category) || !spendEur) continue;

      const factor = SPEND_BASED_FACTORS[category];
      if (!factor) continue;

      const totalTco2e = (spendEur * factor.kgCo2ePerEur) / 1000;

      results.push({
        category,
        activityAmount: spendEur,
        activityUnit: 'EUR',
        emissionFactorKgCo2e: factor.kgCo2ePerEur,
        emissionFactorSource: factor.source,
        totalEmissionsTco2e: totalTco2e,
        calculationMethod: GhgCalculationMethod.spend_based,
        dataQuality: EsgDataQuality.spend_based,
        isMaterialCategory: totalTco2e > 1000,
      });
    }

    if (results.length === 0) {
      logger.warn(`No data available for Scope 3 calculation for vendor ${vendorId}`);
      return { vendorId, categoriesCalculated: 0, totalTco2e: 0 };
    }

    // Step 3: Upsert each category into CsrdScope3Inventory
    for (const result of results) {
      await db.csrdScope3Inventory.upsert({
        where: {
          vendorEsgProfileId_reportingYear_category: {
            vendorEsgProfileId,
            reportingYear,
            category: result.category,
          },
        },
        create: { vendorEsgProfileId, reportingYear, ...result },
        update: result,
      });
    }

    // Step 4: Aggregate and update ESG profile summary
    const totalTco2e = results.reduce((sum, r) => sum + r.totalEmissionsTco2e, 0);
    const materialCount = results.filter((r) => r.isMaterialCategory).length;

    // Determine overall data quality (use the best quality present)
    const bestQuality = results.some(
      (r) => r.dataQuality === EsgDataQuality.supplier_specific,
    )
      ? EsgDataQuality.supplier_specific
      : results.some((r) => r.dataQuality === EsgDataQuality.hybrid)
        ? EsgDataQuality.hybrid
        : results.some((r) => r.dataQuality === EsgDataQuality.average_data)
          ? EsgDataQuality.average_data
          : EsgDataQuality.spend_based;

    await db.vendorEsgProfile.update({
      where: { vendorId },
      data: {
        scope3TotalTco2e: totalTco2e,
        scope3ReportingYear: reportingYear,
        scope3LastCalculated: new Date(),
        scope3DataQuality: bestQuality,
      },
    });

    // Step 5: Write audit log
    await db.esgMonitoringLog.create({
      data: {
        vendorId,
        eventType: EsgEventType.scope3_calculated,
        summary: `Scope 3 FY${reportingYear}: ${totalTco2e.toFixed(1)} tCO₂e across ${results.length} categories (${materialCount} material)`,
        data: {
          reportingYear,
          totalTco2e,
          categoriesCalculated: results.length,
          materialCategories: results
            .filter((r) => r.isMaterialCategory)
            .map((r) => r.category),
          dataQuality: bestQuality,
          calculationMethods: [...new Set(results.map((r) => r.calculationMethod))],
        },
        source: 'climatiq_api+defra_2025',
      },
    });

    logger.info(`Scope 3 complete: ${totalTco2e.toFixed(1)} tCO₂e, ${results.length} categories`);

    return {
      vendorId,
      reportingYear,
      totalTco2e,
      categoriesCalculated: results.length,
      materialCategories: results.filter((r) => r.isMaterialCategory).map((r) => r.category),
      dataQuality: bestQuality,
    };
  },
});

// ─── Climatiq API integration ──────────────────────────────────────────────────

interface ClimatiqFactor {
  kgCo2ePerUnit: number;
  source: string;
  activityId: string;
}

/**
 * Fetch emission factor from Climatiq API.
 * POST https://api.climatiq.io/data/v1/estimate
 * Docs: https://www.climatiq.io/docs
 *
 * Free tier: 250 calls/month.
 * Covers: DEFRA 2025, EPA, IPCC AR6, ADEME, ecoinvent (paid add-on)
 */
async function fetchClimatiqEmissionFactor(
  activityAmount: number,
  activityUnit: string,
  climatiqActivityId: string | undefined,
  category: Scope3Category,
): Promise<ClimatiqFactor | null> {
  const apiKey = process.env.CLIMATIQ_API_KEY;

  if (!apiKey) {
    logger.warn('CLIMATIQ_API_KEY not set — using DEFRA fallback factors');
    return getDefraFallbackFactor(category, activityUnit);
  }

  // Map to Climatiq activity ID if not provided
  const activityId = climatiqActivityId ?? SCOPE3_CLIMATIQ_DEFAULTS[category];
  if (!activityId) return null;

  try {
    const response = await fetch('https://api.climatiq.io/data/v1/estimate', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        emission_factor: { activity_id: activityId },
        parameters: { [mapUnitToClimatiqParam(activityUnit)]: activityAmount },
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      logger.warn(`Climatiq API error ${response.status} for activity ${activityId}`);
      return getDefraFallbackFactor(category, activityUnit);
    }

    const data = await response.json() as {
      co2e: number;
      co2e_unit: string;
      emission_factor: { activity_id: string; source: string };
    };

    if (!data.co2e) return null;

    // co2e is total for the input amount — we need the factor per unit
    const kgCo2ePerUnit = activityUnit === 'EUR'
      ? (data.co2e * 1000) / activityAmount // convert to kg, then per EUR
      : data.co2e / activityAmount;

    return {
      kgCo2ePerUnit,
      source: `climatiq:${data.emission_factor?.source ?? activityId}`,
      activityId,
    };
  } catch (err) {
    logger.warn(`Climatiq request failed for ${activityId}`, { error: String(err) });
    return getDefraFallbackFactor(category, activityUnit);
  }
}

function mapUnitToClimatiqParam(unit: string): string {
  const map: Record<string, string> = {
    EUR: 'money',
    USD: 'money',
    GBP: 'money',
    kwh: 'energy',
    kWh: 'energy',
    km: 'distance',
    tonne: 'weight',
    kg: 'weight',
    tonne_km: 'tonne_km',
  };
  return map[unit] ?? 'money';
}

// ─── DEFRA 2025 fallback factors ───────────────────────────────────────────────
// Source: https://assets.publishing.service.gov.uk/media/6846a4f55e92539572806125/ghg-conversion-factors-2025-full-set.xlsx
// Average spend-based EEIO factors (kg CO₂e per £ spend, converted to per EUR at 0.87 GBP/EUR)
// For activity-based fallbacks, we use representative averages from DEFRA 2025

interface DefraFactor {
  kgCo2ePerUnit: number;
  unit: string;
  source: string;
}

const DEFRA_FALLBACK_FACTORS: Partial<Record<Scope3Category, DefraFactor>> = {
  [Scope3Category.cat_1_purchased_goods]: { kgCo2ePerUnit: 0.27, unit: 'EUR', source: 'DEFRA/2025/EEIO_avg' },
  [Scope3Category.cat_2_capital_goods]: { kgCo2ePerUnit: 0.21, unit: 'EUR', source: 'DEFRA/2025/EEIO_capital' },
  [Scope3Category.cat_3_fuel_energy]: { kgCo2ePerUnit: 0.233, unit: 'kWh', source: 'DEFRA/2025/electricity_UK' },
  [Scope3Category.cat_4_upstream_transport]: { kgCo2ePerUnit: 0.096, unit: 'tonne_km', source: 'DEFRA/2025/HGV_avg' },
  [Scope3Category.cat_5_waste]: { kgCo2ePerUnit: 0.467, unit: 'tonne', source: 'DEFRA/2025/mixed_waste' },
  [Scope3Category.cat_6_business_travel]: { kgCo2ePerUnit: 0.255, unit: 'km', source: 'DEFRA/2025/air_avg' },
  [Scope3Category.cat_7_employee_commute]: { kgCo2ePerUnit: 0.171, unit: 'km', source: 'DEFRA/2025/car_avg' },
};

function getDefraFallbackFactor(
  category: Scope3Category,
  activityUnit: string,
): ClimatiqFactor | null {
  const factor = DEFRA_FALLBACK_FACTORS[category];
  if (!factor) return null;

  return {
    kgCo2ePerUnit: factor.kgCo2ePerUnit,
    source: factor.source,
    activityId: `defra_fallback:${category}`,
  };
}

// ─── Spend-based EEIO factors ──────────────────────────────────────────────────
// Source: DEFRA 2025 EEIO spend-based factors (kg CO₂e per EUR spend)
// Used when only financial data is available (lowest data quality tier)

interface SpendFactor {
  kgCo2ePerEur: number;
  source: string;
}

const SPEND_BASED_FACTORS: Partial<Record<Scope3Category, SpendFactor>> = {
  [Scope3Category.cat_1_purchased_goods]: { kgCo2ePerEur: 0.27, source: 'DEFRA/2025/EEIO' },
  [Scope3Category.cat_2_capital_goods]: { kgCo2ePerEur: 0.21, source: 'DEFRA/2025/EEIO' },
  [Scope3Category.cat_3_fuel_energy]: { kgCo2ePerEur: 0.43, source: 'DEFRA/2025/EEIO' },
  [Scope3Category.cat_4_upstream_transport]: { kgCo2ePerEur: 0.31, source: 'DEFRA/2025/EEIO' },
  [Scope3Category.cat_5_waste]: { kgCo2ePerEur: 0.19, source: 'DEFRA/2025/EEIO' },
  [Scope3Category.cat_6_business_travel]: { kgCo2ePerEur: 0.38, source: 'DEFRA/2025/EEIO' },
  [Scope3Category.cat_7_employee_commute]: { kgCo2ePerEur: 0.29, source: 'DEFRA/2025/EEIO' },
  [Scope3Category.cat_9_downstream_transport]: { kgCo2ePerEur: 0.28, source: 'DEFRA/2025/EEIO' },
  [Scope3Category.cat_11_use_of_sold]: { kgCo2ePerEur: 0.35, source: 'DEFRA/2025/EEIO' },
  [Scope3Category.cat_12_end_of_life]: { kgCo2ePerEur: 0.19, source: 'DEFRA/2025/EEIO' },
  [Scope3Category.cat_15_investments]: { kgCo2ePerEur: 0.18, source: 'DEFRA/2025/EEIO' },
};

// ─── Default Climatiq activity IDs per Scope 3 category ───────────────────────
// These are representative defaults — can be overridden per vendor

const SCOPE3_CLIMATIQ_DEFAULTS: Partial<Record<Scope3Category, string>> = {
  [Scope3Category.cat_3_fuel_energy]: 'electricity-supply_grid-source_residual_mix',
  [Scope3Category.cat_4_upstream_transport]: 'freight_vehicle-type_hgv-fuel_source_diesel-vehicle_weight_na-percentage_laden_na',
  [Scope3Category.cat_5_waste]: 'waste_type_mixed-disposal_method_landfill',
  [Scope3Category.cat_6_business_travel]: 'passenger_flight-route_type_domestic-aircraft_type_na-distance_na-class_na-rf_included',
  [Scope3Category.cat_7_employee_commute]: 'passenger_vehicle-vehicle_type_car-fuel_source_petrol-engine_size_na-vehicle_age_na-vehicle_weight_na',
};
