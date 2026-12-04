import { decrypt, type EncryptedData } from '@/lib/encryption';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { db } from '@db/server';
import { logger, queue, task } from '@trigger.dev/sdk';

const BUCKET_NAME = process.env.APP_AWS_BUCKET_NAME;

const automationExecutionQueue = queue({
  name: 'automation-execution',
  concurrencyLimit: 10,
});

interface ExecuteScriptPayload {
  orgId: string;
  taskId: string;
  automationId: string;
  runId: string;
}

interface ExecutionResult {
  success: boolean;
  output?: any;
  error?: string;
  logs: string[];
  summary?: string;
}

const SCRIPT_TIMEOUT_MS = 300_000;

export const executeAutomationScript = task({
  id: 'execute-automation-script',
  queue: automationExecutionQueue,
  retry: { maxAttempts: 1 },
  run: async (payload: ExecuteScriptPayload): Promise<ExecutionResult> => {
    const { orgId, taskId, automationId, runId } = payload;
    const logs: string[] = [];
    const startedAt = new Date();

    await db.evidenceAutomationRun.update({
      where: { id: runId },
      data: { status: 'running', startedAt },
    });

    const finish = async (result: ExecutionResult) => {
      const completedAt = new Date();
      const runDuration = completedAt.getTime() - startedAt.getTime();
      try {
        await db.evidenceAutomationRun.update({
          where: { id: runId },
          data: {
            status: result.success ? 'completed' : 'failed',
            success: result.success,
            error: result.error?.slice(0, 10_000) ?? null,
            logs: result.logs as any,
            output: (result.output ?? null) as any,
            completedAt,
            runDuration,
          },
        });
      } catch (err) {
        logger.error('Failed to persist EvidenceAutomationRun', { err, runId });
      }
      return result;
    };

    try {
      if (!BUCKET_NAME) {
        return await finish({
          success: false,
          error: 'S3 bucket not configured',
          logs,
        });
      }

      const { s3Client } = await import('@/app/s3');
      const scriptKey = `tasks-automations/${orgId}/${taskId}/${automationId}/draft.js`;
      logs.push(`[SYSTEM] Fetching script from S3: ${scriptKey}`);

      const { Body } = await s3Client.send(
        new GetObjectCommand({ Bucket: BUCKET_NAME, Key: scriptKey }),
      );
      if (!Body) {
        return await finish({
          success: false,
          error: 'Script not found in S3',
          logs,
        });
      }
      const scriptContent = await Body.transformToString();
      logs.push(`[SYSTEM] Script loaded (${scriptContent.length} bytes)`);

      const secrets = await db.secret.findMany({
        where: { organizationId: orgId },
        select: { id: true, name: true, value: true },
      });
      const availableSecrets = secrets.map((s) => s.name);
      logs.push(`[SYSTEM] Available secrets: ${availableSecrets.join(', ') || 'none'}`);

      const getSecret = async (
        providedOrgId: string,
        secretName: string,
      ): Promise<string | null> => {
        try {
          if (providedOrgId !== orgId) {
            logs.push(
              `[SYSTEM] getSecret called with wrong orgId: ${providedOrgId} (expected ${orgId})`,
            );
            return null;
          }
          const secret = secrets.find((s) => s.name === secretName);
          if (!secret) {
            logs.push(`[SYSTEM] Secret '${secretName}' not found`);
            return null;
          }
          const decryptedValue = await decrypt(
            JSON.parse(secret.value) as EncryptedData,
          );
          db.secret
            .update({ where: { id: secret.id }, data: { lastUsedAt: new Date() } })
            .catch(() => {});
          return decryptedValue;
        } catch (err) {
          logs.push(
            `[SYSTEM] Error retrieving secret '${secretName}': ${err instanceof Error ? err.message : String(err)}`,
          );
          return null;
        }
      };

      const customConsole = {
        log: (...args: any[]) => logs.push(`[LOG] ${fmt(args)}`),
        error: (...args: any[]) => logs.push(`[ERROR] ${fmt(args)}`),
        warn: (...args: any[]) => logs.push(`[WARN] ${fmt(args)}`),
        info: (...args: any[]) => logs.push(`[INFO] ${fmt(args)}`),
      };

      const context = {
        console: customConsole,
        getSecret,
        AVAILABLE_SECRETS: availableSecrets,
        fetch: globalThis.fetch,
        Buffer,
        URL,
        URLSearchParams,
        AbortController,
        setTimeout,
        clearTimeout,
        Promise,
        Date,
        Math,
        JSON,
        Object,
        Array,
        String,
        Number,
        Boolean,
        RegExp,
        module: { exports: {} as any },
        exports: {} as any,
      };

      const wrappedScript = `
        return (async function () {
          ${scriptContent}
          return module.exports;
        })()
      `;

      const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
      const executeScript = new AsyncFunction(
        ...Object.keys(context),
        wrappedScript,
      );

      logs.push('[SYSTEM] Starting script execution...');

      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(
          () => reject(new Error(`Script timed out after ${SCRIPT_TIMEOUT_MS / 1000}s`)),
          SCRIPT_TIMEOUT_MS,
        );
      });

      const scriptPromise = executeScript(...Object.values(context));
      const scriptModule = await Promise.race([scriptPromise, timeoutPromise]);

      let result: any;
      if (typeof scriptModule === 'function') {
        const eventObject = { orgId, taskId, automationId };
        logs.push(
          `[SYSTEM] Calling exported function with event: ${JSON.stringify(eventObject)}`,
        );
        result = await scriptModule(eventObject);
      } else if (scriptModule && typeof scriptModule.run === 'function') {
        logs.push('[SYSTEM] Calling module.run');
        result = await scriptModule.run({ orgId, taskId, automationId });
      } else if (scriptModule && typeof scriptModule.default === 'function') {
        logs.push('[SYSTEM] Calling module.default');
        result = await scriptModule.default({ orgId, taskId, automationId });
      } else {
        result = scriptModule;
      }

      logs.push(`[SYSTEM] Script completed, result: ${safeStringify(result)}`);
      return await finish({ success: true, output: result, logs });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorStack = error instanceof Error ? error.stack : undefined;
      logs.push(`[SYSTEM] Script execution failed: ${errorMessage}`);
      if (errorStack) logs.push(`[SYSTEM] Stack: ${errorStack}`);
      logger.error('Automation script execution failed', {
        error: errorMessage,
        stack: errorStack,
        orgId,
        taskId,
        automationId,
      });
      return await finish({ success: false, error: errorMessage, logs });
    }
  },
});

function fmt(args: any[]): string {
  return args
    .map((arg) => (typeof arg === 'object' ? safeStringify(arg) : String(arg)))
    .join(' ');
}

function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}
