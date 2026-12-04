import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { openai } from '@ai-sdk/openai';
import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  stepCountIs,
  streamText,
} from 'ai';
import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import type { ChatUIMessage } from '@/app/[locale]/(app)/[orgId]/tasks/[taskId]/automation/[automationId]/components/chat/types';
import { getTaskAutomationTools } from '@/app/[locale]/(app)/[orgId]/tasks/[taskId]/automation/[automationId]/tools/task-automation-tools';
import { AVAILABLE_MODELS, DEFAULT_MODEL_ID, toOpenAIModelName } from '../models/model-catalog';
import automationPrompt from './automation-prompt';
import lambdaPrompt from './prompt';

export const runtime = 'nodejs';
export const maxDuration = 300;

interface BodyData {
  messages: ChatUIMessage[];
  modelId?: string;
  reasoningEffort?: 'low' | 'medium';
  orgId?: string;
  taskId: string;
}

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = (await req.json()) as BodyData;
  const { messages, modelId = DEFAULT_MODEL_ID, reasoningEffort, taskId } = body;

  const orgId = body.orgId ?? session.session.activeOrganizationId;
  if (!orgId) {
    return NextResponse.json({ error: 'Organization context required' }, { status: 400 });
  }
  if (!taskId) {
    return NextResponse.json({ error: 'Missing taskId' }, { status: 400 });
  }

  const model = AVAILABLE_MODELS.find((m) => m.id === modelId);
  if (!model) {
    return NextResponse.json(
      {
        error: `Model ${modelId} not found. Valid: ${AVAILABLE_MODELS.map((m) => m.id).join(', ')}`,
      },
      { status: 400 },
    );
  }

  const member = await db.member.findFirst({
    where: { organizationId: orgId, userId: session.user.id, deactivated: false },
    select: { id: true },
  });
  if (!member) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const task = await db.task.findFirst({
    where: { id: taskId, organizationId: orgId },
    select: { id: true },
  });
  if (!task) {
    return NextResponse.json({ error: 'Task not found' }, { status: 404 });
  }

  const secrets = await db.secret.findMany({
    where: { organizationId: orgId },
    select: { name: true, category: true, description: true },
  });
  const availableSecrets = secrets.map((s) => s.name);

  const actualValuesJson = JSON.stringify({
    ORG_ID: orgId,
    TASK_ID: taskId,
    AVAILABLE_SECRETS: availableSecrets,
  });
  const fullPromptContext = `\n${lambdaPrompt}\n\n---\n`;
  const prompt = `${automationPrompt}\n\nFULL_PROMPT_CONTEXT:\n${fullPromptContext}\n\nACTUAL_VALUES_JSON:\n${actualValuesJson}`;

  return createUIMessageStreamResponse({
    stream: createUIMessageStream({
      originalMessages: messages,
      execute: ({ writer }) => {
        const result = streamText({
          model: openai(toOpenAIModelName(modelId)),
          providerOptions: reasoningEffort
            ? { openai: { reasoningEffort } }
            : undefined,
          system: prompt,
          messages: convertToModelMessages(
            messages.map((message) => {
              message.parts = message.parts.map((part) => {
                if (part.type === 'data-report-errors') {
                  return {
                    type: 'text',
                    text:
                      `There are errors in the generated code. This is the summary of the errors we have:\n` +
                      `\`\`\`${part.data.summary}\`\`\`\n` +
                      (part.data.paths?.length
                        ? `The following files may contain errors:\n` +
                          `\`\`\`${part.data.paths?.join('\n')}\`\`\`\n`
                        : '') +
                      `Fix the errors reported.`,
                  };
                }
                return part;
              });
              return message;
            }),
          ),
          stopWhen: stepCountIs(20),
          tools: getTaskAutomationTools(),
          onError: (error) => {
            console.error('[tasks-automations/chat] AI error:', JSON.stringify(error, null, 2));
          },
        });
        result.consumeStream();
        writer.merge(
          result.toUIMessageStream({
            sendReasoning: true,
            sendStart: false,
            messageMetadata: () => ({ model: model.name }),
          }),
        );
      },
    }),
  });
}
