/**
 * Task Automation API Client
 *
 * Thin wrapper that invokes server actions. Only UI-reachable operations are
 * exposed — the old enterprise-backed script CRUD (getScript / listScripts /
 * uploadScript) and duplicate run-status fetch were removed in 2026-04.
 */

import {
  analyzeAutomationWorkflow,
  executeAutomationScript,
  getAutomationDraft,
} from '../actions/task-automation-actions';
import type { TaskAutomationExecuteRequest } from './types';

export const taskAutomationApi = {
  scripts: {
    getDraft: async (orgId: string, taskId: string, automationId: string) => {
      const result = await getAutomationDraft(orgId, taskId, automationId);
      if (!result.success) {
        throw new Error(result.error || 'Failed to load script');
      }
      return result.data;
    },
  },

  execution: {
    executeScript: async (data: TaskAutomationExecuteRequest) => {
      const result = await executeAutomationScript(data);
      if (!result.success) {
        throw new Error(result.error || 'Failed to execute script');
      }
      return result.data;
    },
  },

  workflow: {
    analyzeWorkflow: async (scriptContent: string) => {
      const result = await analyzeAutomationWorkflow(scriptContent);
      if (!result.success) {
        throw new Error(result.error || 'Failed to analyze workflow');
      }
      return result.data;
    },
  },
};
