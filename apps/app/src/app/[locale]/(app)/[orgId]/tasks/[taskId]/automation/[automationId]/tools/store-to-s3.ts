import { tool } from 'ai';
import { z } from 'zod';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { BUCKET_NAME, s3Client } from '@/app/s3';

const MAX_SCRIPT_BYTES = 200_000;

export const storeToS3 = () =>
  tool({
    description:
      'Save the generated automation JavaScript to persistent storage. ' +
      'Call this once, after authoring the final script. The script must start ' +
      'with `module.exports = async (event) => {` on line 1 and contain no ' +
      'top-level imports or statements.',
    inputSchema: z.object({
      orgId: z.string().min(1),
      taskId: z.string().min(1),
      automationId: z.string().min(1),
      content: z.string().min(1),
    }),
    execute: async ({ orgId, taskId, automationId, content }) => {
      if (!BUCKET_NAME || !s3Client) {
        return { success: false, error: 'S3 not configured' };
      }

      if (Buffer.byteLength(content, 'utf8') > MAX_SCRIPT_BYTES) {
        return { success: false, error: 'Script exceeds 200 KB limit' };
      }

      const key = `tasks-automations/${orgId}/${taskId}/${automationId}/draft.js`;
      try {
        await s3Client.send(
          new PutObjectCommand({
            Bucket: BUCKET_NAME,
            Key: key,
            Body: content,
            ContentType: 'application/javascript',
            Metadata: {
              orgId,
              taskId,
              automationId,
            },
          }),
        );
        return {
          success: true,
          bucket: BUCKET_NAME,
          key,
          region: process.env.APP_AWS_REGION,
        };
      } catch (error) {
        console.error('[storeToS3] Failed:', error);
        return {
          success: false,
          error: error instanceof Error ? error.message : 'S3 upload failed',
        };
      }
    },
  });
