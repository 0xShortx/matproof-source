// ─────────────────────────────────────────────────────────────────────────────
// ESRS Disclosure Requirements — Master Template
// Maps each material ESRS topic to its required disclosures.
// Used by seedDisclosuresFromDma() to auto-create disclosure stubs.
//
// Source: ESRS Delegated Act (EU) 2023/2772, Annex I
// ─────────────────────────────────────────────────────────────────────────────

export interface EsrsDisclosureTemplate {
  ref: string;
  title: string;
  paragraph: string;
  dataPoints: string[];
  isQuantitative: boolean;
}

/**
 * Keys match the EsrsStandard enum values from Prisma (e.g. "esrs_e1").
 * Each entry lists all disclosure requirements for that ESRS topic.
 */
export const ESRS_DISCLOSURE_REQUIREMENTS: Record<
  string,
  EsrsDisclosureTemplate[]
> = {
  esrs_e1: [
    {
      ref: 'E1-1',
      title: 'Transition plan for climate change mitigation',
      paragraph: 'ESRS E1 para 14-16',
      dataPoints: [
        'Climate transition plan adopted',
        'GHG reduction targets',
        'Decarbonisation levers',
      ],
      isQuantitative: false,
    },
    {
      ref: 'E1-2',
      title: 'Policies related to climate change mitigation and adaptation',
      paragraph: 'ESRS E1 para 22-23',
      dataPoints: ['Climate policy scope', 'Third-party standards applied'],
      isQuantitative: false,
    },
    {
      ref: 'E1-3',
      title: 'Actions and resources in relation to climate change',
      paragraph: 'ESRS E1 para 26-28',
      dataPoints: ['Key actions', 'CapEx/OpEx for actions'],
      isQuantitative: true,
    },
    {
      ref: 'E1-4',
      title: 'Targets related to climate change mitigation and adaptation',
      paragraph: 'ESRS E1 para 30-33',
      dataPoints: [
        'GHG reduction target %',
        'Target year',
        'Base year',
        'Science-based flag',
      ],
      isQuantitative: true,
    },
    {
      ref: 'E1-5',
      title: 'Energy consumption and mix',
      paragraph: 'ESRS E1 para 35-39',
      dataPoints: [
        'Total energy MWh',
        'Renewable %',
        'Non-renewable breakdown',
      ],
      isQuantitative: true,
    },
    {
      ref: 'E1-6',
      title: 'Gross Scopes 1, 2, 3 and Total GHG emissions',
      paragraph: 'ESRS E1 para 44-55',
      dataPoints: [
        'Scope 1 tCO2e',
        'Scope 2 location tCO2e',
        'Scope 2 market tCO2e',
        'Scope 3 by category',
        'Total GHG',
      ],
      isQuantitative: true,
    },
    {
      ref: 'E1-7',
      title: 'GHG removals and GHG mitigation projects',
      paragraph: 'ESRS E1 para 56-58',
      dataPoints: ['Removals tCO2e', 'Carbon credits purchased'],
      isQuantitative: true,
    },
    {
      ref: 'E1-8',
      title: 'Internal carbon pricing',
      paragraph: 'ESRS E1 para 60-61',
      dataPoints: ['Carbon price EUR/tCO2e', 'Scope of application'],
      isQuantitative: true,
    },
    {
      ref: 'E1-9',
      title: 'Anticipated financial effects from climate change',
      paragraph: 'ESRS E1 para 64-68',
      dataPoints: [
        'Physical risk exposure',
        'Transition risk exposure',
        'Climate opportunities',
      ],
      isQuantitative: true,
    },
  ],

  esrs_e2: [
    {
      ref: 'E2-1',
      title: 'Policies related to pollution',
      paragraph: 'ESRS E2 para 9-11',
      dataPoints: ['Pollution policy', 'Substances of concern list'],
      isQuantitative: false,
    },
    {
      ref: 'E2-2',
      title: 'Actions and resources related to pollution',
      paragraph: 'ESRS E2 para 14-16',
      dataPoints: ['Key actions', 'Resources allocated'],
      isQuantitative: false,
    },
    {
      ref: 'E2-3',
      title: 'Targets related to pollution',
      paragraph: 'ESRS E2 para 19-21',
      dataPoints: ['Reduction targets', 'Timeline'],
      isQuantitative: true,
    },
    {
      ref: 'E2-4',
      title: 'Pollution of air, water and soil',
      paragraph: 'ESRS E2 para 24-28',
      dataPoints: [
        'Air pollutants kg',
        'Water pollutants kg',
        'Soil pollutants kg',
      ],
      isQuantitative: true,
    },
    {
      ref: 'E2-5',
      title:
        'Substances of concern and substances of very high concern',
      paragraph: 'ESRS E2 para 30-33',
      dataPoints: ['SVHC usage tonnes', 'SVHC in products'],
      isQuantitative: true,
    },
    {
      ref: 'E2-6',
      title: 'Anticipated financial effects from pollution',
      paragraph: 'ESRS E2 para 36-39',
      dataPoints: ['Financial exposure'],
      isQuantitative: true,
    },
  ],

  esrs_e3: [
    {
      ref: 'E3-1',
      title: 'Policies related to water and marine resources',
      paragraph: 'ESRS E3 para 9-11',
      dataPoints: ['Water policy'],
      isQuantitative: false,
    },
    {
      ref: 'E3-2',
      title:
        'Actions and resources related to water and marine resources',
      paragraph: 'ESRS E3 para 14-16',
      dataPoints: ['Key actions'],
      isQuantitative: false,
    },
    {
      ref: 'E3-3',
      title: 'Targets related to water and marine resources',
      paragraph: 'ESRS E3 para 19-21',
      dataPoints: ['Water reduction targets'],
      isQuantitative: true,
    },
    {
      ref: 'E3-4',
      title: 'Water consumption',
      paragraph: 'ESRS E3 para 24-28',
      dataPoints: [
        'Total water m3',
        'Water-stressed areas m3',
        'Recycled %',
      ],
      isQuantitative: true,
    },
    {
      ref: 'E3-5',
      title: 'Anticipated financial effects from water',
      paragraph: 'ESRS E3 para 31-34',
      dataPoints: ['Financial exposure'],
      isQuantitative: true,
    },
  ],

  esrs_e4: [
    {
      ref: 'E4-1',
      title: 'Transition plan on biodiversity and ecosystems',
      paragraph: 'ESRS E4 para 11-13',
      dataPoints: ['Biodiversity transition plan'],
      isQuantitative: false,
    },
    {
      ref: 'E4-2',
      title: 'Policies related to biodiversity and ecosystems',
      paragraph: 'ESRS E4 para 17-19',
      dataPoints: ['Biodiversity policy'],
      isQuantitative: false,
    },
    {
      ref: 'E4-3',
      title: 'Actions and resources related to biodiversity',
      paragraph: 'ESRS E4 para 22-24',
      dataPoints: ['Key actions'],
      isQuantitative: false,
    },
    {
      ref: 'E4-4',
      title: 'Targets related to biodiversity and ecosystems',
      paragraph: 'ESRS E4 para 27-29',
      dataPoints: ['No net loss target'],
      isQuantitative: true,
    },
    {
      ref: 'E4-5',
      title: 'Impact metrics related to biodiversity',
      paragraph: 'ESRS E4 para 32-37',
      dataPoints: ['Land use change ha', 'Sites near protected areas'],
      isQuantitative: true,
    },
    {
      ref: 'E4-6',
      title: 'Anticipated financial effects from biodiversity',
      paragraph: 'ESRS E4 para 40-43',
      dataPoints: ['Financial exposure'],
      isQuantitative: true,
    },
  ],

  esrs_e5: [
    {
      ref: 'E5-1',
      title: 'Policies related to resource use and circular economy',
      paragraph: 'ESRS E5 para 10-12',
      dataPoints: ['Circular economy policy'],
      isQuantitative: false,
    },
    {
      ref: 'E5-2',
      title: 'Actions and resources related to resource use',
      paragraph: 'ESRS E5 para 15-17',
      dataPoints: ['Key actions'],
      isQuantitative: false,
    },
    {
      ref: 'E5-3',
      title: 'Targets related to resource use and circular economy',
      paragraph: 'ESRS E5 para 20-22',
      dataPoints: ['Waste reduction targets'],
      isQuantitative: true,
    },
    {
      ref: 'E5-4',
      title: 'Resource inflows',
      paragraph: 'ESRS E5 para 25-28',
      dataPoints: [
        'Total material input tonnes',
        'Recycled input %',
        'Renewable input %',
      ],
      isQuantitative: true,
    },
    {
      ref: 'E5-5',
      title: 'Resource outflows',
      paragraph: 'ESRS E5 para 31-35',
      dataPoints: [
        'Total waste tonnes',
        'Hazardous waste %',
        'Recycled %',
        'Landfill %',
      ],
      isQuantitative: true,
    },
    {
      ref: 'E5-6',
      title: 'Anticipated financial effects from resource use',
      paragraph: 'ESRS E5 para 38-41',
      dataPoints: ['Financial exposure'],
      isQuantitative: true,
    },
  ],

  esrs_s1: [
    {
      ref: 'S1-1',
      title: 'Policies related to own workforce',
      paragraph: 'ESRS S1 para 19-21',
      dataPoints: [
        'HR policies',
        'H&S policy',
        'Anti-discrimination policy',
      ],
      isQuantitative: false,
    },
    {
      ref: 'S1-2',
      title: 'Processes for engaging with own workers',
      paragraph: 'ESRS S1 para 24-27',
      dataPoints: ['Worker engagement process', 'Works council'],
      isQuantitative: false,
    },
    {
      ref: 'S1-3',
      title:
        'Processes to remediate negative impacts on own workforce',
      paragraph: 'ESRS S1 para 30-32',
      dataPoints: ['Grievance mechanism', 'Remediation process'],
      isQuantitative: false,
    },
    {
      ref: 'S1-4',
      title:
        'Taking action on material impacts on own workforce',
      paragraph: 'ESRS S1 para 35-38',
      dataPoints: ['Key actions', 'Resources allocated'],
      isQuantitative: false,
    },
    {
      ref: 'S1-5',
      title:
        'Targets related to managing impacts on own workforce',
      paragraph: 'ESRS S1 para 41-43',
      dataPoints: ['Workforce targets'],
      isQuantitative: true,
    },
    {
      ref: 'S1-6',
      title: 'Characteristics of the undertaking employees',
      paragraph: 'ESRS S1 para 46-52',
      dataPoints: [
        'Total FTE',
        'Permanent/temporary split',
        'Gender split',
        'Country breakdown',
      ],
      isQuantitative: true,
    },
    {
      ref: 'S1-7',
      title: 'Characteristics of non-employee workers',
      paragraph: 'ESRS S1 para 55-57',
      dataPoints: ['Contractors FTE', 'Self-employed FTE'],
      isQuantitative: true,
    },
    {
      ref: 'S1-8',
      title: 'Collective bargaining coverage',
      paragraph: 'ESRS S1 para 60-62',
      dataPoints: ['CBA coverage %', 'Social dialogue'],
      isQuantitative: true,
    },
    {
      ref: 'S1-9',
      title: 'Diversity metrics',
      paragraph: 'ESRS S1 para 64-66',
      dataPoints: [
        'Gender pay gap %',
        'Female in management %',
        'Age distribution',
      ],
      isQuantitative: true,
    },
    {
      ref: 'S1-10',
      title: 'Adequate wages',
      paragraph: 'ESRS S1 para 69-71',
      dataPoints: ['Living wage compliance %'],
      isQuantitative: true,
    },
    {
      ref: 'S1-11',
      title: 'Social protection',
      paragraph: 'ESRS S1 para 74-76',
      dataPoints: ['Social protection coverage %'],
      isQuantitative: true,
    },
    {
      ref: 'S1-12',
      title: 'Persons with disabilities',
      paragraph: 'ESRS S1 para 79-81',
      dataPoints: ['Disability employment %'],
      isQuantitative: true,
    },
    {
      ref: 'S1-13',
      title: 'Training and skills development',
      paragraph: 'ESRS S1 para 83-85',
      dataPoints: ['Training hours/FTE', 'Training spend'],
      isQuantitative: true,
    },
    {
      ref: 'S1-14',
      title: 'Health and safety metrics',
      paragraph: 'ESRS S1 para 88-91',
      dataPoints: ['Work accidents', 'Fatalities', 'LTIFR', 'Lost days'],
      isQuantitative: true,
    },
    {
      ref: 'S1-15',
      title: 'Work-life balance',
      paragraph: 'ESRS S1 para 93-95',
      dataPoints: ['Family leave uptake %'],
      isQuantitative: true,
    },
    {
      ref: 'S1-16',
      title: 'Remuneration metrics',
      paragraph: 'ESRS S1 para 97-100',
      dataPoints: ['Gender pay gap %', 'CEO-to-median ratio'],
      isQuantitative: true,
    },
    {
      ref: 'S1-17',
      title:
        'Incidents and complaints and severe human rights impacts',
      paragraph: 'ESRS S1 para 103-106',
      dataPoints: ['Incidents count', 'Severe impacts', 'Fines EUR'],
      isQuantitative: true,
    },
  ],

  esrs_s2: [
    {
      ref: 'S2-1',
      title: 'Policies related to value chain workers',
      paragraph: 'ESRS S2 para 14-16',
      dataPoints: ['Supply chain labor policy'],
      isQuantitative: false,
    },
    {
      ref: 'S2-2',
      title:
        'Processes for engaging with value chain workers',
      paragraph: 'ESRS S2 para 19-21',
      dataPoints: ['Engagement process'],
      isQuantitative: false,
    },
    {
      ref: 'S2-3',
      title:
        'Processes to remediate negative impacts on value chain workers',
      paragraph: 'ESRS S2 para 24-26',
      dataPoints: ['Remediation channels'],
      isQuantitative: false,
    },
    {
      ref: 'S2-4',
      title:
        'Taking action on material impacts on value chain workers',
      paragraph: 'ESRS S2 para 29-32',
      dataPoints: ['Key actions', 'Due diligence scope'],
      isQuantitative: false,
    },
    {
      ref: 'S2-5',
      title:
        'Targets related to managing impacts on value chain workers',
      paragraph: 'ESRS S2 para 35-37',
      dataPoints: ['Targets'],
      isQuantitative: true,
    },
  ],

  esrs_s3: [
    {
      ref: 'S3-1',
      title: 'Policies related to affected communities',
      paragraph: 'ESRS S3 para 13-15',
      dataPoints: ['Community engagement policy'],
      isQuantitative: false,
    },
    {
      ref: 'S3-2',
      title: 'Processes for engaging with affected communities',
      paragraph: 'ESRS S3 para 18-20',
      dataPoints: ['Engagement mechanisms'],
      isQuantitative: false,
    },
    {
      ref: 'S3-3',
      title:
        'Processes to remediate negative impacts on affected communities',
      paragraph: 'ESRS S3 para 23-25',
      dataPoints: ['Community grievance mechanism'],
      isQuantitative: false,
    },
    {
      ref: 'S3-4',
      title:
        'Taking action on material impacts on affected communities',
      paragraph: 'ESRS S3 para 28-30',
      dataPoints: ['Key actions'],
      isQuantitative: false,
    },
    {
      ref: 'S3-5',
      title:
        'Targets related to managing impacts on affected communities',
      paragraph: 'ESRS S3 para 33-35',
      dataPoints: ['Community targets'],
      isQuantitative: true,
    },
  ],

  esrs_s4: [
    {
      ref: 'S4-1',
      title: 'Policies related to consumers and end-users',
      paragraph: 'ESRS S4 para 13-15',
      dataPoints: ['Consumer protection policy'],
      isQuantitative: false,
    },
    {
      ref: 'S4-2',
      title:
        'Processes for engaging with consumers and end-users',
      paragraph: 'ESRS S4 para 18-20',
      dataPoints: ['Consumer engagement'],
      isQuantitative: false,
    },
    {
      ref: 'S4-3',
      title:
        'Processes to remediate negative impacts on consumers',
      paragraph: 'ESRS S4 para 23-25',
      dataPoints: ['Product recall process', 'Complaint handling'],
      isQuantitative: false,
    },
    {
      ref: 'S4-4',
      title:
        'Taking action on material impacts on consumers',
      paragraph: 'ESRS S4 para 28-30',
      dataPoints: ['Key actions'],
      isQuantitative: false,
    },
    {
      ref: 'S4-5',
      title:
        'Targets related to managing impacts on consumers',
      paragraph: 'ESRS S4 para 33-35',
      dataPoints: ['Consumer safety targets'],
      isQuantitative: true,
    },
  ],

  esrs_g1: [
    {
      ref: 'G1-1',
      title: 'Business conduct policies and corporate culture',
      paragraph: 'ESRS G1 para 10-12',
      dataPoints: [
        'Code of conduct',
        'Anti-corruption policy',
        'Whistleblower mechanism',
      ],
      isQuantitative: false,
    },
    {
      ref: 'G1-2',
      title: 'Management of relationships with suppliers',
      paragraph: 'ESRS G1 para 15-17',
      dataPoints: ['Supplier payment terms days', 'Late payment %'],
      isQuantitative: true,
    },
    {
      ref: 'G1-3',
      title: 'Prevention and detection of corruption and bribery',
      paragraph: 'ESRS G1 para 20-23',
      dataPoints: [
        'Anti-corruption training %',
        'Investigations initiated',
      ],
      isQuantitative: true,
    },
    {
      ref: 'G1-4',
      title: 'Incidents of corruption or bribery',
      paragraph: 'ESRS G1 para 24-26',
      dataPoints: [
        'Confirmed incidents',
        'Legal proceedings',
        'Fines EUR',
      ],
      isQuantitative: true,
    },
    {
      ref: 'G1-5',
      title: 'Political influence and lobbying activities',
      paragraph: 'ESRS G1 para 28-30',
      dataPoints: [
        'Political contributions EUR',
        'Lobbying spend EUR',
        'Trade association memberships',
      ],
      isQuantitative: true,
    },
    {
      ref: 'G1-6',
      title: 'Payment practices',
      paragraph: 'ESRS G1 para 33-35',
      dataPoints: ['Average payment time days', 'Late payment rate %'],
      isQuantitative: true,
    },
  ],
};
