import { logger, metadata, queue, schemaTask, tags } from '@trigger.dev/sdk';
import { z } from 'zod';
import { processPolicyUpdate } from './update-policies-helpers';

if (!process.env.OPENAI_API_KEY) {
  throw new Error('OPENAI_API_KEY is not set');
}

// v4: define queue ahead of time
export const updatePolicyQueue = queue({ name: 'update-policy', concurrencyLimit: 50 });

/** Shared by the retry config and the final-attempt check in the catch block. */
const MAX_ATTEMPTS = 2;

export const updatePolicy = schemaTask({
  id: 'update-policy',
  maxDuration: 600, // 10 minutes.
  queue: updatePolicyQueue,
  retry: {
    // Deliberately low. Each attempt is a FULL policy generation on the prose
    // model, so a systematically-failing policy costs maxAttempts × a whole
    // document — not a cheap ping. On 2026-08-07 nine policies hit a schema
    // error that no retry could fix and burned 45 generations (~1,214s) proving
    // it five times each. Transient provider errors clear on the second try;
    // anything that survives two attempts is a bug to fix, not to re-buy.
    maxAttempts: MAX_ATTEMPTS,
  },
  schema: z.object({
    organizationId: z.string(),
    policyId: z.string(),
    contextHub: z.string(),
    // 'onboarding' = background setup job: never undo a publish or an edit the
    // user made while it ran. Omitted = Regenerate button (old behaviour).
    source: z.enum(['onboarding', 'manual']).optional(),
    frameworks: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        version: z.string(),
        description: z.string(),
        visible: z.boolean(),
        regulatoryBody: z.string().nullable().optional(),
        effectiveDate: z.date().nullable().optional(),
        jurisdiction: z.string().nullable().optional(),
        createdAt: z.date(),
        updatedAt: z.date(),
      }).passthrough(),
    ),
  }),
  run: async (params, { ctx }) => {
    try {
      await tags.add([`org:${params.organizationId}`]);
      logger.info(`Starting policy update for policy ${params.policyId}`);

      // Update parent metadata to mark this policy as processing
      // Use individual metadata keys since we can't read the parent object
      if (metadata.parent) {
        metadata.parent.set(`policy_${params.policyId}_status`, 'processing');
      }

      const result = await processPolicyUpdate(params as Parameters<typeof processPolicyUpdate>[0]);

      // Update parent metadata to track progress
      if (metadata.parent) {
        // Update this policy's status to completed using individual key
        metadata.parent.set(`policy_${params.policyId}_status`, 'completed');

        // Increment completed count
        metadata.parent.increment('policiesCompleted', 1);

        // Decrement remaining count
        metadata.parent.increment('policiesRemaining', -1);
      }

      logger.info(`Successfully updated policy ${params.policyId}`);
      return result;
    } catch (error) {
      // Record the failure in the parent's metadata, but ONLY once retries are
      // exhausted — doing it on every attempt would double-count when attempt 2
      // succeeds after attempt 1 failed.
      //
      // Without this a failed policy is invisible: its status stays at
      // 'processing' forever, policiesRemaining never reaches zero, and the org
      // silently keeps the unpersonalised template text. That is exactly how 9
      // policies across two customers (Cyberfy Consulting AG, Carlo gavazzi) sat
      // unnoticed on 2026-08-07 — the token waste was found first, and the
      // customer-facing damage only turned up because someone went looking.
      const isFinalAttempt = ctx.attempt.number >= MAX_ATTEMPTS;
      if (metadata.parent && isFinalAttempt) {
        metadata.parent.set(`policy_${params.policyId}_status`, 'failed');
        metadata.parent.increment('policiesFailed', 1);
        // Keep the counter honest so the caller can tell "finished with
        // failures" from "still running".
        metadata.parent.increment('policiesRemaining', -1);
      }

      logger.error(`Error updating policy ${params.policyId}:`, {
        error: error instanceof Error ? error.message : String(error),
        policyId: params.policyId,
        organizationId: params.organizationId,
        attempt: ctx.attempt.number,
        isFinalAttempt,
      });
      throw error;
    }
  },
});
