'use client';

import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';
import type { BrowserAutomation } from '../hooks/types';
import { useBrowserAutomations } from '../hooks/useBrowserAutomations';
import { useBrowserContext } from '../hooks/useBrowserContext';
import { useBrowserExecution } from '../hooks/useBrowserExecution';
import {
  BrowserAutomationConfigDialog,
  BrowserAutomationsList,
  BrowserLiveView,
  ConnectionsPanel,
  EmptyWithContextState,
  NoContextState,
} from './browser-automations';
import { useBrowserConnections } from '../hooks/useBrowserConnections';
import { toast } from 'sonner';

interface BrowserAutomationsProps {
  taskId: string;
  /** When true, disables creating new automations (shows existing ones read-only) */
  isManualTask?: boolean;
}

export function BrowserAutomations({ taskId, isManualTask = false }: BrowserAutomationsProps) {
  const t = useTranslations('evidence');
  const { orgId } = useParams<{ orgId: string }>();
  const [dialogState, setDialogState] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    automation?: BrowserAutomation;
  }>({ open: false, mode: 'create' });
  const [authUrl, setAuthUrl] = useState('https://github.com');

  // Hooks
  const context = useBrowserContext({ organizationId: orgId });
  const automations = useBrowserAutomations({ taskId, organizationId: orgId });
  const connectionsState = useBrowserConnections({ organizationId: orgId });

  const handleNeedsReauth = useCallback(() => {
    context.startAuth(authUrl);
  }, [context, authUrl]);

  const execution = useBrowserExecution({
    organizationId: orgId,
    onNeedsReauth: handleNeedsReauth,
    onComplete: automations.fetchAutomations,
  });

  // Initialize
  useEffect(() => {
    context.checkContextStatus();
    automations.fetchAutomations();
  }, [context.checkContextStatus, automations.fetchAutomations]);

  // Loading state
  if (automations.isLoading) {
    return null;
  }

  // Execution live view
  if (execution.isExecuting && execution.liveViewUrl) {
    const runningAutomation = automations.automations.find(
      (a) => a.id === execution.runningAutomationId,
    );
    return (
      <BrowserLiveView
        title={t('runningAutomation', { name: runningAutomation?.name || t('automation') })}
        subtitle={t('watchingAiNavigate')}
        liveViewUrl={execution.liveViewUrl}
        variant="execution"
        onCancel={execution.cancelExecution}
      />
    );
  }

  // Auth flow live view
  if (context.showAuthFlow && context.liveViewUrl) {
    return (
      <BrowserLiveView
        title={t('connectBrowser')}
        subtitle={t('logInToEnable')}
        liveViewUrl={context.liveViewUrl}
        variant="auth"
        isChecking={context.status === 'checking'}
        onSave={async () => {
          await context.checkAuth(authUrl);
          // Register the signed-in session as a reusable connection so an
          // automation can be bound to it. Idempotent per host + identity, so a
          // reconnect repoints the existing one rather than duplicating it.
          if (context.contextId) {
            const saved = await connectionsState.saveConnection({
              url: authUrl,
              contextId: context.contextId,
            });
            if (saved) toast.success(t('connectionSaved'));
          }
        }}
        onCancel={context.cancelAuth}
      />
    );
  }

  // For manual tasks with no existing automations, don't show empty states
  if (isManualTask && automations.automations.length === 0) {
    return null;
  }

  // No context - show setup prompt (only for non-manual tasks)
  if (!isManualTask && context.status === 'no-context' && automations.automations.length === 0) {
    return (
      <NoContextState
        isStartingAuth={context.isStartingAuth}
        onStartAuth={(url) => {
          setAuthUrl(url);
          context.startAuth(url);
        }}
      />
    );
  }

  const connectionsPanel =
    !isManualTask && context.status !== 'no-context' ? (
      <ConnectionsPanel
        connections={connectionsState.connections}
        isStartingAuth={context.isStartingAuth}
        onConnect={(url) => {
          setAuthUrl(url);
          context.startAuth(url);
        }}
        onRemove={(id) => void connectionsState.deleteConnection(id)}
      />
    ) : null;

  // Empty state with context (only for non-manual tasks)
  if (!isManualTask && automations.automations.length === 0) {
    return (
      <>
        {connectionsPanel}
        <EmptyWithContextState
          onCreateClick={() => setDialogState({ open: true, mode: 'create' })}
        />
        <BrowserAutomationConfigDialog
          connections={connectionsState.connections}
          isOpen={dialogState.open}
          mode={dialogState.mode}
          initialValues={dialogState.automation}
          isSaving={automations.isSaving}
          onClose={() => setDialogState({ open: false, mode: 'create' })}
          onCreate={automations.createAutomation}
          onUpdate={automations.updateAutomation}
        />
      </>
    );
  }

  // List of automations (disable creation for manual tasks, but allow editing)
  return (
    <>
      {connectionsPanel}
      <BrowserAutomationsList
        automations={automations.automations}
        hasContext={context.status === 'has-context'}
        runningAutomationId={execution.runningAutomationId}
        onRun={execution.runAutomation}
        onCreateClick={
          isManualTask ? undefined : () => setDialogState({ open: true, mode: 'create' })
        }
        onEditClick={(automation) => setDialogState({ open: true, mode: 'edit', automation })}
      />
      <BrowserAutomationConfigDialog
        connections={connectionsState.connections}
        isOpen={dialogState.open}
        mode={dialogState.mode}
        initialValues={dialogState.automation}
        isSaving={automations.isSaving}
        onClose={() => setDialogState({ open: false, mode: 'create' })}
        onCreate={automations.createAutomation}
        onUpdate={automations.updateAutomation}
      />
    </>
  );
}
