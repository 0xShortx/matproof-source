import { Injectable, NotFoundException } from '@nestjs/common';
import { resolveAiRouting } from '../ai/confidential-routing';
import { db, EsrsStandard, Scope3Category } from '@matproof/db';
import jsPDF from 'jspdf';
import * as XLSX from 'xlsx';
import { generateText } from 'ai';
import { aiModel } from '@matproof/ai';
import { CreateDisclosureDto } from './dto/create-disclosure.dto';
import { UpdateDisclosureDto } from './dto/update-disclosure.dto';
import { UpsertGovernanceDto } from './dto/upsert-governance.dto';
import { UpsertGhgDto } from './dto/upsert-ghg.dto';
import { UpsertScope3Dto } from './dto/upsert-scope3.dto';
import { UpsertAssuranceDto } from './dto/upsert-assurance.dto';
import { UpdateAssuranceDto } from './dto/update-assurance.dto';
import { ESRS_XBRL_MAPPINGS } from './xbrl/csrd-xbrl-mapper';
import { ESRS_DISCLOSURE_REQUIREMENTS } from './esrs-disclosure-templates';

@Injectable()
export class CsrdOwnService {
  // ─── Disclosures ────────────────────────────────────────────────────────────

  async getDisclosures(
    organizationId: string,
    year?: number,
    standard?: EsrsStandard,
  ) {
    return db.csrdDisclosure.findMany({
      where: {
        organizationId,
        ...(year !== undefined && { reportingYear: year }),
        ...(standard !== undefined && { esrsStandard: standard }),
      },
      orderBy: [{ esrsStandard: 'asc' }, { disclosureRef: 'asc' }],
    });
  }

  async getDisclosureProgress(organizationId: string, year: number) {
    const disclosures = await db.csrdDisclosure.findMany({
      where: { organizationId, reportingYear: year },
      select: { esrsStandard: true, status: true },
    });

    // Group by standard and calculate completion
    const byStandard = new Map<
      EsrsStandard,
      { total: number; completed: number }
    >();

    for (const d of disclosures) {
      const entry = byStandard.get(d.esrsStandard) ?? {
        total: 0,
        completed: 0,
      };
      entry.total += 1;
      if (d.status === 'approved' || d.status === 'published') {
        entry.completed += 1;
      }
      byStandard.set(d.esrsStandard, entry);
    }

    return Array.from(byStandard.entries()).map(
      ([standard, { total, completed }]) => ({
        standard,
        total,
        completed,
        percentage: total > 0 ? Math.round((completed / total) * 100) : 0,
      }),
    );
  }

  async createDisclosure(organizationId: string, dto: CreateDisclosureDto) {
    return db.csrdDisclosure.create({
      data: {
        organizationId,
        esrsStandard: dto.esrsStandard,
        disclosureRef: dto.disclosureRef,
        disclosureTitle: dto.disclosureTitle,
        narrativeResponse: dto.narrativeResponse,
        dataPoints: dto.dataPoints ?? undefined,
        status: dto.status ?? 'not_started',
        reportingYear: dto.reportingYear,
      },
    });
  }

  async updateDisclosure(
    id: string,
    organizationId: string,
    dto: UpdateDisclosureDto,
  ) {
    // Verify ownership
    const existing = await db.csrdDisclosure.findFirst({
      where: { id, organizationId },
    });

    if (!existing) {
      throw new NotFoundException(`Disclosure ${id} not found`);
    }

    return db.csrdDisclosure.update({
      where: { id },
      data: {
        ...(dto.narrativeResponse !== undefined && {
          narrativeResponse: dto.narrativeResponse,
        }),
        ...(dto.dataPoints !== undefined && { dataPoints: dto.dataPoints }),
        ...(dto.xbrlTags !== undefined && { xbrlTags: dto.xbrlTags }),
        ...(dto.status !== undefined && { status: dto.status }),
        ...(dto.evidenceNotes !== undefined && {
          evidenceNotes: dto.evidenceNotes,
        }),
        ...(dto.reviewNotes !== undefined && { reviewNotes: dto.reviewNotes }),
      },
    });
  }

  // ─── Seed Disclosures from DMA ──────────────────────────────────────────────

  async seedDisclosuresFromDma(
    organizationId: string,
    reportingYear: number,
  ) {
    // Fetch the DMA assessment for this org + year
    const dma = await db.csrdDmaAssessment.findUnique({
      where: {
        organizationId_reportingYear: { organizationId, reportingYear },
      },
    });

    if (!dma) {
      throw new NotFoundException(
        `No DMA assessment found for year ${reportingYear}`,
      );
    }

    const topics = (dma.topics ?? {}) as Record<string, string>;
    const materialTopics = Object.entries(topics)
      .filter(([_, status]) => status === 'material')
      .map(([topic]) => topic);

    let created = 0;

    for (const topic of materialTopics) {
      const templates = ESRS_DISCLOSURE_REQUIREMENTS[topic];
      if (!templates) continue;

      for (const tmpl of templates) {
        // Check if this disclosure already exists (by org + year + standard + ref)
        const existing = await db.csrdDisclosure.findFirst({
          where: {
            organizationId,
            reportingYear,
            esrsStandard: topic as EsrsStandard,
            disclosureRef: tmpl.ref,
          },
        });

        if (existing) continue;

        await db.csrdDisclosure.create({
          data: {
            organizationId,
            reportingYear,
            esrsStandard: topic as EsrsStandard,
            disclosureRef: tmpl.ref,
            disclosureTitle: tmpl.title,
            esrsParagraph: tmpl.paragraph,
            requiredDataPoints: tmpl.dataPoints,
            isQuantitative: tmpl.isQuantitative,
            status: 'not_started',
          },
        });
        created++;
      }
    }

    return {
      created,
      materialTopics,
      totalDisclosures: materialTopics.reduce((sum, topic) => {
        const templates = ESRS_DISCLOSURE_REQUIREMENTS[topic];
        return sum + (templates?.length ?? 0);
      }, 0),
    };
  }

  // ─── Governance ─────────────────────────────────────────────────────────────

  async getGovernance(organizationId: string, year: number) {
    return db.csrdGovernance.findFirst({
      where: { organizationId, reportingYear: year },
    });
  }

  async upsertGovernance(organizationId: string, dto: UpsertGovernanceDto) {
    const { reportingYear, ...fields } = dto;

    return db.csrdGovernance.upsert({
      where: {
        organizationId_reportingYear: {
          organizationId,
          reportingYear,
        },
      },
      create: {
        organizationId,
        reportingYear,
        ...fields,
      },
      update: fields,
    });
  }

  // ─── GHG ────────────────────────────────────────────────────────────────────

  async getGhg(organizationId: string, year: number) {
    return db.csrdOwnGhg.findFirst({
      where: { organizationId, reportingYear: year },
    });
  }

  async upsertGhg(organizationId: string, dto: UpsertGhgDto) {
    const { reportingYear, ...fields } = dto;

    return db.csrdOwnGhg.upsert({
      where: {
        organizationId_reportingYear: {
          organizationId,
          reportingYear,
        },
      },
      create: {
        organizationId,
        reportingYear,
        ...fields,
      },
      update: fields,
    });
  }

  // ─── Scope 3 ──────────────────────────────────────────────────────────────

  async getScope3(organizationId: string, year: number) {
    return db.csrdOwnScope3.findMany({
      where: { organizationId, reportingYear: year },
      orderBy: { category: 'asc' },
    });
  }

  async upsertScope3(organizationId: string, dto: UpsertScope3Dto) {
    const totalEmissionsTco2e =
      (dto.activityAmount * dto.emissionFactorKgCo2e) / 1000;

    return db.csrdOwnScope3.upsert({
      where: {
        organizationId_reportingYear_category: {
          organizationId,
          reportingYear: dto.reportingYear,
          category: dto.category as Scope3Category,
        },
      },
      create: {
        organizationId,
        reportingYear: dto.reportingYear,
        category: dto.category as Scope3Category,
        activityAmount: dto.activityAmount,
        activityUnit: dto.activityUnit,
        emissionFactorKgCo2e: dto.emissionFactorKgCo2e,
        emissionFactorSource: dto.emissionFactorSource,
        totalEmissionsTco2e,
        calculationMethod: dto.calculationMethod ?? 'spend_based',
        dataQuality: dto.dataQuality ?? 'no_data',
        isMaterialCategory: dto.isMaterialCategory ?? false,
        notes: dto.notes ?? null,
      },
      update: {
        activityAmount: dto.activityAmount,
        activityUnit: dto.activityUnit,
        emissionFactorKgCo2e: dto.emissionFactorKgCo2e,
        emissionFactorSource: dto.emissionFactorSource,
        totalEmissionsTco2e,
        ...(dto.calculationMethod !== undefined && {
          calculationMethod: dto.calculationMethod,
        }),
        ...(dto.dataQuality !== undefined && {
          dataQuality: dto.dataQuality,
        }),
        ...(dto.isMaterialCategory !== undefined && {
          isMaterialCategory: dto.isMaterialCategory,
        }),
        ...(dto.notes !== undefined && { notes: dto.notes }),
      },
    });
  }

  async deleteScope3(id: string, organizationId: string) {
    const existing = await db.csrdOwnScope3.findFirst({
      where: { id, organizationId },
    });

    if (!existing) {
      throw new NotFoundException(`Scope 3 record ${id} not found`);
    }

    return db.csrdOwnScope3.delete({ where: { id } });
  }

  async getScope3Summary(organizationId: string, year: number) {
    const records = await db.csrdOwnScope3.findMany({
      where: { organizationId, reportingYear: year },
    });

    const totalEmissions = records.reduce(
      (sum, r) => sum + r.totalEmissionsTco2e,
      0,
    );

    const byCategory: Record<string, number> = {};
    const byDataQuality: Record<string, number> = {};
    const materialCategories: string[] = [];

    for (const r of records) {
      byCategory[r.category] = r.totalEmissionsTco2e;
      byDataQuality[r.dataQuality] =
        (byDataQuality[r.dataQuality] ?? 0) + 1;
      if (r.isMaterialCategory) {
        materialCategories.push(r.category);
      }
    }

    return {
      totalEmissions: Math.round(totalEmissions * 100) / 100,
      categoriesFilled: records.length,
      totalCategories: 15,
      byCategory,
      byDataQuality,
      materialCategories,
    };
  }

  // ─── Assurance ─────────────────────────────────────────────────────────────

  async getAssurance(organizationId: string, year: number) {
    return db.csrdAssuranceEngagement.findFirst({
      where: { organizationId, reportingYear: year },
    });
  }

  async upsertAssurance(organizationId: string, dto: UpsertAssuranceDto) {
    return db.csrdAssuranceEngagement.upsert({
      where: {
        organizationId_reportingYear: {
          organizationId,
          reportingYear: dto.reportingYear,
        },
      },
      create: {
        organizationId,
        reportingYear: dto.reportingYear,
        assuranceProvider: dto.assuranceProvider,
        assuranceLevel: dto.assuranceLevel as any,
        scope: dto.scope ?? null,
        notes: dto.notes ?? null,
      },
      update: {
        assuranceProvider: dto.assuranceProvider,
        assuranceLevel: dto.assuranceLevel as any,
        ...(dto.scope !== undefined && { scope: dto.scope }),
        ...(dto.notes !== undefined && { notes: dto.notes }),
      },
    });
  }

  async updateAssurance(
    id: string,
    organizationId: string,
    dto: UpdateAssuranceDto,
  ) {
    const existing = await db.csrdAssuranceEngagement.findFirst({
      where: { id, organizationId },
    });

    if (!existing) {
      throw new NotFoundException(`Assurance engagement ${id} not found`);
    }

    return db.csrdAssuranceEngagement.update({
      where: { id },
      data: {
        ...(dto.status !== undefined && { status: dto.status as any }),
        ...(dto.findings !== undefined && { findings: dto.findings }),
        ...(dto.certificateS3Key !== undefined && {
          certificateS3Key: dto.certificateS3Key,
        }),
        ...(dto.startDate !== undefined && {
          startDate: new Date(dto.startDate),
        }),
        ...(dto.completedDate !== undefined && {
          completedDate: new Date(dto.completedDate),
        }),
        ...(dto.notes !== undefined && { notes: dto.notes }),
      },
    });
  }

  // ─── Auto-Populate Disclosures ──────────────────────────────────────────────

  async autoPopulateDisclosures(
    organizationId: string,
    reportingYear: number,
  ) {
    // Fetch all source data in parallel
    const [ghg, scope3Records, governance] = await Promise.all([
      db.csrdOwnGhg.findFirst({
        where: { organizationId, reportingYear },
      }),
      db.csrdOwnScope3.findMany({
        where: { organizationId, reportingYear },
        orderBy: { category: 'asc' },
      }),
      db.csrdGovernance.findFirst({
        where: { organizationId, reportingYear },
      }),
    ]);

    // Build a map of disclosureRef -> dataPoints to populate
    const populationMap: Record<
      string,
      {
        esrsStandard: EsrsStandard;
        disclosureTitle: string;
        dataPoints: Record<string, unknown>;
        narrativeResponse?: string;
      }
    > = {};

    // ── E1-4: GHG Reduction Targets ──
    if (ghg && (ghg.reductionTargetPct != null || ghg.baselineYear != null)) {
      populationMap['E1-4'] = {
        esrsStandard: 'esrs_e1' as EsrsStandard,
        disclosureTitle:
          'Climate change mitigation and adaptation: targets',
        dataPoints: {
          ...(ghg.reductionTargetPct != null && {
            ghg_reduction_target_pct: ghg.reductionTargetPct,
          }),
          ...(ghg.reductionTargetYear != null && {
            ghg_reduction_target_year: ghg.reductionTargetYear,
          }),
          ...(ghg.baselineYear != null && {
            ghg_baseline_year: ghg.baselineYear,
          }),
          ...(ghg.baselineEmissions != null && {
            ghg_baseline_emissions_tco2e: ghg.baselineEmissions,
          }),
          ...(ghg.isVerified && {
            targets_verified: true,
            verifier_name: ghg.verifierName,
          }),
        },
        narrativeResponse: ghg.methodologyNotes
          ? `Methodology: ${ghg.methodologyNotes}`
          : undefined,
      };
    }

    // ── E1-5: Energy consumption (from GHG sources if available) ──
    if (ghg && (ghg.scope1Sources || ghg.scope2Sources)) {
      const energyDataPoints: Record<string, unknown> = {};
      if (ghg.scope1Sources && typeof ghg.scope1Sources === 'object') {
        energyDataPoints.scope1_energy_sources = ghg.scope1Sources;
      }
      if (ghg.scope2Sources && typeof ghg.scope2Sources === 'object') {
        energyDataPoints.scope2_energy_sources = ghg.scope2Sources;
      }
      if (ghg.scope1Method) {
        energyDataPoints.scope1_calculation_method = ghg.scope1Method;
      }
      if (ghg.scope2Method) {
        energyDataPoints.scope2_calculation_method = ghg.scope2Method;
      }
      if (Object.keys(energyDataPoints).length > 0) {
        populationMap['E1-5'] = {
          esrsStandard: 'esrs_e1' as EsrsStandard,
          disclosureTitle: 'Energy consumption and mix',
          dataPoints: energyDataPoints,
        };
      }
    }

    // ── E1-6: Scope 1, 2, 3 GHG Emissions ──
    if (ghg || scope3Records.length > 0) {
      const emissionsDataPoints: Record<string, unknown> = {};

      if (ghg) {
        if (ghg.scope1Total != null) {
          emissionsDataPoints.scope1_total_tco2e = ghg.scope1Total;
        }
        if (ghg.scope2LocationBased != null) {
          emissionsDataPoints.scope2_location_based_tco2e =
            ghg.scope2LocationBased;
        }
        if (ghg.scope2MarketBased != null) {
          emissionsDataPoints.scope2_market_based_tco2e =
            ghg.scope2MarketBased;
        }
        if (ghg.isVerified) {
          emissionsDataPoints.emissions_verified = true;
          if (ghg.verifierName) {
            emissionsDataPoints.verifier_name = ghg.verifierName;
          }
        }
      }

      if (scope3Records.length > 0) {
        const scope3Total = scope3Records.reduce(
          (sum, r) => sum + r.totalEmissionsTco2e,
          0,
        );
        emissionsDataPoints.scope3_total_tco2e =
          Math.round(scope3Total * 100) / 100;

        const materialCategories = scope3Records.filter(
          (r) => r.isMaterialCategory,
        );
        if (materialCategories.length > 0) {
          emissionsDataPoints.scope3_material_categories =
            materialCategories.map((r) => ({
              category: r.category,
              emissions_tco2e: r.totalEmissionsTco2e,
              calculation_method: r.calculationMethod,
              data_quality: r.dataQuality,
            }));
        }

        // Breakdown by category
        const scope3Breakdown: Record<string, number> = {};
        for (const r of scope3Records) {
          scope3Breakdown[r.category] = r.totalEmissionsTco2e;
        }
        emissionsDataPoints.scope3_by_category = scope3Breakdown;

        // Total across all scopes
        const totalAll =
          (ghg?.scope1Total ?? 0) +
          (ghg?.scope2LocationBased ?? 0) +
          scope3Total;
        emissionsDataPoints.total_ghg_emissions_tco2e =
          Math.round(totalAll * 100) / 100;
      }

      if (Object.keys(emissionsDataPoints).length > 0) {
        populationMap['E1-6'] = {
          esrsStandard: 'esrs_e1' as EsrsStandard,
          disclosureTitle: 'Gross Scopes 1, 2, 3 and Total GHG emissions',
          dataPoints: emissionsDataPoints,
          narrativeResponse: [
            ghg?.methodologyNotes
              ? `GHG Methodology: ${ghg.methodologyNotes}`
              : null,
            ghg?.exclusionNotes
              ? `Exclusions: ${ghg.exclusionNotes}`
              : null,
          ]
            .filter(Boolean)
            .join('\n\n') || undefined,
        };
      }
    }

    // ── G1-1: Business conduct (from governance) ──
    if (governance) {
      populationMap['GOV-1'] = {
        esrsStandard: 'esrs_2' as EsrsStandard,
        disclosureTitle:
          'The role of the administrative, management and supervisory bodies',
        dataPoints: {
          board_has_sustainability_oversight:
            governance.boardHasSustainabilityOversight,
          sustainability_committee_exists:
            governance.sustainabilityCommitteeExists,
          ...(governance.boardSustainabilityExpertise && {
            board_sustainability_expertise:
              governance.boardSustainabilityExpertise,
          }),
        },
      };

      populationMap['GOV-2'] = {
        esrsStandard: 'esrs_2' as EsrsStandard,
        disclosureTitle:
          'Information provided to and sustainability matters addressed by the undertaking\'s administrative, management and supervisory bodies',
        dataPoints: {
          sustainability_integrated_in_strategy:
            governance.sustainabilityIntegratedInStrategy,
          ...(governance.strategyNotes && {
            strategy_notes: governance.strategyNotes,
          }),
        },
      };

      populationMap['GOV-3'] = {
        esrsStandard: 'esrs_2' as EsrsStandard,
        disclosureTitle: 'Integration of sustainability-related performance in incentive schemes',
        dataPoints: {
          sustainability_linked_incentives:
            governance.sustainabilityLinkedIncentives,
          ...(governance.incentiveDetails && {
            incentive_details: governance.incentiveDetails,
          }),
        },
      };

      populationMap['GOV-4'] = {
        esrsStandard: 'esrs_2' as EsrsStandard,
        disclosureTitle: 'Statement on due diligence',
        dataPoints: {
          due_diligence_process_exists:
            governance.dueDiligenceProcessExists,
          ...(governance.dueDiligenceDescription && {
            due_diligence_description:
              governance.dueDiligenceDescription,
          }),
        },
      };

      populationMap['GOV-5'] = {
        esrsStandard: 'esrs_2' as EsrsStandard,
        disclosureTitle:
          'Risk management and internal controls over sustainability reporting',
        dataPoints: {
          sustainability_risks_in_erm:
            governance.sustainabilityRisksInERM,
          ...(governance.ermIntegrationNotes && {
            erm_integration_notes: governance.ermIntegrationNotes,
          }),
        },
      };

      // Stakeholder engagement and material impacts (ESRS 2 SBM disclosures)
      if (
        governance.stakeholderEngagementProcess ||
        governance.materialImpactsDescription
      ) {
        populationMap['SBM-2'] = {
          esrsStandard: 'esrs_2' as EsrsStandard,
          disclosureTitle:
            'Interests and views of stakeholders',
          dataPoints: {
            ...(governance.stakeholderEngagementProcess && {
              stakeholder_engagement_process:
                governance.stakeholderEngagementProcess,
            }),
            ...(governance.materialImpactsDescription && {
              material_impacts_description:
                governance.materialImpactsDescription,
            }),
          },
        };
      }

      // G1-1: Business conduct policies (mapped from governance due diligence + anti-corruption)
      populationMap['G1-1'] = {
        esrsStandard: 'esrs_g1' as EsrsStandard,
        disclosureTitle: 'Business conduct policies',
        dataPoints: {
          due_diligence_process_exists:
            governance.dueDiligenceProcessExists,
          ...(governance.dueDiligenceDescription && {
            due_diligence_description:
              governance.dueDiligenceDescription,
          }),
        },
      };
    }

    // ── Upsert matching disclosures ──
    let updated = 0;
    const populated: string[] = [];

    for (const [disclosureRef, entry] of Object.entries(populationMap)) {
      // Try to find existing disclosure
      const existing = await db.csrdDisclosure.findFirst({
        where: {
          organizationId,
          reportingYear,
          disclosureRef,
        },
      });

      if (existing) {
        // Only update if status is not_started or draft (don't overwrite user work)
        if (
          existing.status === 'not_started' ||
          existing.status === 'draft'
        ) {
          // Merge dataPoints: existing data takes precedence (don't overwrite user edits)
          const existingDataPoints =
            (existing.dataPoints as Record<string, unknown>) ?? {};
          const mergedDataPoints = {
            ...entry.dataPoints,
            ...existingDataPoints,
          };

          await db.csrdDisclosure.update({
            where: { id: existing.id },
            data: {
              dataPoints: mergedDataPoints,
              // Only set narrative if disclosure has none
              ...(entry.narrativeResponse &&
                !existing.narrativeResponse && {
                  narrativeResponse: entry.narrativeResponse,
                }),
              // Move from not_started to draft
              ...(existing.status === 'not_started' && {
                status: 'draft',
              }),
            },
          });
          updated++;
          populated.push(disclosureRef);
        }
      } else {
        // Create new disclosure in draft status
        await db.csrdDisclosure.create({
          data: {
            organizationId,
            reportingYear,
            esrsStandard: entry.esrsStandard,
            disclosureRef,
            disclosureTitle: entry.disclosureTitle,
            dataPoints: entry.dataPoints,
            narrativeResponse: entry.narrativeResponse ?? null,
            status: 'draft',
          },
        });
        updated++;
        populated.push(disclosureRef);
      }
    }

    return {
      updated,
      populated,
      sources: {
        ghg: !!ghg,
        scope3: scope3Records.length,
        governance: !!governance,
      },
    };
  }

  // ─── XBRL Export ───────────────────────────────────────────────────────────

  async generateOwnXbrl(organizationId: string, year: number) {
    const [ghg, governance, scope3Records, disclosures] = await Promise.all([
      db.csrdOwnGhg.findFirst({
        where: { organizationId, reportingYear: year },
      }),
      db.csrdGovernance.findFirst({
        where: { organizationId, reportingYear: year },
      }),
      db.csrdOwnScope3.findMany({
        where: { organizationId, reportingYear: year },
      }),
      db.csrdDisclosure.findMany({
        where: { organizationId, reportingYear: year },
      }),
    ]);

    const org = await db.organization.findUnique({
      where: { id: organizationId },
      select: { id: true, name: true },
    });

    const dataPoints: Array<{
      xbrlTag: string;
      esrsRef: string;
      label: string;
      value: string | number | boolean | null;
      unit?: string;
    }> = [];

    // Map GHG data
    if (ghg) {
      if (ghg.scope1Total != null) {
        dataPoints.push({
          xbrlTag: 'esrs:ClimateChangeGhgScopeOneEmissions',
          esrsRef: 'ESRS E1-6 p 44',
          label: 'Scope 1 GHG emissions',
          value: ghg.scope1Total,
          unit: 'tCO2e',
        });
      }
      if (ghg.scope2LocationBased != null) {
        dataPoints.push({
          xbrlTag: 'esrs:ClimateChangeGhgScopeTwoEmissionsLocationBased',
          esrsRef: 'ESRS E1-6 p 46',
          label: 'Scope 2 GHG emissions (location-based)',
          value: ghg.scope2LocationBased,
          unit: 'tCO2e',
        });
      }
      if (ghg.scope2MarketBased != null) {
        dataPoints.push({
          xbrlTag: 'esrs:ClimateChangeGhgScopeTwoEmissionsMarketBased',
          esrsRef: 'ESRS E1-6 p 46',
          label: 'Scope 2 GHG emissions (market-based)',
          value: ghg.scope2MarketBased,
          unit: 'tCO2e',
        });
      }
    }

    // Map Scope 3 totals
    if (scope3Records.length > 0) {
      const scope3Total = scope3Records.reduce(
        (sum, r) => sum + r.totalEmissionsTco2e,
        0,
      );
      dataPoints.push({
        xbrlTag: 'esrs:ClimateChangeGhgScopeThreeEmissions',
        esrsRef: 'ESRS E1-6 p 51',
        label: 'Total Scope 3 GHG emissions',
        value: Math.round(scope3Total * 100) / 100,
        unit: 'tCO2e',
      });
    }

    // Map Governance booleans
    if (governance) {
      dataPoints.push({
        xbrlTag: 'esrs:BoardMembersWithSustainabilityExpertise',
        esrsRef: 'ESRS GOV-1 p 21',
        label: 'Board has sustainability oversight',
        value: governance.boardHasSustainabilityOversight,
      });
      dataPoints.push({
        xbrlTag: 'esrs:SustainabilityCommitteeExists',
        esrsRef: 'ESRS GOV-1 p 22',
        label: 'Sustainability committee exists',
        value: governance.sustainabilityCommitteeExists,
      });
      dataPoints.push({
        xbrlTag: 'esrs:ClimateChangeTransitionPlanAdopted',
        esrsRef: 'ESRS GOV-2',
        label: 'Sustainability integrated in strategy',
        value: governance.sustainabilityIntegratedInStrategy,
      });
      dataPoints.push({
        xbrlTag: 'esrs:DueDiligenceProcessExists',
        esrsRef: 'ESRS GOV-4',
        label: 'Due diligence process exists',
        value: governance.dueDiligenceProcessExists,
      });
      dataPoints.push({
        xbrlTag: 'esrs:SustainabilityRisksInERM',
        esrsRef: 'ESRS GOV-5',
        label: 'Sustainability risks in ERM',
        value: governance.sustainabilityRisksInERM,
      });
    }

    // Map disclosure data points
    for (const d of disclosures) {
      if (d.dataPoints && typeof d.dataPoints === 'object') {
        const dp = d.dataPoints as Record<string, unknown>;
        for (const [key, value] of Object.entries(dp)) {
          const mapping = ESRS_XBRL_MAPPINGS.find(
            (m) => m.questionKey === key,
          );
          if (mapping && value != null) {
            dataPoints.push({
              xbrlTag: mapping.xbrlTag,
              esrsRef: mapping.esrsRef,
              label: mapping.label,
              value: value as string | number | boolean,
              unit: mapping.unit,
            });
          }
        }
      }
    }

    return {
      status: 'preview' as const,
      taxonomyVersion: 'ESRS_2022',
      note: 'XBRL export is in preview. Full iXBRL filing support coming soon.',
      organization: {
        id: org?.id ?? organizationId,
        name: org?.name ?? 'Unknown',
      },
      reportingPeriod: {
        startDate: `${year}-01-01`,
        endDate: `${year}-12-31`,
      },
      dataPoints,
      '@context': {
        esrs: 'https://xbrl.efrag.org/taxonomy/esrs/2022/',
        xbrli: 'http://www.xbrl.org/2003/instance',
        iso4217: 'http://www.xbrl.org/2003/iso4217',
      },
    };
  }

  // ─── Report Export (PDF / Excel) ───────────────────────────────────────────

  async exportReport(
    organizationId: string,
    year: number,
    format: 'pdf' | 'excel',
  ): Promise<{ buffer: Buffer; contentType: string; filename: string }> {
    const [disclosures, governance, ghg, scope3Records] = await Promise.all([
      db.csrdDisclosure.findMany({
        where: { organizationId, reportingYear: year },
        orderBy: [{ esrsStandard: 'asc' }, { disclosureRef: 'asc' }],
      }),
      db.csrdGovernance.findFirst({
        where: { organizationId, reportingYear: year },
      }),
      db.csrdOwnGhg.findFirst({
        where: { organizationId, reportingYear: year },
      }),
      db.csrdOwnScope3.findMany({
        where: { organizationId, reportingYear: year },
        orderBy: { category: 'asc' },
      }),
    ]);

    const org = await db.organization.findUnique({
      where: { id: organizationId },
      select: { name: true },
    });

    const orgName = org?.name ?? 'Organization';

    if (format === 'pdf') {
      return this.generatePdfReport(
        orgName,
        year,
        disclosures,
        governance,
        ghg,
        scope3Records,
      );
    }

    return this.generateExcelReport(
      orgName,
      year,
      disclosures,
      governance,
      ghg,
      scope3Records,
    );
  }

  private generatePdfReport(
    orgName: string,
    year: number,
    disclosures: any[],
    governance: any | null,
    ghg: any | null,
    scope3Records: any[],
  ) {
    const doc = new jsPDF();
    let yPos = 20;

    const addLine = (text: string, fontSize = 10, isBold = false) => {
      if (yPos > 270) {
        doc.addPage();
        yPos = 20;
      }
      doc.setFontSize(fontSize);
      if (isBold) {
        doc.setFont('helvetica', 'bold');
      } else {
        doc.setFont('helvetica', 'normal');
      }
      doc.text(text, 15, yPos);
      yPos += fontSize * 0.5 + 2;
    };

    // Title page
    addLine(`CSRD Sustainability Report ${year}`, 18, true);
    addLine(orgName, 14, false);
    addLine(`Generated: ${new Date().toISOString().split('T')[0]}`, 10, false);
    yPos += 10;

    // Disclosure Progress
    addLine('1. ESRS Disclosure Progress', 14, true);
    yPos += 4;
    if (disclosures.length === 0) {
      addLine('No disclosures recorded yet.', 10, false);
    } else {
      const statusCounts: Record<string, number> = {};
      for (const d of disclosures) {
        statusCounts[d.status] = (statusCounts[d.status] ?? 0) + 1;
      }
      addLine(`Total disclosures: ${disclosures.length}`, 10, false);
      for (const [status, count] of Object.entries(statusCounts)) {
        addLine(`  ${status}: ${count}`, 10, false);
      }
    }
    yPos += 6;

    // Governance
    addLine('2. Board Governance (ESRS 2)', 14, true);
    yPos += 4;
    if (governance) {
      addLine(
        `Board sustainability oversight: ${governance.boardHasSustainabilityOversight ? 'Yes' : 'No'}`,
        10,
      );
      addLine(
        `Sustainability committee: ${governance.sustainabilityCommitteeExists ? 'Yes' : 'No'}`,
        10,
      );
      addLine(
        `Integrated in strategy: ${governance.sustainabilityIntegratedInStrategy ? 'Yes' : 'No'}`,
        10,
      );
      addLine(
        `Sustainability-linked incentives: ${governance.sustainabilityLinkedIncentives ? 'Yes' : 'No'}`,
        10,
      );
      addLine(
        `Due diligence process: ${governance.dueDiligenceProcessExists ? 'Yes' : 'No'}`,
        10,
      );
      addLine(
        `Risks in ERM: ${governance.sustainabilityRisksInERM ? 'Yes' : 'No'}`,
        10,
      );
    } else {
      addLine('No governance data recorded yet.', 10, false);
    }
    yPos += 6;

    // GHG Emissions
    addLine('3. GHG Emissions', 14, true);
    yPos += 4;
    if (ghg) {
      if (ghg.scope1Total != null)
        addLine(`Scope 1 total: ${ghg.scope1Total} tCO2e`, 10);
      if (ghg.scope2LocationBased != null)
        addLine(
          `Scope 2 (location-based): ${ghg.scope2LocationBased} tCO2e`,
          10,
        );
      if (ghg.scope2MarketBased != null)
        addLine(
          `Scope 2 (market-based): ${ghg.scope2MarketBased} tCO2e`,
          10,
        );
      if (ghg.reductionTargetPct != null)
        addLine(
          `Reduction target: ${ghg.reductionTargetPct}% by ${ghg.reductionTargetYear ?? 'N/A'}`,
          10,
        );
    } else {
      addLine('No GHG emissions data recorded yet.', 10, false);
    }
    yPos += 6;

    // Scope 3
    addLine('4. Scope 3 Emissions', 14, true);
    yPos += 4;
    if (scope3Records.length > 0) {
      const total = scope3Records.reduce(
        (s, r) => s + r.totalEmissionsTco2e,
        0,
      );
      addLine(
        `Total Scope 3: ${(Math.round(total * 100) / 100).toLocaleString()} tCO2e`,
        10,
        true,
      );
      for (const r of scope3Records) {
        const cat = r.category.replace(/_/g, ' ').replace('cat ', 'Cat ');
        addLine(
          `  ${cat}: ${r.totalEmissionsTco2e.toLocaleString()} tCO2e (${r.calculationMethod})`,
          9,
        );
      }
    } else {
      addLine('No Scope 3 data recorded yet.', 10, false);
    }

    const pdfBuffer = Buffer.from(doc.output('arraybuffer'));

    return {
      buffer: pdfBuffer,
      contentType: 'application/pdf',
      filename: `CSRD-Report-${orgName.replace(/\s+/g, '_')}-${year}.pdf`,
    };
  }

  private generateExcelReport(
    orgName: string,
    year: number,
    disclosures: any[],
    governance: any | null,
    ghg: any | null,
    scope3Records: any[],
  ) {
    const wb = XLSX.utils.book_new();

    // Summary sheet
    const summaryData = [
      ['CSRD Sustainability Report', year],
      ['Organization', orgName],
      ['Generated', new Date().toISOString().split('T')[0]],
      [],
      ['Total Disclosures', disclosures.length],
    ];
    const summaryWs = XLSX.utils.aoa_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(wb, summaryWs, 'Summary');

    // Disclosures sheet
    const disclosureRows = [
      [
        'Standard',
        'Reference',
        'Title',
        'Status',
        'Narrative',
        'Updated',
      ],
      ...disclosures.map((d) => [
        d.esrsStandard,
        d.disclosureRef,
        d.disclosureTitle ?? '',
        d.status,
        d.narrativeResponse ?? '',
        d.updatedAt
          ? new Date(d.updatedAt).toISOString().split('T')[0]
          : '',
      ]),
    ];
    const disclosureWs = XLSX.utils.aoa_to_sheet(disclosureRows);
    XLSX.utils.book_append_sheet(wb, disclosureWs, 'Disclosures');

    // Governance sheet
    const govRows = [
      ['Governance Field', 'Value'],
      [
        'Board sustainability oversight',
        governance?.boardHasSustainabilityOversight ? 'Yes' : 'No',
      ],
      [
        'Sustainability committee',
        governance?.sustainabilityCommitteeExists ? 'Yes' : 'No',
      ],
      [
        'Integrated in strategy',
        governance?.sustainabilityIntegratedInStrategy ? 'Yes' : 'No',
      ],
      [
        'Sustainability-linked incentives',
        governance?.sustainabilityLinkedIncentives ? 'Yes' : 'No',
      ],
      [
        'Due diligence process',
        governance?.dueDiligenceProcessExists ? 'Yes' : 'No',
      ],
      [
        'Risks in ERM',
        governance?.sustainabilityRisksInERM ? 'Yes' : 'No',
      ],
    ];
    const govWs = XLSX.utils.aoa_to_sheet(govRows);
    XLSX.utils.book_append_sheet(wb, govWs, 'Governance');

    // GHG sheet
    const ghgRows = [
      ['GHG Metric', 'Value', 'Unit'],
      ['Scope 1 Total', ghg?.scope1Total ?? '', 'tCO2e'],
      [
        'Scope 2 (location-based)',
        ghg?.scope2LocationBased ?? '',
        'tCO2e',
      ],
      ['Scope 2 (market-based)', ghg?.scope2MarketBased ?? '', 'tCO2e'],
      ['Reduction Target', ghg?.reductionTargetPct ?? '', '%'],
      ['Target Year', ghg?.reductionTargetYear ?? '', ''],
      ['Baseline Year', ghg?.baselineYear ?? '', ''],
      ['Baseline Emissions', ghg?.baselineEmissions ?? '', 'tCO2e'],
    ];
    const ghgWs = XLSX.utils.aoa_to_sheet(ghgRows);
    XLSX.utils.book_append_sheet(wb, ghgWs, 'GHG Emissions');

    // Scope 3 sheet
    const scope3Rows = [
      [
        'Category',
        'Activity Amount',
        'Unit',
        'Emission Factor (kg CO2e)',
        'Source',
        'Total (tCO2e)',
        'Method',
        'Data Quality',
        'Material',
      ],
      ...scope3Records.map((r) => [
        r.category,
        r.activityAmount,
        r.activityUnit,
        r.emissionFactorKgCo2e,
        r.emissionFactorSource,
        r.totalEmissionsTco2e,
        r.calculationMethod,
        r.dataQuality,
        r.isMaterialCategory ? 'Yes' : 'No',
      ]),
    ];
    const scope3Ws = XLSX.utils.aoa_to_sheet(scope3Rows);
    XLSX.utils.book_append_sheet(wb, scope3Ws, 'Scope 3');

    const excelBuffer = Buffer.from(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));

    return {
      buffer: excelBuffer,
      contentType:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      filename: `CSRD-Report-${orgName.replace(/\s+/g, '_')}-${year}.xlsx`,
    };
  }

  // ─── Readiness Check ──────────────────────────────────────────────────────

  /**
   * Map ESRS standard enum keys to DMA topic keys.
   * DMA stores topics as { "E1": "material", "S1": "not_material", ... }
   * ESRS standard enum uses lowercase like "esrs_e1", "esrs_s1"
   */
  private esrsStandardToDmaTopic(standard: string): string {
    // esrs_e1 -> E1, esrs_s1 -> S1, esrs_g1 -> G1, esrs_2 -> ESRS2
    const cleaned = standard.replace('esrs_', '');
    if (cleaned === '2') return 'ESRS2';
    return cleaned.toUpperCase();
  }

  private dmaTopicToEsrsStandard(topic: string): string {
    if (topic === 'ESRS2') return 'esrs_2';
    return `esrs_${topic.toLowerCase()}`;
  }

  /**
   * Known required disclosures per ESRS standard.
   * These are the mandatory disclosure references that should exist
   * when a topic is material. ESRS 2 is always mandatory.
   */
  private readonly REQUIRED_DISCLOSURES: Record<string, string[]> = {
    esrs_2: [
      'GOV-1', 'GOV-2', 'GOV-3', 'GOV-4', 'GOV-5',
      'SBM-1', 'SBM-2', 'SBM-3',
      'IRO-1', 'IRO-2',
    ],
    esrs_e1: [
      'E1-1', 'E1-2', 'E1-3', 'E1-4', 'E1-5', 'E1-6', 'E1-7', 'E1-8', 'E1-9',
    ],
    esrs_e2: ['E2-1', 'E2-2', 'E2-3', 'E2-4', 'E2-5', 'E2-6'],
    esrs_e3: ['E3-1', 'E3-2', 'E3-3', 'E3-4', 'E3-5'],
    esrs_e4: ['E4-1', 'E4-2', 'E4-3', 'E4-4', 'E4-5', 'E4-6'],
    esrs_e5: ['E5-1', 'E5-2', 'E5-3', 'E5-4', 'E5-5', 'E5-6'],
    esrs_s1: [
      'S1-1', 'S1-2', 'S1-3', 'S1-4', 'S1-5', 'S1-6', 'S1-7', 'S1-8',
      'S1-9', 'S1-10', 'S1-11', 'S1-12', 'S1-13', 'S1-14', 'S1-15', 'S1-16', 'S1-17',
    ],
    esrs_s2: ['S2-1', 'S2-2', 'S2-3', 'S2-4', 'S2-5'],
    esrs_s3: ['S3-1', 'S3-2', 'S3-3', 'S3-4', 'S3-5'],
    esrs_s4: ['S4-1', 'S4-2', 'S4-3', 'S4-4', 'S4-5'],
    esrs_g1: ['G1-1', 'G1-2', 'G1-3', 'G1-4', 'G1-5', 'G1-6'],
  };

  async getReadinessCheck(organizationId: string, reportingYear: number) {
    // 1. Get DMA to find material topics
    const dma = await db.csrdDmaAssessment.findUnique({
      where: {
        organizationId_reportingYear: { organizationId, reportingYear },
      },
    });

    const dmaTopics = (dma?.topics as Record<string, string> | null) ?? {};

    // Determine which standards are required:
    // - ESRS 2 is always mandatory
    // - Topical standards (E1-E5, S1-S4, G1) are required when marked material in DMA
    const requiredStandards: string[] = ['esrs_2'];

    for (const [topic, status] of Object.entries(dmaTopics)) {
      if (status === 'material') {
        const standard = this.dmaTopicToEsrsStandard(topic);
        if (this.REQUIRED_DISCLOSURES[standard]) {
          requiredStandards.push(standard);
        }
      }
    }

    // 2. Get all disclosures for this org + year
    const disclosures = await db.csrdDisclosure.findMany({
      where: { organizationId, reportingYear },
      select: {
        esrsStandard: true,
        disclosureRef: true,
        status: true,
        narrativeResponse: true,
        dataPoints: true,
      },
    });

    // Build lookup: standard -> disclosureRef -> status
    const disclosureMap = new Map<string, Map<string, { status: string; hasContent: boolean }>>();
    for (const d of disclosures) {
      if (!disclosureMap.has(d.esrsStandard)) {
        disclosureMap.set(d.esrsStandard, new Map());
      }
      const hasContent =
        (d.narrativeResponse != null && d.narrativeResponse.trim().length > 0) ||
        (d.dataPoints != null && Object.keys(d.dataPoints as Record<string, unknown>).length > 0);

      disclosureMap.get(d.esrsStandard)!.set(d.disclosureRef, {
        status: d.status,
        hasContent,
      });
    }

    // 3. For each required standard, check completeness
    const topics: Record<
      string,
      {
        totalRequired: number;
        completed: number;
        draft: number;
        notStarted: number;
        missingDisclosures: string[];
        readiness: number;
      }
    > = {};

    let totalRequired = 0;
    let totalCompleted = 0;
    const blockers: string[] = [];

    for (const standard of requiredStandards) {
      const requiredRefs = this.REQUIRED_DISCLOSURES[standard] ?? [];
      const standardDisclosures = disclosureMap.get(standard) ?? new Map();

      let completed = 0;
      let draft = 0;
      let notStarted = 0;
      const missingDisclosures: string[] = [];

      for (const ref of requiredRefs) {
        const disclosure = standardDisclosures.get(ref);

        if (!disclosure) {
          // Disclosure record does not exist at all
          notStarted++;
          missingDisclosures.push(ref);
        } else if (
          disclosure.status === 'approved' ||
          disclosure.status === 'published'
        ) {
          completed++;
        } else if (
          disclosure.status === 'draft' ||
          disclosure.status === 'under_review'
        ) {
          draft++;
          if (!disclosure.hasContent) {
            missingDisclosures.push(ref);
          }
        } else {
          // not_started or in_progress
          notStarted++;
          if (!disclosure.hasContent) {
            missingDisclosures.push(ref);
          }
        }
      }

      const topicKey = this.esrsStandardToDmaTopic(standard);
      const topicTotal = requiredRefs.length;
      topics[topicKey] = {
        totalRequired: topicTotal,
        completed,
        draft,
        notStarted,
        missingDisclosures,
        readiness: topicTotal > 0 ? Math.round((completed / topicTotal) * 100) : 0,
      };

      totalRequired += topicTotal;
      totalCompleted += completed;

      // Generate human-readable blockers
      if (missingDisclosures.length > 0) {
        const standardLabel = standard.replace('esrs_', 'ESRS ').toUpperCase();
        blockers.push(
          `${standardLabel}: missing data for ${missingDisclosures.join(', ')}`,
        );
      }
    }

    // 4. Check for additional blockers (GHG, governance, scope 3)
    const [ghg, governance, scope3Count] = await Promise.all([
      db.csrdOwnGhg.findFirst({
        where: { organizationId, reportingYear },
        select: { scope1Total: true, scope2LocationBased: true },
      }),
      db.csrdGovernance.findFirst({
        where: { organizationId, reportingYear },
        select: { id: true },
      }),
      db.csrdOwnScope3.count({
        where: { organizationId, reportingYear },
      }),
    ]);

    if (!dma) {
      blockers.unshift('Double Materiality Assessment (DMA) not completed for this year');
    }

    if (!governance) {
      blockers.push('Governance data (ESRS 2 GOV) not entered');
    }

    // Only flag GHG as missing if E1 is material
    const e1IsMaterial = requiredStandards.includes('esrs_e1');
    if (e1IsMaterial) {
      if (!ghg || (ghg.scope1Total == null && ghg.scope2LocationBased == null)) {
        blockers.push('GHG emissions data (Scope 1 & 2) not entered - required for E1');
      }
      if (scope3Count === 0) {
        blockers.push('No Scope 3 categories have been calculated - required for E1-6');
      }
    }

    const overallReadiness =
      totalRequired > 0
        ? Math.round((totalCompleted / totalRequired) * 100)
        : 0;

    return {
      reportingYear,
      overallReadiness,
      dmaStatus: dma?.status ?? 'not_found',
      materialTopics: Object.entries(dmaTopics)
        .filter(([, v]) => v === 'material')
        .map(([k]) => k),
      topics,
      blockers,
      summary: {
        totalRequired,
        totalCompleted,
        totalDraft: Object.values(topics).reduce((s, t) => s + t.draft, 0),
        totalNotStarted: Object.values(topics).reduce((s, t) => s + t.notStarted, 0),
      },
    };
  }

  // ─── AI Narrative Generation ──────────────────────────────────────────────

  /**
   * Generates AI narrative summaries for each material ESRS topic that has
   * completed disclosures. Returns narratives grouped by topic.
   */
  async generateReportNarratives(
    organizationId: string,
    reportingYear: number,
  ) {
    // 1. Fetch all source data in parallel
    const [disclosures, governance, ghg, scope3Records, dma, org] =
      await Promise.all([
        db.csrdDisclosure.findMany({
          where: { organizationId, reportingYear },
          orderBy: [{ esrsStandard: 'asc' }, { disclosureRef: 'asc' }],
        }),
        db.csrdGovernance.findFirst({
          where: { organizationId, reportingYear },
        }),
        db.csrdOwnGhg.findFirst({
          where: { organizationId, reportingYear },
        }),
        db.csrdOwnScope3.findMany({
          where: { organizationId, reportingYear },
          orderBy: { category: 'asc' },
        }),
        db.csrdDmaAssessment.findUnique({
          where: {
            organizationId_reportingYear: { organizationId, reportingYear },
          },
        }),
        db.organization.findUnique({
          where: { id: organizationId },
          select: { name: true },
        }),
      ]);

    const orgName = org?.name ?? 'The organization';
    const dmaTopics = (dma?.topics as Record<string, string> | null) ?? {};

    // 2. Group disclosures by ESRS standard
    const disclosuresByStandard = new Map<string, typeof disclosures>();
    for (const d of disclosures) {
      const existing = disclosuresByStandard.get(d.esrsStandard) ?? [];
      existing.push(d);
      disclosuresByStandard.set(d.esrsStandard, existing);
    }

    // 3. Determine which topics are material and have content
    const topicsToNarrate: Array<{
      standard: string;
      label: string;
      context: string;
    }> = [];

    // Always include ESRS 2 (cross-cutting) if there are governance disclosures
    const esrs2Disclosures = disclosuresByStandard.get('esrs_2') ?? [];
    const hasEsrs2Content =
      governance != null ||
      esrs2Disclosures.some(
        (d) =>
          d.narrativeResponse ||
          (d.dataPoints &&
            Object.keys(d.dataPoints as Record<string, unknown>).length > 0),
      );

    if (hasEsrs2Content) {
      topicsToNarrate.push({
        standard: 'esrs_2',
        label: 'ESRS 2 - General Disclosures (Governance & Strategy)',
        context: this.buildTopicContext(
          'esrs_2',
          esrs2Disclosures,
          governance,
          null,
          [],
          orgName,
        ),
      });
    }

    // Add material topical standards
    for (const [topic, status] of Object.entries(dmaTopics)) {
      if (status !== 'material') continue;
      const standard = this.dmaTopicToEsrsStandard(topic);
      const topicDisclosures = disclosuresByStandard.get(standard) ?? [];

      // Only narrate if there is at least some content
      const hasContent = topicDisclosures.some(
        (d) =>
          d.status !== 'not_started' &&
          (d.narrativeResponse ||
            (d.dataPoints &&
              Object.keys(d.dataPoints as Record<string, unknown>).length >
                0)),
      );
      if (!hasContent) continue;

      const label = this.getStandardLabel(standard);

      topicsToNarrate.push({
        standard,
        label,
        context: this.buildTopicContext(
          standard,
          topicDisclosures,
          standard === 'esrs_2' ? governance : null,
          standard === 'esrs_e1' ? ghg : null,
          standard === 'esrs_e1' ? scope3Records : [],
          orgName,
        ),
      });
    }

    if (topicsToNarrate.length === 0) {
      return {
        reportingYear,
        organizationName: orgName,
        narratives: [],
        message:
          'No material topics with sufficient data found. Complete disclosures to generate narratives.',
      };
    }

    // 4. Generate narratives in parallel (batched to avoid rate limits)
    const SYSTEM_PROMPT = `You are a CSRD sustainability reporting expert. Generate a professional narrative section for a corporate sustainability report following ESRS standards. Write in third person, formal tone. Be specific with data points provided. Each section should be 2-3 paragraphs covering: what the company does, key metrics, and targets/outlook.`;

    const narratives: Array<{
      standard: string;
      label: string;
      narrative: string;
    }> = [];

    // Process in batches of 3 to be respectful of rate limits
    const batchSize = 3;
    for (let i = 0; i < topicsToNarrate.length; i += batchSize) {
      const batch = topicsToNarrate.slice(i, i + batchSize);

      // Confidential AI Mode is per-org; resolve once for the whole batch.
      const routing = await resolveAiRouting(organizationId);
      const results = await Promise.all(
        batch.map(async (topic) => {
          const { text } = await generateText({
            model: aiModel('frontier', routing),
            system: SYSTEM_PROMPT,
            experimental_telemetry: {
              isEnabled: true,
              functionId: 'csrd-narrative-generation',
            },
            prompt: `Generate a narrative section for the following ESRS topic in a CSRD sustainability report.

Organization: ${orgName}
Reporting Year: ${reportingYear}
Topic: ${topic.label}

Collected Data:
${topic.context}

Write 2-3 professional paragraphs suitable for inclusion in the official sustainability report. Reference specific data points and metrics where available. Do not invent data that is not provided.`,
          });

          return {
            standard: topic.standard,
            label: topic.label,
            narrative: text.trim(),
          };
        }),
      );

      narratives.push(...results);
    }

    return {
      reportingYear,
      organizationName: orgName,
      narratives,
      topicsGenerated: narratives.length,
    };
  }

  /**
   * Builds a text context summary for a given ESRS topic, combining
   * disclosure data, governance, GHG, and Scope 3 data as relevant.
   */
  private buildTopicContext(
    standard: string,
    disclosures: any[],
    governance: any | null,
    ghg: any | null,
    scope3Records: any[],
    orgName: string,
  ): string {
    const parts: string[] = [];

    // Add disclosure data points and narratives
    for (const d of disclosures) {
      const disclosureParts: string[] = [];
      disclosureParts.push(
        `Disclosure ${d.disclosureRef}: ${d.disclosureTitle ?? 'Untitled'} (Status: ${d.status})`,
      );

      if (d.narrativeResponse) {
        disclosureParts.push(`Narrative: ${d.narrativeResponse}`);
      }

      if (d.dataPoints && typeof d.dataPoints === 'object') {
        const dp = d.dataPoints as Record<string, unknown>;
        if (Object.keys(dp).length > 0) {
          disclosureParts.push(
            `Data Points: ${JSON.stringify(dp, null, 2)}`,
          );
        }
      }

      parts.push(disclosureParts.join('\n'));
    }

    // Add governance context for ESRS 2
    if (governance && standard === 'esrs_2') {
      parts.push(`\nGovernance Data:
- Board has sustainability oversight: ${governance.boardHasSustainabilityOversight ? 'Yes' : 'No'}
- Sustainability committee exists: ${governance.sustainabilityCommitteeExists ? 'Yes' : 'No'}
- Sustainability integrated in strategy: ${governance.sustainabilityIntegratedInStrategy ? 'Yes' : 'No'}
- Sustainability-linked incentives: ${governance.sustainabilityLinkedIncentives ? 'Yes' : 'No'}
- Due diligence process exists: ${governance.dueDiligenceProcessExists ? 'Yes' : 'No'}
- Sustainability risks in ERM: ${governance.sustainabilityRisksInERM ? 'Yes' : 'No'}${governance.boardSustainabilityExpertise ? `\n- Board sustainability expertise: ${governance.boardSustainabilityExpertise}` : ''}${governance.stakeholderEngagementProcess ? `\n- Stakeholder engagement: ${governance.stakeholderEngagementProcess}` : ''}${governance.materialImpactsDescription ? `\n- Material impacts: ${governance.materialImpactsDescription}` : ''}`);
    }

    // Add GHG context for E1
    if (ghg && standard === 'esrs_e1') {
      const ghgParts = ['\nGHG Emissions Data:'];
      if (ghg.scope1Total != null)
        ghgParts.push(`- Scope 1 total: ${ghg.scope1Total} tCO2e`);
      if (ghg.scope2LocationBased != null)
        ghgParts.push(
          `- Scope 2 (location-based): ${ghg.scope2LocationBased} tCO2e`,
        );
      if (ghg.scope2MarketBased != null)
        ghgParts.push(
          `- Scope 2 (market-based): ${ghg.scope2MarketBased} tCO2e`,
        );
      if (ghg.reductionTargetPct != null)
        ghgParts.push(
          `- Reduction target: ${ghg.reductionTargetPct}% by ${ghg.reductionTargetYear ?? 'N/A'}`,
        );
      if (ghg.baselineYear != null)
        ghgParts.push(`- Baseline year: ${ghg.baselineYear}`);
      if (ghg.baselineEmissions != null)
        ghgParts.push(
          `- Baseline emissions: ${ghg.baselineEmissions} tCO2e`,
        );
      if (ghg.methodologyNotes)
        ghgParts.push(`- Methodology: ${ghg.methodologyNotes}`);
      if (ghg.isVerified)
        ghgParts.push(
          `- Verified by: ${ghg.verifierName ?? 'third-party verifier'}`,
        );
      parts.push(ghgParts.join('\n'));
    }

    // Add Scope 3 context for E1
    if (scope3Records.length > 0 && standard === 'esrs_e1') {
      const scope3Total = scope3Records.reduce(
        (sum, r) => sum + r.totalEmissionsTco2e,
        0,
      );
      const scope3Parts = [
        `\nScope 3 Emissions: ${Math.round(scope3Total * 100) / 100} tCO2e total`,
      ];
      for (const r of scope3Records) {
        const cat = r.category.replace(/_/g, ' ').replace('cat ', 'Cat ');
        scope3Parts.push(
          `- ${cat}: ${r.totalEmissionsTco2e} tCO2e (${r.calculationMethod}, data quality: ${r.dataQuality})`,
        );
      }
      const materialCats = scope3Records.filter((r) => r.isMaterialCategory);
      if (materialCats.length > 0) {
        scope3Parts.push(
          `Material categories: ${materialCats.map((r) => r.category.replace(/_/g, ' ')).join(', ')}`,
        );
      }
      parts.push(scope3Parts.join('\n'));
    }

    return parts.join('\n\n') || 'No data available for this topic.';
  }

  /**
   * Returns a human-readable label for an ESRS standard key.
   */
  private getStandardLabel(standard: string): string {
    const labels: Record<string, string> = {
      esrs_2: 'ESRS 2 - General Disclosures',
      esrs_e1: 'ESRS E1 - Climate Change',
      esrs_e2: 'ESRS E2 - Pollution',
      esrs_e3: 'ESRS E3 - Water and Marine Resources',
      esrs_e4: 'ESRS E4 - Biodiversity and Ecosystems',
      esrs_e5: 'ESRS E5 - Resource Use and Circular Economy',
      esrs_s1: 'ESRS S1 - Own Workforce',
      esrs_s2: 'ESRS S2 - Workers in the Value Chain',
      esrs_s3: 'ESRS S3 - Affected Communities',
      esrs_s4: 'ESRS S4 - Consumers and End-users',
      esrs_g1: 'ESRS G1 - Business Conduct',
    };
    return labels[standard] ?? standard.toUpperCase();
  }
}
