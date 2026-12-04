/**
 * The tools the hosted MCP server registers, as a customer would describe
 * them. Kept in a module of its own so the list can be tested without pulling
 * in React and next-intl.
 *
 * Source of truth is apps/api/src/mcp. mcp-tools.test.ts fails if the two
 * drift, because a page that lists a tool the server does not have sends a
 * customer looking for something that is not there.
 */
export interface McpToolSummary {
  name: string;
  what: string;
}

export interface McpWriteToolSummary extends McpToolSummary {
  scope: string;
}

export const READ_TOOLS: McpToolSummary[] = [
  { name: 'list_frameworks', what: 'Which frameworks this workspace runs' },
  { name: 'get_framework_requirements', what: 'The requirements of one framework, and the controls answering each' },
  { name: 'get_compliance_status', what: 'A score per framework and one for the workspace' },
  { name: 'list_controls', what: 'The controls and their review dates' },
  { name: 'get_control', what: 'One control with its requirements, policies, tasks and evidence' },
  { name: 'list_policies', what: 'The policies, their status and version' },
  { name: 'get_policy', what: 'One policy in full, as text the assistant can quote' },
  { name: 'list_tasks', what: 'The tasks, filtered by status' },
  { name: 'get_task', what: 'One task, including whether it needs evidence before it can close' },
  { name: 'list_evidence', what: 'The evidence submissions' },
  { name: 'list_vendors', what: 'The vendors, with assessment status and DORA criticality' },
  { name: 'list_risks', what: 'The risk register' },
];

export const WRITE_TOOLS: McpWriteToolSummary[] = [
  { name: 'update_task_status', what: 'Move a task', scope: 'task:update' },
  { name: 'create_comment', what: 'Comment on a task, policy, vendor or risk', scope: 'task:create' },
  { name: 'link_evidence', what: 'Link an evidence submission to a control', scope: 'evidence:create' },
];
