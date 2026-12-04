// ─────────────────────────────────────────────────────────────────────────────
// UK DEFRA 2024 Emission Factor Library
// Source: UK Government GHG Conversion Factors for Company Reporting (2024)
// https://www.gov.uk/government/publications/greenhouse-gas-reporting-conversion-factors-2024
//
// EEIO (Environmentally Extended Input-Output) factors converted from GBP to EUR
// using average 2024 GBP/EUR rate (~1.16). All factors in kgCO2e per unit.
// ─────────────────────────────────────────────────────────────────────────────

export interface EmissionFactor {
  activity: string;
  factor: number; // kgCO2e per unit
  unit: string; // e.g., "kWh", "km", "EUR", "tonne"
  source: string; // "UK DEFRA 2024"
  notes?: string;
}

export const DEFRA_2024_FACTORS: Record<string, EmissionFactor[]> = {
  cat_1_purchased_goods: [
    {
      activity: 'Average spend (all sectors)',
      factor: 0.42,
      unit: 'EUR',
      source: 'UK DEFRA 2024 EEIO',
      notes: 'Economy-wide average. Use sector-specific factors where possible.',
    },
    {
      activity: 'IT equipment and services',
      factor: 0.35,
      unit: 'EUR',
      source: 'UK DEFRA 2024 EEIO',
    },
    {
      activity: 'Paper products',
      factor: 0.94,
      unit: 'kg',
      source: 'UK DEFRA 2024',
      notes: 'Virgin paper. Recycled paper ~0.61 kgCO2e/kg.',
    },
    {
      activity: 'Food and catering services',
      factor: 0.52,
      unit: 'EUR',
      source: 'UK DEFRA 2024 EEIO',
    },
    {
      activity: 'Electrical equipment',
      factor: 0.38,
      unit: 'EUR',
      source: 'UK DEFRA 2024 EEIO',
    },
  ],

  cat_2_capital_goods: [
    {
      activity: 'Average capital expenditure',
      factor: 0.45,
      unit: 'EUR',
      source: 'UK DEFRA 2024 EEIO',
      notes: 'Use asset-specific factors for large purchases.',
    },
    {
      activity: 'Construction and buildings',
      factor: 0.54,
      unit: 'EUR',
      source: 'UK DEFRA 2024 EEIO',
    },
    {
      activity: 'Vehicles and transport equipment',
      factor: 0.39,
      unit: 'EUR',
      source: 'UK DEFRA 2024 EEIO',
    },
    {
      activity: 'Machinery and industrial equipment',
      factor: 0.41,
      unit: 'EUR',
      source: 'UK DEFRA 2024 EEIO',
    },
  ],

  cat_3_fuel_energy: [
    {
      activity: 'Electricity (UK grid average, T&D losses)',
      factor: 0.019,
      unit: 'kWh',
      source: 'UK DEFRA 2024',
      notes: 'Transmission and distribution losses only.',
    },
    {
      activity: 'Natural gas (WTT)',
      factor: 0.032,
      unit: 'kWh',
      source: 'UK DEFRA 2024',
      notes: 'Well-to-tank upstream emissions.',
    },
    {
      activity: 'Diesel (WTT)',
      factor: 0.606,
      unit: 'litre',
      source: 'UK DEFRA 2024',
      notes: 'Well-to-tank upstream emissions.',
    },
    {
      activity: 'Petrol/gasoline (WTT)',
      factor: 0.539,
      unit: 'litre',
      source: 'UK DEFRA 2024',
      notes: 'Well-to-tank upstream emissions.',
    },
  ],

  cat_4_upstream_transport: [
    {
      activity: 'Road freight (HGV, average laden)',
      factor: 0.107,
      unit: 'tonne-km',
      source: 'UK DEFRA 2024',
    },
    {
      activity: 'Rail freight',
      factor: 0.027,
      unit: 'tonne-km',
      source: 'UK DEFRA 2024',
    },
    {
      activity: 'Sea freight (container ship, average)',
      factor: 0.016,
      unit: 'tonne-km',
      source: 'UK DEFRA 2024',
    },
    {
      activity: 'Air freight (long-haul)',
      factor: 0.602,
      unit: 'tonne-km',
      source: 'UK DEFRA 2024',
      notes: 'Includes radiative forcing uplift.',
    },
    {
      activity: 'Van delivery (average)',
      factor: 0.241,
      unit: 'tonne-km',
      source: 'UK DEFRA 2024',
    },
  ],

  cat_5_waste: [
    {
      activity: 'Municipal waste (landfill)',
      factor: 446,
      unit: 'tonne',
      source: 'UK DEFRA 2024',
    },
    {
      activity: 'Municipal waste (incineration)',
      factor: 21.3,
      unit: 'tonne',
      source: 'UK DEFRA 2024',
    },
    {
      activity: 'Paper/cardboard (recycling)',
      factor: 21.3,
      unit: 'tonne',
      source: 'UK DEFRA 2024',
    },
    {
      activity: 'Plastics (recycling)',
      factor: 21.3,
      unit: 'tonne',
      source: 'UK DEFRA 2024',
    },
    {
      activity: 'WEEE/electrical waste (recycling)',
      factor: 21.3,
      unit: 'tonne',
      source: 'UK DEFRA 2024',
    },
  ],

  cat_6_business_travel: [
    {
      activity: 'Short-haul flights (economy)',
      factor: 0.151,
      unit: 'passenger-km',
      source: 'UK DEFRA 2024',
    },
    {
      activity: 'Long-haul flights (economy)',
      factor: 0.148,
      unit: 'passenger-km',
      source: 'UK DEFRA 2024',
    },
    {
      activity: 'Medium car (diesel)',
      factor: 0.168,
      unit: 'km',
      source: 'UK DEFRA 2024',
    },
    {
      activity: 'Rail (national average)',
      factor: 0.035,
      unit: 'passenger-km',
      source: 'UK DEFRA 2024',
    },
    {
      activity: 'Hotel night (average)',
      factor: 11.5,
      unit: 'night',
      source: 'UK DEFRA 2024',
    },
  ],

  cat_7_employee_commute: [
    {
      activity: 'Car (average petrol)',
      factor: 0.174,
      unit: 'km',
      source: 'UK DEFRA 2024',
    },
    {
      activity: 'Car (average diesel)',
      factor: 0.168,
      unit: 'km',
      source: 'UK DEFRA 2024',
    },
    {
      activity: 'Bus (average local)',
      factor: 0.103,
      unit: 'passenger-km',
      source: 'UK DEFRA 2024',
    },
    {
      activity: 'Rail (national average)',
      factor: 0.035,
      unit: 'passenger-km',
      source: 'UK DEFRA 2024',
    },
    {
      activity: 'Bicycle/walking',
      factor: 0,
      unit: 'km',
      source: 'UK DEFRA 2024',
      notes: 'Zero direct emissions.',
    },
  ],

  cat_8_upstream_leased: [
    {
      activity: 'Office space (average, electricity)',
      factor: 0.207,
      unit: 'kWh',
      source: 'UK DEFRA 2024',
      notes: 'UK grid average electricity factor.',
    },
    {
      activity: 'Office space (average, gas heating)',
      factor: 0.183,
      unit: 'kWh',
      source: 'UK DEFRA 2024',
    },
    {
      activity: 'Warehouse/industrial (electricity)',
      factor: 0.207,
      unit: 'kWh',
      source: 'UK DEFRA 2024',
    },
  ],

  cat_9_downstream_transport: [
    {
      activity: 'Road freight (HGV, average laden)',
      factor: 0.107,
      unit: 'tonne-km',
      source: 'UK DEFRA 2024',
    },
    {
      activity: 'Courier/parcel delivery (van)',
      factor: 0.241,
      unit: 'tonne-km',
      source: 'UK DEFRA 2024',
    },
    {
      activity: 'Sea freight (container ship, average)',
      factor: 0.016,
      unit: 'tonne-km',
      source: 'UK DEFRA 2024',
    },
  ],

  cat_10_processing: [
    {
      activity: 'Average manufacturing energy use',
      factor: 0.38,
      unit: 'EUR',
      source: 'UK DEFRA 2024 EEIO',
      notes: 'Spend-based estimate. Use process-specific data where available.',
    },
    {
      activity: 'Chemical processing',
      factor: 0.47,
      unit: 'EUR',
      source: 'UK DEFRA 2024 EEIO',
    },
    {
      activity: 'Metal processing/fabrication',
      factor: 0.52,
      unit: 'EUR',
      source: 'UK DEFRA 2024 EEIO',
    },
  ],

  cat_11_use_of_sold: [
    {
      activity: 'Electricity consumption (UK grid)',
      factor: 0.207,
      unit: 'kWh',
      source: 'UK DEFRA 2024',
      notes: 'For products that consume electricity during use.',
    },
    {
      activity: 'Natural gas consumption',
      factor: 0.183,
      unit: 'kWh',
      source: 'UK DEFRA 2024',
      notes: 'For gas-burning products.',
    },
    {
      activity: 'Petrol consumption',
      factor: 2.315,
      unit: 'litre',
      source: 'UK DEFRA 2024',
      notes: 'For petrol-powered products (e.g., vehicles, generators).',
    },
  ],

  cat_12_end_of_life: [
    {
      activity: 'Landfill (mixed municipal waste)',
      factor: 446,
      unit: 'tonne',
      source: 'UK DEFRA 2024',
    },
    {
      activity: 'Incineration (mixed municipal waste)',
      factor: 21.3,
      unit: 'tonne',
      source: 'UK DEFRA 2024',
    },
    {
      activity: 'Recycling (average)',
      factor: 21.3,
      unit: 'tonne',
      source: 'UK DEFRA 2024',
    },
    {
      activity: 'Composting',
      factor: 10.2,
      unit: 'tonne',
      source: 'UK DEFRA 2024',
    },
  ],

  cat_13_downstream_leased: [
    {
      activity: 'Leased office space (electricity)',
      factor: 0.207,
      unit: 'kWh',
      source: 'UK DEFRA 2024',
      notes: 'UK grid average. Adjust for tenant country.',
    },
    {
      activity: 'Leased office space (gas heating)',
      factor: 0.183,
      unit: 'kWh',
      source: 'UK DEFRA 2024',
    },
    {
      activity: 'Leased retail space (electricity)',
      factor: 0.207,
      unit: 'kWh',
      source: 'UK DEFRA 2024',
    },
  ],

  cat_14_franchises: [
    {
      activity: 'Franchise electricity consumption',
      factor: 0.207,
      unit: 'kWh',
      source: 'UK DEFRA 2024',
    },
    {
      activity: 'Franchise gas consumption',
      factor: 0.183,
      unit: 'kWh',
      source: 'UK DEFRA 2024',
    },
    {
      activity: 'Franchise average spend-based',
      factor: 0.42,
      unit: 'EUR',
      source: 'UK DEFRA 2024 EEIO',
      notes: 'Use only when specific energy data is unavailable.',
    },
  ],

  cat_15_investments: [
    {
      activity: 'Average equity investment',
      factor: 0.31,
      unit: 'EUR',
      source: 'UK DEFRA 2024 EEIO',
      notes: 'PCAF-aligned. Use investee-specific data where available.',
    },
    {
      activity: 'Listed equities (average)',
      factor: 0.28,
      unit: 'EUR',
      source: 'UK DEFRA 2024 EEIO',
    },
    {
      activity: 'Real estate investment',
      factor: 0.35,
      unit: 'EUR',
      source: 'UK DEFRA 2024 EEIO',
    },
    {
      activity: 'Corporate bonds (average)',
      factor: 0.25,
      unit: 'EUR',
      source: 'UK DEFRA 2024 EEIO',
    },
  ],
};

/**
 * Get emission factors for a specific Scope 3 category.
 * Category keys match the Scope3Category enum values.
 */
export function getFactorsForCategory(
  category: string,
): EmissionFactor[] | undefined {
  return DEFRA_2024_FACTORS[category];
}

/**
 * Get all emission factors grouped by category.
 */
export function getAllFactors(): Record<string, EmissionFactor[]> {
  return DEFRA_2024_FACTORS;
}

/**
 * Available category keys matching the Scope3Category Prisma enum.
 */
export const DEFRA_CATEGORIES = Object.keys(DEFRA_2024_FACTORS);
