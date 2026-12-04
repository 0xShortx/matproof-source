import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { vectorRouteFor } from '@/lib/vector/core/route';
import { embed } from 'ai';
import { headers } from 'next/headers';
import { z } from 'zod';


export function getComplianceTools() {
  return {
    searchComplianceKnowledge,
    lookupFrameworkRequirements,
    getComplianceStatus,
  };
}

// Supported frameworks for knowledge search
const SUPPORTED_FRAMEWORKS = ['dora', 'soc2', 'iso27001', 'gdpr', 'euaiact', 'cra', 'hipaa', 'pcidss', 'nis2', 'iso42001', 'nen7510', 'iso9001', 'marisk'] as const;

// --- Tool 1: Semantic search against compliance regulation embeddings ---
export const searchComplianceKnowledge = {
  description:
    'Search the compliance knowledge base for relevant regulation text, standards, guidance, and implementation guidance across all frameworks (DORA, SOC 2, ISO 27001, GDPR, EU AI Act, CRA, HIPAA, PCI DSS, NIS 2, ISO 42001, NEN 7510, ISO 9001, BaFin MaRisk). Use this tool BEFORE answering any regulatory or compliance question.',
  inputSchema: z.object({
    query: z.string().describe('The search query about compliance regulations or standards'),
    framework: z
      .enum(SUPPORTED_FRAMEWORKS)
      .optional()
      .describe(
        'Optional framework filter (e.g. dora, soc2, iso27001, gdpr, euaiact, cra). If omitted, searches across all frameworks.',
      ),
    category: z
      .enum(['regulation', 'standard', 'rts_its', 'guidance', 'practical'])
      .optional()
      .describe(
        'Optional content type filter: regulation = law text, standard = framework criteria, rts_its = technical standards, guidance = regulator guidance, practical = implementation guide',
      ),
  }),
  execute: async ({
    query,
    framework,
    category,
  }: {
    query: string;
    framework?: string;
    category?: string;
  }) => {
    // The global KB lives in both indexes; pick the one this org's embeddings
    // use, so a confidential org never embeds its query outside the enclave.
    const session = await auth.api.getSession({ headers: await headers() });
    const organizationId = session?.session.activeOrganizationId;
    if (!organizationId) {
      return { error: 'Unauthorized' };
    }
    const route = await vectorRouteFor(organizationId);
    const vectorIndex = route.index;
    if (!vectorIndex) {
      return { error: 'Vector search is not configured' };
    }

    try {
      const { embedding } = await embed({
        model: route.embedding.model,
        value: query,
      });

      // Build filter: search both dora_regulation and compliance_regulation source types
      let filter =
        'organizationId = "global" AND (sourceType = "dora_regulation" OR sourceType = "compliance_regulation")';
      if (framework) {
        filter += ` AND framework = "${framework}"`;
      }
      if (category) {
        filter += ` AND category = "${category}"`;
      }

      const results = await vectorIndex.query({
        vector: embedding,
        topK: 10,
        includeMetadata: true,
        filter,
      });

      const chunks = results
        .filter((r) => r.score >= 0.3)
        .map((r) => {
          const meta = r.metadata as Record<string, string>;
          return {
            score: r.score,
            content: meta?.content || '',
            documentName: meta?.documentName || '',
            articles: meta?.articles || '',
            source: meta?.source || '',
            category: meta?.category || '',
            framework: meta?.framework || 'dora',
          };
        });

      if (chunks.length === 0) {
        return {
          results: [],
          message: `No relevant compliance knowledge found${framework ? ` for ${framework.toUpperCase()}` : ''}. Try rephrasing your query.`,
        };
      }

      return { results: chunks };
    } catch (error) {
      return {
        error: `Search failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  },
};

// --- Tool 2: Database lookup of framework requirements ---
export const lookupFrameworkRequirements = {
  description:
    'Look up specific compliance requirements from the framework database. Supports all frameworks: DORA, SOC 2, ISO 27001, GDPR, HIPAA, PCI DSS, NIS 2, ISO 42001, NEN 7510, ISO 9001, BaFin MaRisk. Use when the user asks about specific requirements or articles.',
  inputSchema: z.object({
    frameworkName: z
      .string()
      .optional()
      .describe(
        'Framework name to search in, e.g. "DORA", "SOC 2", "ISO 27001", "GDPR". If omitted, searches across all frameworks.',
      ),
    articleIdentifier: z
      .string()
      .optional()
      .describe('Article or requirement identifier to search for, e.g. "Art.11", "CC6.1", "A.5.1"'),
    searchTerm: z
      .string()
      .optional()
      .describe(
        'Search term to find in requirement names/descriptions, e.g. "incident reporting", "access control"',
      ),
  }),
  execute: async ({
    frameworkName,
    articleIdentifier,
    searchTerm,
  }: {
    frameworkName?: string;
    articleIdentifier?: string;
    searchTerm?: string;
  }) => {
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session?.session.activeOrganizationId) {
      return { error: 'Unauthorized' };
    }

    try {
      // Find the framework(s)
      const frameworkWhere: Record<string, unknown> = {};
      if (frameworkName) {
        frameworkWhere.OR = [
          { name: { contains: frameworkName, mode: 'insensitive' } },
          { description: { contains: frameworkName, mode: 'insensitive' } },
        ];
      }

      const frameworks = await db.frameworkEditorFramework.findMany({
        where: frameworkWhere,
        select: { id: true, name: true },
        ...(frameworkName ? {} : { take: 20 }),
      });

      if (frameworks.length === 0) {
        return {
          requirements: [],
          message: frameworkName
            ? `Framework "${frameworkName}" not found in the database.`
            : 'No frameworks found in the database.',
        };
      }

      // Build where clause for requirements
      const whereClause: Record<string, unknown> = {
        frameworkId: { in: frameworks.map((f) => f.id) },
      };

      if (articleIdentifier || searchTerm) {
        const conditions: Record<string, unknown>[] = [];

        if (articleIdentifier) {
          conditions.push(
            { identifier: { contains: articleIdentifier, mode: 'insensitive' } },
            { name: { contains: articleIdentifier, mode: 'insensitive' } },
          );
        }

        if (searchTerm) {
          conditions.push(
            { name: { contains: searchTerm, mode: 'insensitive' } },
            { description: { contains: searchTerm, mode: 'insensitive' } },
          );
        }

        whereClause.OR = conditions;
      }

      const requirements = await db.frameworkEditorRequirement.findMany({
        where: whereClause,
        select: {
          id: true,
          identifier: true,
          name: true,
          description: true,
          framework: {
            select: { name: true },
          },
        },
        take: 20,
      });

      if (requirements.length === 0) {
        return {
          requirements: [],
          message: `No requirements found${frameworkName ? ` in ${frameworkName}` : ''}${articleIdentifier ? ` for "${articleIdentifier}"` : ''}${searchTerm ? ` matching "${searchTerm}"` : ''}.`,
        };
      }

      return {
        frameworks: Array.from(new Set(requirements.map((r) => r.framework.name))),
        requirements: requirements.map((r) => ({
          id: r.id,
          identifier: r.identifier,
          name: r.name,
          description: r.description.substring(0, 500),
          frameworkName: r.framework.name,
        })),
      };
    } catch (error) {
      return {
        error: `Lookup failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  },
};

// --- Tool 3: Organization's compliance status across frameworks ---
export const getComplianceStatus = {
  description:
    "Get the organization's compliance posture for one or all adopted frameworks: total requirements, mapped controls, coverage percentage, and gaps. Supports DORA, SOC 2, ISO 27001, GDPR, and all other frameworks.",
  inputSchema: z.object({
    frameworkName: z
      .string()
      .optional()
      .describe(
        'Framework name to check, e.g. "DORA", "SOC 2", "ISO 27001". If omitted, returns summary across ALL adopted frameworks.',
      ),
    articleFilter: z
      .string()
      .optional()
      .describe(
        'Optional filter for specific article/section, e.g. "Art.11", "CC6", "A.5". Only used when frameworkName is specified.',
      ),
  }),
  execute: async ({
    frameworkName,
    articleFilter,
  }: {
    frameworkName?: string;
    articleFilter?: string;
  }) => {
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    const organizationId = session?.session.activeOrganizationId;
    if (!organizationId) {
      return { error: 'Unauthorized' };
    }

    try {
      // Find framework(s)
      const frameworkWhere: Record<string, unknown> = {};
      if (frameworkName) {
        frameworkWhere.OR = [
          { name: { contains: frameworkName, mode: 'insensitive' } },
          { description: { contains: frameworkName, mode: 'insensitive' } },
        ];
      }

      const frameworks = await db.frameworkEditorFramework.findMany({
        where: frameworkWhere,
        select: { id: true, name: true },
      });

      if (frameworks.length === 0) {
        return {
          message: frameworkName
            ? `Framework "${frameworkName}" not found. Please ensure it has been configured.`
            : 'No frameworks found in the system.',
        };
      }

      // Get org's framework instances (adopted frameworks)
      const frameworkInstances = await db.frameworkInstance.findMany({
        where: {
          organizationId,
          frameworkId: { in: frameworks.map((f) => f.id) },
        },
        select: { id: true, frameworkId: true },
      });

      const adoptedFrameworkIds = new Set(frameworkInstances.map((fi) => fi.frameworkId));

      // Count org's controls, policies, and tasks
      const [controlCount, policyCount, taskCount] = await Promise.all([
        db.control.count({ where: { organizationId } }),
        db.policy.count({ where: { organizationId } }),
        db.task.count({ where: { organizationId } }),
      ]);

      // If requesting a single framework, return detailed status
      if (frameworkName && frameworks.length <= 2) {
        const framework = frameworks[0];
        const instance = frameworkInstances.find((fi) => fi.frameworkId === framework.id);

        const requirementWhere: Record<string, unknown> = {
          frameworkId: framework.id,
        };

        if (articleFilter) {
          requirementWhere.OR = [
            { identifier: { contains: articleFilter, mode: 'insensitive' } },
            { name: { contains: articleFilter, mode: 'insensitive' } },
          ];
        }

        const totalRequirements = await db.frameworkEditorRequirement.count({
          where: requirementWhere,
        });

        if (!instance) {
          return {
            frameworkName: framework.name,
            adopted: false,
            totalRequirements,
            message: `Your organization has not yet adopted ${framework.name}. Go to Frameworks to enable it.`,
          };
        }

        const allRequirements = await db.frameworkEditorRequirement.findMany({
          where: requirementWhere,
          select: {
            id: true,
            identifier: true,
            name: true,
            requirementMaps: {
              where: { frameworkInstanceId: instance.id },
              select: { id: true },
            },
          },
        });

        const mappedRequirements = allRequirements.filter((r) => r.requirementMaps.length > 0);
        const unmappedRequirements = allRequirements.filter((r) => r.requirementMaps.length === 0);
        const coveragePercent =
          totalRequirements > 0
            ? Math.round((mappedRequirements.length / totalRequirements) * 100)
            : 0;

        return {
          frameworkName: framework.name,
          adopted: true,
          totalRequirements,
          mappedRequirements: mappedRequirements.length,
          coveragePercent,
          unmappedGaps: unmappedRequirements.slice(0, 15).map((r) => ({
            identifier: r.identifier,
            name: r.name,
          })),
          totalUnmapped: unmappedRequirements.length,
          organizationCounts: {
            controls: controlCount,
            policies: policyCount,
            tasks: taskCount,
          },
          ...(articleFilter && { filterApplied: articleFilter }),
        };
      }

      // Multi-framework summary
      const summaries = await Promise.all(
        frameworks.map(async (framework) => {
          const instance = frameworkInstances.find((fi) => fi.frameworkId === framework.id);
          const totalRequirements = await db.frameworkEditorRequirement.count({
            where: { frameworkId: framework.id },
          });

          if (!instance) {
            return {
              frameworkName: framework.name,
              adopted: false,
              totalRequirements,
              mappedRequirements: 0,
              coveragePercent: 0,
            };
          }

          const mappedCount = await db.requirementMap.count({
            where: {
              frameworkInstanceId: instance.id,
            },
          });

          return {
            frameworkName: framework.name,
            adopted: true,
            totalRequirements,
            mappedRequirements: mappedCount,
            coveragePercent:
              totalRequirements > 0 ? Math.round((mappedCount / totalRequirements) * 100) : 0,
          };
        }),
      );

      return {
        frameworks: summaries,
        adoptedCount: frameworkInstances.length,
        totalFrameworks: frameworks.length,
        organizationCounts: {
          controls: controlCount,
          policies: policyCount,
          tasks: taskCount,
        },
      };
    } catch (error) {
      return {
        error: `Status check failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  },
};
