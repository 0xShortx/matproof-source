'use client';

import { AIChatBody, HStack, Stack, Text } from '@matproof/ui';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Textarea } from '@matproof/ui';
import {
  ArrowDown,
  CheckmarkFilled,
  CircleFilled,
  Close,
  Error,
  Time,
} from '@matproof/ui/icons';
import type { ChatStatus } from 'ai';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { PolicyChatUIMessage } from '../../types';

interface PolicyAiAssistantProps {
  messages: PolicyChatUIMessage[];
  status: ChatStatus;
  errorMessage?: string | null;
  sendMessage: (payload: { text: string }) => void;
  stop?: () => void;
  close?: () => void;
  hasActiveProposal?: boolean;
}

export function PolicyAiAssistant({
  messages,
  status,
  errorMessage,
  sendMessage,
  stop,
  close,
  hasActiveProposal,
}: PolicyAiAssistantProps) {
  const t = useTranslations('policies');
  const [input, setInput] = useState('');

  const isLoading = status === 'streaming' || status === 'submitted';

  const hasActiveTool = messages.some(
    (m) =>
      m.role === 'assistant' &&
      m.parts.some(
        (p) =>
          p.type === 'tool-proposePolicy' &&
          (p.state === 'input-streaming' ||
            p.state === 'output-available' ||
            p.state === 'output-error'),
      ),
  );

  const handleSubmit = () => {
    if (!input.trim()) return;
    sendMessage({ text: input });
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <Card className="w-full">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{t('aiAssistant')}</CardTitle>
        {close && (
          <Button variant="ghost" size="icon" onClick={close}>
            <Close size={16} />
          </Button>
        )}
      </CardHeader>
      <CardContent>
        <Stack gap="md">
        <AIChatBody>
          <Stack gap="sm">
            {messages.length === 0 ? (
              <Stack gap="sm">
                <Text size="sm" variant="muted">
                  {t('aiAssistantIntro')}
                </Text>
                <Stack gap="xs">
                  <Text size="xs" variant="muted">
                    {t('aiAssistantExample1')}
                  </Text>
                  <Text size="xs" variant="muted">
                    {t('aiAssistantExample2')}
                  </Text>
                  <Text size="xs" variant="muted">
                    {t('aiAssistantExample3')}
                  </Text>
                </Stack>
              </Stack>
            ) : (
              messages.map((message) => (
                <MessageBubble
                  key={message.id}
                  message={message}
                  hasActiveProposal={hasActiveProposal}
                />
              ))
            )}
            {isLoading && !hasActiveTool && (
              <Text size="sm" variant="muted">
                {t('thinking')}
              </Text>
            )}
          </Stack>
        </AIChatBody>

        {errorMessage && (
          <Stack>
            <Text size="xs" variant="destructive">
              {errorMessage}
            </Text>
          </Stack>
        )}

        <Stack gap="xs">
          <Textarea
            className="w-full"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t('askAboutPolicy')}
            rows={2}
          />
          <HStack justify="end">
            {isLoading && stop ? (
              <Button size="sm" variant="outline" onClick={stop}>
                {t('stop') ?? 'Stop'}
              </Button>
            ) : (
              <Button size="sm" onClick={handleSubmit} disabled={isLoading || !input.trim()}>
                {t('send')}
              </Button>
            )}
          </HStack>
          {/* EU AI Act Art. 50: disclose AI-generated suggestions. */}
          <p className="text-xs text-muted-foreground">{t('aiPolicyDisclosure')}</p>
        </Stack>
        </Stack>
      </CardContent>
    </Card>
  );
}

function MessageBubble({
  message,
  hasActiveProposal,
}: {
  message: PolicyChatUIMessage;
  hasActiveProposal?: boolean;
}) {
  const isUser = message.role === 'user';

  return (
    <div
      className={
        isUser ? 'ml-auto max-w-[85%] rounded-lg bg-secondary px-3 py-2' : 'text-foreground'
      }
    >
      {message.parts.map((part, index) => {
        if (part.type === 'text') {
          return (
            <div key={`${message.id}-${index}`} className="whitespace-pre-wrap text-sm">
              {part.text}
            </div>
          );
        }

        if (part.type === 'tool-proposePolicy') {
          return (
            <ToolCard
              key={`${message.id}-${index}`}
              part={part}
              hasActiveProposal={hasActiveProposal}
            />
          );
        }

        if (
          part.type === 'tool-listVendors' ||
          part.type === 'tool-getVendor' ||
          part.type === 'tool-listPolicies' ||
          part.type === 'tool-getPolicy' ||
          part.type === 'tool-listEvidence'
        ) {
          return (
            <DataToolCard
              key={`${message.id}-${index}`}
              toolName={part.type}
              state={part.state}
            />
          );
        }

        return null;
      })}
    </div>
  );
}

function ToolCard({
  part,
  hasActiveProposal,
}: {
  part: {
    type: 'tool-proposePolicy';
    state: 'input-streaming' | 'input-available' | 'output-available' | 'output-error';
    input?: {
      title?: string;
      summary?: string;
      detail?: string;
      content?: string;
    };
  };
  hasActiveProposal?: boolean;
}) {
  const t = useTranslations('policies');
  const toolInput = part.input;

  const isInProgress = part.state === 'input-streaming' || part.state === 'input-available';
  const isCompleted = part.state === 'output-available';

  const title =
    (isCompleted
      ? toolInput?.title || toolInput?.summary
      : toolInput?.title || t('configuringPolicyUpdates')) || t('policyUpdatesReady');

  const bodyText = (() => {
    if (isInProgress) {
      return (
        toolInput?.detail ||
        t('preparingUpdatedPolicy')
      );
    }
    if (isCompleted) {
      return (
        toolInput?.detail ||
        t('updatedPolicyReady')
      );
    }
    return (
      toolInput?.detail ||
      t('reviewProposedChanges')
    );
  })();

  const truncatedBodyText = bodyText.length > 180 ? `${bodyText.slice(0, 177)}…` : bodyText;

  type ToolState = typeof part.state;
  const statusConfig: Record<ToolState, { label: string; icon: React.ReactNode }> = {
    'input-streaming': { label: t('toolDrafting'), icon: <CircleFilled size={12} /> },
    'input-available': {
      label: t('toolRunning'),
      icon: <Time size={12} className="animate-pulse" />,
    },
    'output-available': {
      label: t('toolCompleted'),
      icon: <CheckmarkFilled size={12} className="text-primary" />,
    },
    'output-error': { label: t('toolError'), icon: <Error size={12} className="text-destructive" /> },
  };

  const { label, icon } = statusConfig[part.state];

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Badge variant="secondary">
          <HStack gap="xs" align="center">
            {icon}
            <span className="text-[10px] uppercase tracking-wider">{label}</span>
          </HStack>
        </Badge>
      </CardHeader>
      <CardContent>
        <Stack gap="sm">
          <Text size="xs" variant="muted">
            {truncatedBodyText}
          </Text>
          {hasActiveProposal && isCompleted && (
            <HStack gap="xs" align="center">
              <ArrowDown size={12} className="text-primary" />
              <Text size="xs" variant="primary">
                {t('viewProposedChangesBelow')}
              </Text>
            </HStack>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}

const TOOL_LABELS: Record<string, { loading: string; done: string }> = {
  'tool-listVendors': { loading: 'Fetching vendors', done: 'Fetched vendors' },
  'tool-getVendor': { loading: 'Looking up vendor details', done: 'Looked up vendor details' },
  'tool-listPolicies': { loading: 'Fetching policies', done: 'Fetched policies' },
  'tool-getPolicy': { loading: 'Reading policy content', done: 'Read policy content' },
  'tool-listEvidence': { loading: 'Fetching evidence', done: 'Fetched evidence' },
};

function DataToolCard({
  toolName,
  state,
}: {
  toolName: string;
  state: string;
}) {
  const isComplete = state === 'output-available';
  const labels = TOOL_LABELS[toolName] ?? { loading: 'Fetching data', done: 'Fetched data' };

  if (isComplete) {
    return (
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground/70">
        <svg className="h-3 w-3 text-primary/60" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 6L9 17l-5-5" />
        </svg>
        <span>{labels.done}</span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
      <svg
        className="h-3 w-3 shrink-0 animate-spin text-primary"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      >
        <path d="M21 12a9 9 0 1 1-6.219-8.56" />
      </svg>
      <span>{labels.loading}...</span>
    </div>
  );
}
