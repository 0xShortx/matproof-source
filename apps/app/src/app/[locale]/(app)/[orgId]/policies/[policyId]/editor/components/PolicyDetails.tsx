'use client';

import { PolicyEditor } from '@/components/editor/policy-editor';
import '@/styles/editor.css';
import { useChat } from '@ai-sdk/react';
import { SuggestionsExtension, validateAndFixTipTapContent } from '@matproof/ui/editor';
import type { PolicyDisplayFormat } from '@db';
import type { JSONContent, Editor as TipTapEditor } from '@tiptap/react';
import { Grid, HStack, Section, Stack } from '@matproof/ui';
import {
  Button,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@matproof/ui';
import { Close, MagicWand } from '@matproof/ui/icons';
import { DefaultChatTransport } from 'ai';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { switchPolicyDisplayFormatAction } from '../../actions/switch-policy-display-format';
import { PdfViewer } from '../../components/PdfViewer';
import { updatePolicy } from '../actions/update-policy';
import type { PolicyChatUIMessage } from '../types';
import { InlineEditBubble } from './ai/inline-edit-bubble';
import { markdownToTipTapJSON } from './ai/markdown-utils';
import { PolicyAiAssistant } from './ai/policy-ai-assistant';
import { SuggestionsTopBar } from './ai/suggestions-top-bar';
import { useSuggestions } from '../hooks/use-suggestions';
import { buildPositionMap } from '../lib/build-position-map';

function mapChatErrorToMessage(error: unknown, t: (key: string) => string): string {
  const e = error as { status?: number };
  const status = e?.status;

  if (status === 401 || status === 403) {
    return t('aiErrorNoAccess');
  }
  if (status === 404) {
    return t('aiErrorNotFound');
  }
  if (status === 429) {
    return t('aiErrorTooMany');
  }
  return t('aiErrorUnavailable');
}

interface LatestProposal {
  key: string;
  content: string;
  summary: string;
  title: string;
  detail: string;
  reviewHint: string;
}

/**
 * Scan ALL assistant messages for the latest completed proposePolicy tool call.
 * This ensures the card stays visible even when a new streaming response starts
 * (the previous completed proposal lives on an earlier message).
 */
function getLatestCompletedProposal(messages: PolicyChatUIMessage[], t: (key: string) => string): LatestProposal | null {
  let latest: LatestProposal | null = null;

  for (const msg of messages) {
    if (msg.role !== 'assistant' || !msg.parts) continue;
    for (let index = 0; index < msg.parts.length; index++) {
      const part = msg.parts[index];
      if (!part || part.type !== 'tool-proposePolicy') continue;
      if (part.state === 'input-streaming' || part.state === 'output-error') continue;
      const input = part.input;
      if (!input?.content) continue;

      latest = {
        key: `${msg.id}:${index}`,
        content: input.content,
        summary: input.summary ?? t('aiProposingChanges'),
        title: input.title ?? input.summary ?? t('aiUpdatesReady'),
        detail:
          input.detail ??
          t('aiPreparedUpdate'),
        reviewHint: input.reviewHint ?? t('aiReviewChanges'),
      };
    }
  }

  return latest;
}

interface PolicyContentManagerProps {
  policyId: string;
  policyContent: JSONContent | JSONContent[];
  isPendingApproval: boolean;
  displayFormat?: PolicyDisplayFormat;
  pdfUrl?: string | null;
  /** Whether the AI assistant feature is enabled (behind feature flag) */
  aiAssistantEnabled?: boolean;
  onMutate?: () => void;
}

export function PolicyContentManager({
  policyId,
  policyContent,
  isPendingApproval,
  displayFormat = 'EDITOR',
  pdfUrl,
  aiAssistantEnabled = false,
  onMutate,
}: PolicyContentManagerProps) {
  const t = useTranslations('policies');
  const [showAiAssistant, setShowAiAssistant] = useState(false);
  const [editorKey, setEditorKey] = useState(0);
  const [activeTab, setActiveTab] = useState<string>(displayFormat);
  const previousTabRef = useRef<string>(displayFormat);
  const [currentContent, setCurrentContent] = useState<Array<JSONContent>>(() => {
    const formattedContent = Array.isArray(policyContent)
      ? policyContent
      : [policyContent as JSONContent];
    return formattedContent;
  });

  const [dismissedProposalKey, setDismissedProposalKey] = useState<string | null>(null);
  const [editorInstance, setEditorInstance] = useState<TipTapEditor | null>(null);
  const [chatErrorMessage, setChatErrorMessage] = useState<string | null>(null);

  // Stable callback refs so the extension doesn't need to be recreated
  // when suggestion handlers change
  const suggestionCallbacksRef = useRef<{
    onAccept: (id: string) => void;
    onReject: (id: string) => void;
    onEditClick: (id: string) => void;
    onFeedbackSubmit: (id: string, feedback: string) => void;
    onFeedbackCancel: () => void;
  }>({
    onAccept: () => {},
    onReject: () => {},
    onEditClick: () => {},
    onFeedbackSubmit: () => {},
    onFeedbackCancel: () => {},
  });

  const suggestionsExtension = useMemo(
    () =>
      SuggestionsExtension.configure({
        onAccept: (id: string) => suggestionCallbacksRef.current.onAccept(id),
        onReject: (id: string) => suggestionCallbacksRef.current.onReject(id),
        onEditClick: (id: string) => suggestionCallbacksRef.current.onEditClick(id),
        onFeedbackSubmit: (id: string, feedback: string) => suggestionCallbacksRef.current.onFeedbackSubmit(id, feedback),
        onFeedbackCancel: () => suggestionCallbacksRef.current.onFeedbackCancel(),
        markdownToJSON: markdownToTipTapJSON,
      }),
    [],
  );

  const {
    messages,
    status,
    sendMessage: baseSendMessage,
    stop: stopChat,
  } = useChat<PolicyChatUIMessage>({
    transport: new DefaultChatTransport({
      api: `/api/policies/${policyId}/chat`,
    }),
    onError(error) {
      console.error('Policy AI chat error:', error);
      setChatErrorMessage(mapChatErrorToMessage(error, t));
    },
  });

  const sendMessage = (payload: { text: string }) => {
    setChatErrorMessage(null);
    // Send current editor content so the AI sees the latest state,
    // not stale DB content (e.g. after accepting changes)
    const currentEditorContent = editorInstance
      ? buildPositionMap(editorInstance.state.doc).markdown
      : '';
    baseSendMessage(payload, { body: { currentContent: currentEditorContent } });
  };

  // ── Proposal state management ──────────────────────────────────────
  const latestCompletedProposal = useMemo(
    () => getLatestCompletedProposal(messages, t),
    [messages, t],
  );

  const activeProposal = useMemo(() => {
    if (!latestCompletedProposal) return null;
    if (latestCompletedProposal.key === dismissedProposalKey) return null;
    return latestCompletedProposal;
  }, [latestCompletedProposal, dismissedProposalKey]);

  const proposedPolicyMarkdown = activeProposal?.content ?? null;

  const switchFormat = useAction(switchPolicyDisplayFormatAction, {
    onSuccess: () => {
      previousTabRef.current = activeTab;
    },
    onError: () => {
      toast.error(t('failedToSwitchView'));
      setActiveTab(previousTabRef.current);
      if (previousTabRef.current === 'EDITOR' && aiAssistantEnabled) {
        setShowAiAssistant(true);
      }
    },
  });

  const FEEDBACK_MARKER = '___hunk_feedback___';

  const suggestions = useSuggestions({
    editor: editorInstance,
    proposedMarkdown: proposedPolicyMarkdown,
    onFeedback: (rangeId, feedback) => {
      const range = suggestions.ranges.find((r) => r.id === rangeId);
      if (!range) return;

      sendMessage({
        text: `For the section that says:\n"""\n${range.proposedText}\n"""\n\nFeedback: ${feedback}\n\nApply this feedback ONLY to the section above. Do not change any other sections.\n${FEEDBACK_MARKER}`,
      });
    },
  });

  // Auto-dismiss proposal when ranges transition from active -> inactive
  const wasActiveRef = useRef(false);
  useEffect(() => {
    if (suggestions.isActive) {
      wasActiveRef.current = true;
    } else if (wasActiveRef.current && activeProposal) {
      wasActiveRef.current = false;
      setDismissedProposalKey(activeProposal.key);
    }
  }, [suggestions.isActive, activeProposal]);

  // Reset loading state when AI finishes responding or errors
  useEffect(() => {
    if (status === 'ready' || status === 'error') {
      suggestions.resetLoading();
    }
  }, [status, suggestions.resetLoading]);

  // Wire suggestion callbacks via refs (avoids recreating the extension)
  suggestionCallbacksRef.current = {
    onAccept: suggestions.accept,
    onReject: suggestions.reject,
    onEditClick: suggestions.startEditing,
    onFeedbackSubmit: suggestions.giveFeedback,
    onFeedbackCancel: suggestions.cancelEditing,
  };

  // Filter out per-hunk feedback messages (and their AI responses) from chat display
  const displayMessages = useMemo(() => {
    const result: typeof messages = [];
    for (let i = 0; i < messages.length; i++) {
      const msg = messages[i];
      if (!msg) continue;
      const isFeedbackMsg =
        msg.role === 'user' &&
        msg.parts?.some(
          (part) => part.type === 'text' && part.text.includes(FEEDBACK_MARKER),
        );
      if (isFeedbackMsg) {
        const next = messages[i + 1];
        if (next?.role === 'assistant') i++;
        continue;
      }
      result.push(msg);
    }
    return result;
  }, [messages]);

  return (
    <Stack gap="md">
      <Tabs
        defaultValue={displayFormat}
        value={activeTab}
        onValueChange={(format) => {
          previousTabRef.current = activeTab;
          setActiveTab(format);
          if (format === 'PDF') {
            setShowAiAssistant(false);
          }
          switchFormat.execute({ policyId, format: format as 'EDITOR' | 'PDF' });
        }}
      >
        <Stack gap="md">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="max-w-md">
              <TabsList>
                <TabsTrigger value="EDITOR" disabled={isPendingApproval}>
                  {t('editorView')}
                </TabsTrigger>
                <TabsTrigger value="PDF" disabled={isPendingApproval}>
                  {t('pdfView')}
                </TabsTrigger>
              </TabsList>
            </div>
            {!isPendingApproval && aiAssistantEnabled && activeTab === 'EDITOR' && (
              <Button
                variant={showAiAssistant ? 'default' : 'outline'}
                size="sm"
                onClick={() => setShowAiAssistant((prev) => !prev)}
              >
                <MagicWand size={16} className="mr-2" />
                {t('aiAssistant')}
              </Button>
            )}
          </div>

          {/* Mobile/tablet: AI assistant above the editor */}
          {aiAssistantEnabled && showAiAssistant && activeTab === 'EDITOR' && (
            <div className="lg:hidden h-[400px]">
              <PolicyAiAssistant
                messages={displayMessages}
                status={status}
                errorMessage={chatErrorMessage}
                sendMessage={sendMessage}
                stop={stopChat}
                close={() => setShowAiAssistant(false)}
              />
            </div>
          )}

          <div
            className={
              showAiAssistant && aiAssistantEnabled
                ? 'hidden lg:flex flex-row items-start gap-6'
                : ''
            }
          >
            <div className={showAiAssistant && aiAssistantEnabled ? 'flex-[7] min-w-0' : 'w-full'}>
              <Stack gap="sm">
                <TabsContent value="EDITOR">
                  {suggestions.isActive && (
                    <SuggestionsTopBar
                      activeCount={suggestions.activeCount}
                      totalCount={suggestions.totalCount}
                      currentIndex={suggestions.currentIndex}
                      onAcceptAll={suggestions.acceptAll}
                      onRejectAll={suggestions.rejectAll}
                      onPrev={suggestions.goToPrev}
                      onNext={suggestions.goToNext}
                      onDismiss={() => {
                        suggestions.dismissAll();
                        if (activeProposal) setDismissedProposalKey(activeProposal.key);
                      }}
                    />
                  )}
                  <PolicyEditorWrapper
                    key={editorKey}
                    policyId={policyId}
                    policyContent={currentContent}
                    isPendingApproval={isPendingApproval}
                    onContentChange={setCurrentContent}
                    onEditorReady={setEditorInstance}
                    additionalExtensions={[suggestionsExtension]}
                    suggestionsActive={suggestions.isActive}
                  />
                  {editorInstance && !isPendingApproval && (
                    <InlineEditBubble
                      editor={editorInstance}
                      policyId={policyId}
                      disabled={suggestions.isActive}
                    />
                  )}
                </TabsContent>
                <TabsContent value="PDF">
                  <PdfViewer
                    policyId={policyId}
                    pdfUrl={pdfUrl}
                    isPendingApproval={isPendingApproval}
                    onMutate={onMutate}
                  />
                </TabsContent>
              </Stack>
            </div>

            {/* Desktop: AI assistant side panel */}
            {aiAssistantEnabled && showAiAssistant && activeTab === 'EDITOR' && (
              <div className="hidden lg:block flex-[3] min-w-[320px] sticky top-0 h-[calc(100dvh-24rem)]">
                <PolicyAiAssistant
                  messages={displayMessages}
                  status={status}
                  errorMessage={chatErrorMessage}
                  sendMessage={sendMessage}
                  stop={stopChat}
                  close={() => setShowAiAssistant(false)}
                />
              </div>
            )}
          </div>
        </Stack>
      </Tabs>
    </Stack>
  );
}

function PolicyEditorWrapper({
  policyId,
  policyContent,
  isPendingApproval,
  onContentChange,
  onEditorReady,
  additionalExtensions,
  suggestionsActive = false,
}: {
  policyId: string;
  policyContent: JSONContent | Array<JSONContent>;
  isPendingApproval: boolean;
  onContentChange?: (content: Array<JSONContent>) => void;
  onEditorReady?: (editor: TipTapEditor) => void;
  additionalExtensions?: import('@tiptap/core').Extension[];
  suggestionsActive?: boolean;
}) {
  const formattedContent = Array.isArray(policyContent)
    ? policyContent
    : [policyContent as JSONContent];
  const sanitizedContent = formattedContent
    // Guard against null/primitive entries in stored content before touching
    // node.marks/node.content (these would throw and crash the Content tab).
    .filter((node): node is JSONContent => Boolean(node) && typeof node === 'object')
    .map((node) => {
      if (Array.isArray(node.marks))
        node.marks = node.marks.filter((mark) => mark.type !== 'textStyle');
      if (Array.isArray(node.content)) node.content = node.content.map((child) => child);
      return node;
    });
  const validatedDoc = validateAndFixTipTapContent(sanitizedContent);
  const normalizedContent = (validatedDoc.content || []) as Array<JSONContent>;

  async function savePolicy(content: Array<JSONContent>): Promise<void> {
    if (!policyId) return;

    try {
      await updatePolicy({ policyId, content });
      onContentChange?.(content);
    } catch (error) {
      console.error('Error saving policy:', error);
      throw error;
    }
  }

  return (
    <Section>
      <div className="pb-6 rounded-b-xl shadow-[0_8px_16px_-10px_hsl(0_0%_0%/0.1)]">
        <PolicyEditor
          content={normalizedContent}
          onSave={savePolicy}
          readOnly={isPendingApproval}
          onEditorReady={onEditorReady}
          additionalExtensions={additionalExtensions}
          showToolbar={!suggestionsActive}
        />
      </div>
    </Section>
  );
}
