import { describe, expect, it } from 'vitest';
import { READ_TOOLS, WRITE_TOOLS } from './mcp-tools';

/**
 * The page tells a customer what their assistant can do. If a tool is added or
 * removed in apps/api/src/mcp and this list is not touched, the page starts
 * lying, and the customer finds out by asking for something that is not there.
 *
 * Keep this list in step with the server's registerTool calls.
 */
const SERVER_TOOLS = [
  'list_frameworks',
  'get_framework_requirements',
  'list_controls',
  'list_policies',
  'list_tasks',
  'list_vendors',
  'list_risks',
  'get_compliance_status',
  'get_policy',
  'get_control',
  'list_evidence',
  'get_task',
  'update_task_status',
  'create_comment',
  'link_evidence',
];

describe('AI assistant settings page', () => {
  it('lists every tool the MCP server registers, and no more', () => {
    const listed = [...READ_TOOLS, ...WRITE_TOOLS].map((tool) => tool.name);
    expect(listed.sort()).toEqual([...SERVER_TOOLS].sort());
  });

  it('names the scope beside every tool that changes something', () => {
    for (const tool of WRITE_TOOLS) {
      expect(tool.scope, tool.name).toMatch(/^[a-z]+:[a-z]+$/);
    }
  });

  it('explains what each tool does, so the list is not just names', () => {
    for (const tool of [...READ_TOOLS, ...WRITE_TOOLS]) {
      expect(tool.what.length, tool.name).toBeGreaterThan(10);
    }
  });
});
