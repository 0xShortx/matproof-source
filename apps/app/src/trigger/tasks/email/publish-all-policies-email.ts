import { db } from '@db/server';
import { sendAllPolicyNotificationEmail } from '@matproof/email';
import { isUserUnsubscribed } from '@matproof/email/lib/check-unsubscribe';
import { logger, queue, tags, task } from '@trigger.dev/sdk';

// Queue with concurrency limit to ensure rate limiting
const allPolicyEmailQueue = queue({
  name: 'all-policy-email-queue',
  concurrencyLimit: 2,
});

interface AllPolicyEmailPayload {
  email: string;
  userName: string;
  organizationId: string;
  organizationName: string;
  locale?: 'en' | 'de';
}

export const sendPublishAllPoliciesEmail = task({
  id: 'send-publish-all-policies-email',
  queue: allPolicyEmailQueue,
  run: async (payload: AllPolicyEmailPayload) => {
    await tags.add([`org:${payload.organizationId}`]);

    logger.info('Sending all policies published email', {
      email: payload.email,
      organizationName: payload.organizationName,
    });

    try {
      const unsubscribed = await isUserUnsubscribed(db, payload.email, 'policyNotifications');
      if (unsubscribed) {
        logger.info('User is unsubscribed from email notifications, skipping', {
          email: payload.email,
        });
        return {
          success: true,
          email: payload.email,
          skipped: true,
          reason: 'unsubscribed',
        };
      }

      await sendAllPolicyNotificationEmail(payload);

      logger.info('Successfully sent all policies email', {
        email: payload.email,
        organizationName: payload.organizationName,
      });

      return {
        success: true,
        email: payload.email,
      };
    } catch (error) {
      logger.error('Failed to send all policies email', {
        email: payload.email,
        error: error instanceof Error ? error.message : String(error),
      });

      throw error;
    }
  },
});

