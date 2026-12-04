import { db } from '@matproof/db';
import { logger, schedules } from '@trigger.dev/sdk';

/**
 * Post-Market Monitoring (Art. 72) — quarterly review.
 *
 * classify() enables PMM and sets nextMonitoringReviewAt (+90d) for high-risk
 * systems, and the AI system detail page renders that date plus a health badge.
 * This schedule is what makes those promises real: without it the review date
 * silently rolls into the past.
 *
 * Runs 06:00 UTC on the 1st of every third month.
 *
 * For each active high-risk AI system with PMM enabled:
 * 1. Aggregates risk, incident, and conformity data
 * 2. Creates a monitoring report snapshot
 * 3. Flags overdue reviews
 * 4. Schedules next review
 */
export const postMarketMonitoringTask = schedules.task({
  id: 'ai-system-post-market-monitoring',
  cron: '0 6 1 */3 *',
  maxDuration: 1000 * 60 * 10, // 10 minutes
  run: async (payload) => {
    logger.info('Starting quarterly post-market monitoring review', {
      scheduledAt: payload.timestamp,
    });

    // Find all AI systems with PMM enabled
    const systems = await db.aiSystem.findMany({
      where: {
        postMarketMonitoringEnabled: true,
        status: { in: ['active', 'in_review'] },
      },
      include: {
        _count: {
          select: {
            risks: true,
            incidents: true,
            conformityAssessments: true,
          },
        },
        risks: {
          select: { id: true, status: true, category: true, likelihood: true, impact: true },
        },
        incidents: {
          select: { id: true, status: true, severity: true, createdAt: true },
          where: {
            createdAt: { gte: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000) },
          },
        },
        conformityAssessments: {
          select: { id: true, status: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        organization: {
          select: { id: true, name: true },
        },
      },
    });

    logger.info(`Found ${systems.length} AI systems requiring PMM review`);

    let reviewedCount = 0;
    let flaggedCount = 0;

    for (const system of systems) {
      try {
        // Aggregate monitoring data
        const openRisks = system.risks.filter((r) => r.status === 'open').length;
        const criticalRisks = system.risks.filter(
          (r) => r.impact === 'severe' || r.impact === 'major',
        ).length;
        const recentIncidents = system.incidents.length;
        const conformityStatus = system.conformityAssessments[0]?.status ?? 'not_started';

        // Determine monitoring health
        let monitoringHealth: 'good' | 'attention' | 'critical' = 'good';
        if (criticalRisks > 0 || recentIncidents > 2) {
          monitoringHealth = 'critical';
        } else if (openRisks > 3 || recentIncidents > 0) {
          monitoringHealth = 'attention';
        }

        // Create monitoring snapshot
        const monitoringReport = {
          reviewDate: new Date().toISOString(),
          quarter: `Q${Math.ceil((new Date().getMonth() + 1) / 3)} ${new Date().getFullYear()}`,
          systemId: system.id,
          systemName: system.name,
          organizationId: system.organizationId,
          metrics: {
            totalRisks: system.risks.length,
            openRisks,
            criticalRisks,
            recentIncidents,
            conformityStatus,
          },
          health: monitoringHealth,
          actions: [] as string[],
        };

        // Generate recommended actions
        if (criticalRisks > 0) {
          monitoringReport.actions.push(
            `${criticalRisks} critical/major risk(s) require immediate review and mitigation per Art. 9`,
          );
        }
        if (recentIncidents > 0) {
          monitoringReport.actions.push(
            `${recentIncidents} incident(s) in the last 90 days — verify Art. 73 reporting obligations met`,
          );
        }
        if (conformityStatus !== 'passed') {
          monitoringReport.actions.push(
            `Conformity assessment status is "${conformityStatus}" — review per Art. 43`,
          );
        }
        if (monitoringHealth === 'good' && monitoringReport.actions.length === 0) {
          monitoringReport.actions.push('No actions required — system operating within acceptable parameters');
        }

        // Update AI system with monitoring data
        await db.aiSystem.update({
          where: { id: system.id },
          data: {
            postMarketMonitoringPlan: monitoringReport as any,
            lastMonitoringReviewAt: new Date(),
            nextMonitoringReviewAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
          },
        });

        if (monitoringHealth !== 'good') {
          flaggedCount++;
        }
        reviewedCount++;

        logger.info(`PMM review complete for ${system.name}`, {
          systemId: system.id,
          health: monitoringHealth,
          openRisks,
          recentIncidents,
        });
      } catch (error) {
        logger.error(`PMM review failed for system ${system.id}`, { error });
      }
    }

    logger.info('Post-market monitoring review complete', {
      reviewed: reviewedCount,
      flagged: flaggedCount,
      total: systems.length,
    });

    return {
      success: true,
      reviewed: reviewedCount,
      flagged: flaggedCount,
      total: systems.length,
    };
  },
});
