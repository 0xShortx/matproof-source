'use client';

import { useApiSWR } from '@/hooks/use-api-swr';
import { apiClient } from '@/lib/api-client';
import { useCallback } from 'react';
import type {
  SanctionsStatus,
  LeiVerificationStatus,
  EsgRating,
  EsgDataQuality,
  DueDiligenceStatus,
  CsrdQuestionnaireType,
  CsrdQuestionnaireStatus,
  EsgEventType,
  DmaStatus,
  EsrsVersion,
} from '@db';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface VendorEsgProfile {
  id: string;
  vendorId: string;
  sanctionsStatus: SanctionsStatus;
  sanctionsLastChecked: string | null;
  sanctionsMatchCount: number;
  sanctionsMatchData: Array<{
    list: string;
    matchType: 'exact' | 'fuzzy';
    matchedName: string;
    score: number;
  }> | null;
  leiVerifiedAt: string | null;
  leiVerificationStatus: LeiVerificationStatus;
  leiData: Record<string, unknown> | null;
  esgRating: EsgRating | null;
  esgRatingSource: string | null;
  esgRatingUpdatedAt: string | null;
  esgDataQuality: EsgDataQuality;
  dueDiligenceStatus: DueDiligenceStatus;
  dueDiligenceCompleted: string | null;
  nextReviewDue: string | null;
  scope3TotalTco2e: number | null;
  scope3ReportingYear: number | null;
  scope3LastCalculated: string | null;
  countryRiskScore: number | null;
  hasLaborConcerns: boolean | null;
  hasAntiCorruptionPolicy: boolean | null;
  hasWhistleblowerChannel: boolean | null;
  isValueChainCapped: boolean;
  useVsmeBasicModule: boolean;
  employeeCount: number | null;
  internalNotes: string | null;
  createdAt: string;
  updatedAt: string;
  questionnaires: CsrdQuestionnaire[];
}

export interface CsrdQuestionnaire {
  id: string;
  vendorEsgProfileId: string;
  organizationId: string;
  questionnaireType: CsrdQuestionnaireType;
  reportingYear: number;
  status: CsrdQuestionnaireStatus;
  sentToEmail: string | null;
  sentAt: string | null;
  dueDate: string | null;
  submittedAt: string | null;
  totalQuestions: number;
  answeredQuestions: number;
  createdAt: string;
  responses?: CsrdQuestionnaireResponse[];
}

export interface CsrdQuestionnaireResponse {
  id: string;
  questionnaireId: string;
  questionKey: string;
  questionText: string;
  esrsRef: string;
  questionType: string;
  answerBoolean: boolean | null;
  answerNumeric: number | null;
  answerText: string | null;
  answerOptions: string[] | null;
  status: string;
  evidenceFileUrl: string | null;
  reviewerNotes: string | null;
}

export interface QuestionnaireTemplate {
  type: string;
  title: string;
  description: string;
  esrsStandards: string[];
  estimatedMinutes: number;
  questions: Array<{
    key: string;
    text: string;
    esrsRef: string;
    type: string;
    unit?: string;
    options?: string[];
    required: boolean;
    guidance?: string;
    evidenceRequested?: boolean;
  }>;
}

export interface EsgMonitoringLog {
  id: string;
  vendorId: string;
  eventType: EsgEventType;
  summary: string;
  data: unknown;
  source: string | null;
  triggeredBy: string | null;
  createdAt: string;
}

// ─── Hooks ────────────────────────────────────────────────────────────────────

export function useEsgProfile(
  vendorId: string,
  options: { organizationId?: string } = {},
) {
  return useApiSWR<VendorEsgProfile>(`/v1/csrd/vendors/${vendorId}/esg-profile`, options);
}

export function useEsgMonitoringLogs(
  vendorId: string,
  options: { organizationId?: string; limit?: number } = {},
) {
  const endpoint = `/v1/csrd/vendors/${vendorId}/monitoring-logs${options.limit ? `?limit=${options.limit}` : ''}`;
  return useApiSWR<EsgMonitoringLog[]>(endpoint, options);
}

export function useQuestionnaires(vendorId: string, options: { organizationId?: string } = {}) {
  return useApiSWR<CsrdQuestionnaire[]>(
    `/v1/csrd/vendors/${vendorId}/questionnaires`,
    options,
  );
}

export function useQuestionnaireTemplate(
  type: string | null,
  options: { organizationId?: string } = {},
) {
  return useApiSWR<QuestionnaireTemplate>(
    type ? `/v1/csrd/questionnaire-templates/${type}` : null,
    options,
  );
}

export function useCsrdActions(organizationId: string) {
  const screenSanctions = useCallback(
    async (vendorId: string) => {
      return apiClient.post<VendorEsgProfile>(
        `/v1/csrd/vendors/${vendorId}/sanctions/screen`,
        {},
        organizationId,
      );
    },
    [organizationId],
  );

  const verifyLei = useCallback(
    async (vendorId: string) => {
      return apiClient.post<VendorEsgProfile>(
        `/v1/csrd/vendors/${vendorId}/lei/verify`,
        {},
        organizationId,
      );
    },
    [organizationId],
  );

  const updateEsgProfile = useCallback(
    async (vendorId: string, data: Partial<VendorEsgProfile>) => {
      return apiClient.patch<VendorEsgProfile>(
        `/v1/csrd/vendors/${vendorId}/esg-profile`,
        data,
        organizationId,
      );
    },
    [organizationId],
  );

  const createQuestionnaire = useCallback(
    async (payload: {
      vendorEsgProfileId: string;
      questionnaireType: string;
      reportingYear: number;
      sentToEmail?: string;
      dueDate?: string;
    }) => {
      return apiClient.post<CsrdQuestionnaire>(
        '/v1/csrd/questionnaires',
        payload,
        organizationId,
      );
    },
    [organizationId],
  );

  const upsertDma = useCallback(
    async (data: {
      reportingYear: number;
      status?: DmaStatus;
      topics?: Record<string, 'material' | 'not_material' | 'not_assessed'>;
      methodologyNotes?: string;
      stakeholderEngaged?: boolean;
      stakeholderNotes?: string;
      esrsVersion?: EsrsVersion;
      isInScopeForCsrd?: boolean;
      employeeCount?: number;
      annualTurnoverEur?: number;
      totalAssetsEur?: number;
    }) => {
      return apiClient.post<DmaAssessment>('/v1/csrd/dma', data, organizationId);
    },
    [organizationId],
  );

  return { screenSanctions, verifyLei, updateEsgProfile, createQuestionnaire, upsertDma };
}

// ─── DMA ─────────────────────────────────────────────────────────────────────

export interface DmaAssessment {
  id: string;
  organizationId: string;
  reportingYear: number;
  status: DmaStatus;
  topics: Record<string, 'material' | 'not_material' | 'not_assessed'>;
  methodologyNotes: string | null;
  stakeholderEngaged: boolean;
  stakeholderNotes: string | null;
  esrsVersion: EsrsVersion;
  isInScopeForCsrd: boolean | null;
  employeeCount: number | null;
  annualTurnoverEur: number | null;
  totalAssetsEur: number | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export function useDmaAssessment(
  reportingYear: number,
  options: { organizationId?: string } = {},
) {
  return useApiSWR<DmaAssessment | null>(
    `/v1/csrd/dma/${reportingYear}`,
    options,
  );
}

export interface QuestionnaireSuggestion {
  vendorId: string;
  vendorName: string;
  suggestedType: string;
  reason: string;
}

export function useQuestionnaireSuggestions(
  reportingYear: number | null,
  options: { organizationId?: string } = {},
) {
  return useApiSWR<{ suggestions: QuestionnaireSuggestion[]; dmaTopics: Record<string, string> }>(
    reportingYear ? `/v1/csrd/dma/${reportingYear}/suggest-questionnaires` : null,
    options,
  );
}
