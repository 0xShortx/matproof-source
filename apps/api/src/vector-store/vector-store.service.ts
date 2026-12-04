import { Injectable, Logger } from '@nestjs/common';
import { resolveAiRouting } from '../ai/confidential-routing';
import { aiModel } from '@matproof/ai';
import { generateText } from 'ai';
import type { SimilarContentResult } from './lib';
import {
  countEmbeddings,
  deleteManualAnswerFromVector,
  findSimilarContent,
  listManualAnswerEmbeddings,
  syncManualAnswerToVector,
  syncOrganizationEmbeddings,
} from './lib';

@Injectable()
export class VectorStoreService {
  private readonly logger = new Logger(VectorStoreService.name);
  async syncOrganization(organizationId: string): Promise<void> {
    await syncOrganizationEmbeddings(organizationId);
  }

  async syncManualAnswer(manualAnswerId: string, organizationId: string) {
    return syncManualAnswerToVector(manualAnswerId, organizationId);
  }

  async deleteManualAnswer(manualAnswerId: string, organizationId: string) {
    return deleteManualAnswerFromVector(manualAnswerId, organizationId);
  }

  async searchSimilarContent(
    question: string,
    organizationId: string,
  ): Promise<SimilarContentResult[]> {
    return findSimilarContent(question, organizationId);
  }

  async countOrganizationEmbeddings(
    organizationId: string,
    sourceType?: 'policy' | 'context' | 'manual_answer',
  ) {
    return countEmbeddings(organizationId, sourceType);
  }

  async listManualAnswers(organizationId: string) {
    return listManualAnswerEmbeddings(organizationId);
  }

  async queryWithRAG(
    question: string,
    organizationId: string,
  ): Promise<{
    answer: string | null;
    sources: Array<{
      sourceType: string;
      sourceId: string;
      sourceName?: string;
      score: number;
    }>;
  }> {
    const similarContent = await findSimilarContent(question, organizationId);

    this.logger.log(
      `RAG query: "${question.substring(0, 80)}" → ${similarContent.length} chunks`,
    );

    if (similarContent.length === 0) {
      return { answer: null, sources: [] };
    }

    // Build context from retrieved chunks
    const contextParts = similarContent.slice(0, 20).map((result, i) => {
      let sourceInfo = '';
      if (result.policyName) {
        sourceInfo = `Source: Policy "${result.policyName}"`;
      } else if (result.documentName) {
        sourceInfo = `Source: Document "${result.documentName}"`;
      } else if (result.contextQuestion) {
        sourceInfo = `Source: Context Q&A`;
      } else {
        sourceInfo = `Source: ${result.sourceType}`;
      }
      return `[${i + 1}] ${sourceInfo}\n${result.content}`;
    });

    const context = contextParts.join('\n\n');

    const routing = await resolveAiRouting(organizationId);

    const { text } = await generateText({
      model: aiModel('balanced', routing),
      experimental_telemetry: { isEnabled: true, functionId: 'vector-store-qa' },
      system: `You are an expert compliance analyst. Answer questions based ONLY on the provided organizational context. Use first person plural (we, our). If the context doesn't contain enough information, say so clearly.`,
      prompt: `Question: ${question}\n\nContext:\n${context}\n\nAnswer based ONLY on the context above.`,
    });

    // Build deduplicated sources
    const seenIds = new Set<string>();
    const sources = similarContent
      .filter((r) => {
        if (seenIds.has(r.sourceId)) return false;
        seenIds.add(r.sourceId);
        return true;
      })
      .slice(0, 10)
      .map((r) => ({
        sourceType: r.sourceType,
        sourceId: r.sourceId,
        sourceName:
          r.policyName || r.documentName || r.manualAnswerQuestion || undefined,
        score: r.score,
      }));

    return { answer: text.trim(), sources };
  }
}
