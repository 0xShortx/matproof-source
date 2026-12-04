import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';

// Mock the Prisma client BEFORE importing the service. Every model method is a
// jest.fn returning []/null by default; individual tests override as needed.
// `$transaction` runs its callback against a `tx` whose auditLog ops are stubbed
// so the hash-chain emitter (mcp-audit.ts) can run without a real DB.
const txMock = {
  $executeRaw: jest.fn(),
  auditLog: {
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
};
const db = {
  frameworkInstance: { findMany: jest.fn(), findUnique: jest.fn() },
  frameworkEditorRequirement: { findMany: jest.fn() },
  requirementMap: { findMany: jest.fn() },
  control: { findMany: jest.fn(), findUnique: jest.fn() },
  policy: { findMany: jest.fn(), findUnique: jest.fn() },
  task: { findMany: jest.fn(), findUnique: jest.fn() },
  evidenceSubmission: { findMany: jest.fn() },
  vendor: { findMany: jest.fn() },
  risk: { findMany: jest.fn() },
  member: { findFirst: jest.fn() },
  $transaction: jest.fn((cb: (tx: typeof txMock) => unknown) => cb(txMock)),
};
jest.mock('@db', () => ({ db }));

import { McpService } from './mcp.service';
import { richTextToMarkdown } from './tools/reads-detail';

const EXPECTED_TOOLS = [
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
].sort();

function buildDeps() {
  return {
    tasks: { updateTask: jest.fn(), getApiKeyActorUserId: jest.fn() },
    comments: { createComment: jest.fn() },
    evidenceLinks: { createLink: jest.fn() },
  };
}

async function connectClient(organizationId: string, scopes: string[] = []) {
  const deps = buildDeps();
  const service = new McpService(
    deps.tasks as never,
    deps.comments as never,
    deps.evidenceLinks as never,
  );
  const server = service.buildServer({ organizationId, scopes });
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'test', version: '1.0.0' });
  await Promise.all([
    server.connect(serverTransport),
    client.connect(clientTransport),
  ]);
  return { client, server, deps };
}

describe('McpService', () => {
  beforeEach(() => {
    for (const model of Object.values(db)) {
      if (typeof model === 'function') continue;
      for (const fn of Object.values(model)) {
        fn.mockReset().mockResolvedValue([]);
      }
    }
    db.$transaction.mockClear();
    txMock.$executeRaw.mockReset().mockResolvedValue(1);
    txMock.auditLog.findFirst.mockReset().mockResolvedValue(null);
    txMock.auditLog.create.mockReset().mockResolvedValue({
      id: 'aud_1',
      seq: BigInt(1),
      timestamp: new Date('2026-01-01T00:00:00.000Z'),
      memberId: 'mem_owner',
      entityType: 'task',
      entityId: 'tsk_1',
    });
    txMock.auditLog.update.mockReset().mockResolvedValue({});
  });

  it('registers the 12 read tools plus the 3 write tools', async () => {
    const { client } = await connectClient('org_a');
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(EXPECTED_TOOLS);
  });

  it('scopes list_frameworks to the caller organization', async () => {
    db.frameworkInstance.findMany.mockResolvedValue([]);
    const { client } = await connectClient('org_a');
    await client.callTool({ name: 'list_frameworks', arguments: {} });
    expect(db.frameworkInstance.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ organizationId: 'org_a' }),
      }),
    );
  });

  it('never returns another org’s framework requirements (anti-leak)', async () => {
    db.frameworkInstance.findUnique.mockResolvedValue({
      organizationId: 'org_b',
      frameworkId: 'frk_1',
    });
    const { client } = await connectClient('org_a');
    const res = (await client.callTool({
      name: 'get_framework_requirements',
      arguments: { frameworkId: 'frm_belongs_to_b' },
    })) as { isError?: boolean };
    expect(res.isError).toBe(true);
    expect(db.frameworkEditorRequirement.findMany).not.toHaveBeenCalled();
  });

  it('rejects update_task_status when the key lacks task:update scope', async () => {
    const { client, deps } = await connectClient('org_a', ['task:read']);
    const res = (await client.callTool({
      name: 'update_task_status',
      arguments: { taskId: 'tsk_1', status: 'done' },
    })) as { isError?: boolean };
    expect(res.isError).toBe(true);
    expect(deps.tasks.updateTask).not.toHaveBeenCalled();
  });

  it('update_task_status attributes to the owner (API-key) and appends an audit row', async () => {
    db.member.findFirst.mockResolvedValue({
      id: 'mem_owner',
      userId: 'usr_owner',
    });
    const { client, deps } = await connectClient('org_a', ['task:update']);
    deps.tasks.updateTask.mockResolvedValue({ id: 'tsk_1', status: 'done' });

    const res = (await client.callTool({
      name: 'update_task_status',
      arguments: { taskId: 'tsk_1', status: 'done' },
    })) as { isError?: boolean };

    expect(res.isError).toBeFalsy();
    // Owner-fallback userId is passed as the changedBy actor.
    expect(deps.tasks.updateTask).toHaveBeenCalledWith(
      'org_a',
      'tsk_1',
      { status: 'done' },
      'usr_owner',
    );
    // A hash-chained audit row was written (findFirst → create → update).
    expect(db.$transaction).toHaveBeenCalledTimes(1);
    expect(txMock.auditLog.create).toHaveBeenCalledTimes(1);
    expect(txMock.auditLog.update).toHaveBeenCalledTimes(1);
  });

  it('empty scopes (legacy full access) still allow writes', async () => {
    db.member.findFirst.mockResolvedValue({
      id: 'mem_owner',
      userId: 'usr_owner',
    });
    const { client, deps } = await connectClient('org_a', []);
    deps.tasks.updateTask.mockResolvedValue({ id: 'tsk_1', status: 'todo' });
    const res = (await client.callTool({
      name: 'update_task_status',
      arguments: { taskId: 'tsk_1', status: 'todo' },
    })) as { isError?: boolean };
    expect(res.isError).toBeFalsy();
    expect(deps.tasks.updateTask).toHaveBeenCalled();
  });

  describe('paging', () => {
    const parse = (res: unknown) =>
      JSON.parse((res as { content: { text: string }[] }).content[0].text);

    it('applies a default page size, and asks for one row more to detect the next page', async () => {
      const { client } = await connectClient('org_a');
      await client.callTool({ name: 'list_controls', arguments: {} });
      expect(db.control.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 101, skip: 0 }),
      );
    });

    it('honours limit and offset', async () => {
      const { client } = await connectClient('org_a');
      await client.callTool({
        name: 'list_tasks',
        arguments: { limit: 25, offset: 50 },
      });
      expect(db.task.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 26, skip: 50 }),
      );
    });

    it('never returns the probe row, and points at the next page', async () => {
      db.control.findMany.mockResolvedValue(
        Array.from({ length: 4 }, (_, i) => ({
          id: `ctl_${i}`,
          name: `control ${i}`,
          description: null,
          lastReviewDate: null,
          nextReviewDate: null,
        })),
      );
      const { client } = await connectClient('org_a');
      const body = parse(
        await client.callTool({
          name: 'list_controls',
          arguments: { limit: 3 },
        }),
      );
      expect(body.controls).toHaveLength(3);
      expect(body.count).toBe(3);
      expect(body.hasMore).toBe(true);
      expect(body.nextOffset).toBe(3);
    });

    it('reports the last page as the last page', async () => {
      db.risk.findMany.mockResolvedValue([{ id: 'rsk_1', title: 'r' }]);
      const { client } = await connectClient('org_a');
      const body = parse(
        await client.callTool({ name: 'list_risks', arguments: { limit: 3 } }),
      );
      expect(body.hasMore).toBe(false);
      expect(body.nextOffset).toBeNull();
    });

    it('refuses a page larger than the ceiling, without touching the database', async () => {
      const { client } = await connectClient('org_a');
      const res = await client
        .callTool({ name: 'list_vendors', arguments: { limit: 501 } })
        .catch(() => ({ isError: true }));
      expect((res as { isError?: boolean }).isError).toBe(true);
      expect(db.vendor.findMany).not.toHaveBeenCalled();
    });

    it('reads only the control links that belong to the requirement page', async () => {
      db.frameworkInstance.findUnique.mockResolvedValue({
        organizationId: 'org_a',
        frameworkId: 'frk_1',
      });
      db.frameworkEditorRequirement.findMany.mockResolvedValue([
        {
          id: 'req_1',
          name: 'requirement one',
          identifier: 'A.1',
          module: null,
          description: '',
        },
      ]);
      const { client } = await connectClient('org_a');
      await client.callTool({
        name: 'get_framework_requirements',
        arguments: { frameworkId: 'frm_1', limit: 1 },
      });
      expect(db.requirementMap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ requirementId: { in: ['req_1'] } }),
        }),
      );
    });
  });

  describe('server instructions', () => {
    it('tells the client how to use the tools, not just their names', async () => {
      const { client } = await connectClient('org_a');
      const instructions = client.getInstructions() ?? '';
      expect(instructions).toMatch(/get_compliance_status/);
      expect(instructions).toMatch(/requiresEvidence/);
      expect(instructions).toMatch(/hasMore/);
      // The one claim the product must never let a model make on its behalf.
      expect(instructions).toMatch(/does not audit or certify/i);
    });
  });

  describe('richTextToMarkdown', () => {
    it('turns editor nodes into markdown', () => {
      const md = richTextToMarkdown([
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: 'Access control' }],
        },
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Access is reviewed quarterly.' }],
        },
        {
          type: 'bulletList',
          content: [
            {
              type: 'listItem',
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: 'Joiners' }],
                },
              ],
            },
            {
              type: 'listItem',
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: 'Leavers' }],
                },
              ],
            },
          ],
        },
      ]);
      expect(md).toBe(
        '## Access control\n\nAccess is reviewed quarterly.\n\n- Joiners\n- Leavers',
      );
    });

    it('keeps the words of a node type it does not know', () => {
      const md = richTextToMarkdown([
        {
          type: 'someFutureNode',
          content: [{ type: 'text', text: 'still readable' }],
        },
      ]);
      expect(md).toBe('still readable');
    });

    it('survives content that is not an array', () => {
      expect(richTextToMarkdown(null)).toBe('');
      expect(richTextToMarkdown({})).toBe('');
    });
  });

  describe('detail tools', () => {
    const parse = (res: unknown) =>
      JSON.parse((res as { content: { text: string }[] }).content[0].text);

    it('get_policy returns the body as markdown', async () => {
      db.policy.findUnique.mockResolvedValue({
        id: 'pol_1',
        organizationId: 'org_a',
        name: 'Access Control Policy',
        description: null,
        status: 'published',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Review quarterly.' }],
          },
        ],
        currentVersion: 3,
        department: null,
        frequency: null,
        reviewDate: null,
        lastPublishedAt: null,
        isRequiredToSign: true,
        deletedAt: null,
      });
      const { client } = await connectClient('org_a');
      const body = parse(
        await client.callTool({
          name: 'get_policy',
          arguments: { policyId: 'pol_1' },
        }),
      );
      expect(body.contentMarkdown).toBe('Review quarterly.');
      expect(body.contentTruncated).toBe(false);
      expect(body.version).toBe(3);
    });

    it('never returns another org’s policy, and does not say it exists', async () => {
      db.policy.findUnique.mockResolvedValue({
        id: 'pol_1',
        organizationId: 'org_b',
        deletedAt: null,
        content: [],
      });
      const { client } = await connectClient('org_a');
      const res = (await client.callTool({
        name: 'get_policy',
        arguments: { policyId: 'pol_1' },
      })) as { isError?: boolean; content: { text: string }[] };
      expect(res.isError).toBe(true);
      expect(res.content[0].text).toBe('Policy not found');
    });

    it('get_control counts what is open before listing it', async () => {
      db.control.findUnique.mockResolvedValue({
        id: 'ctl_1',
        organizationId: 'org_a',
        name: 'Access reviews',
        description: 'd',
        lastReviewDate: null,
        nextReviewDate: null,
        deletedAt: null,
        policies: [
          { id: 'pol_1', name: 'p', status: 'draft', lastPublishedAt: null },
          {
            id: 'pol_2',
            name: 'q',
            status: 'published',
            lastPublishedAt: null,
          },
        ],
        tasks: [
          {
            id: 'tsk_1',
            title: 't',
            status: 'todo',
            requiresEvidence: true,
            reviewDate: null,
          },
          {
            id: 'tsk_2',
            title: 'u',
            status: 'done',
            requiresEvidence: false,
            reviewDate: null,
          },
        ],
        evidenceLinks: [
          {
            id: 'evl_1',
            evidenceSubmissionId: 'es_1',
            requirementMapId: null,
            note: null,
            createdAt: new Date(),
          },
        ],
        requirementsMapped: [
          {
            id: 'rqm_1',
            requirementId: 'req_1',
            frameworkInstanceId: 'frm_1',
            archivedAt: null,
          },
          {
            id: 'rqm_2',
            requirementId: 'req_2',
            frameworkInstanceId: 'frm_1',
            archivedAt: new Date(),
          },
        ],
      });
      db.frameworkEditorRequirement.findMany.mockResolvedValue([
        { id: 'req_1', identifier: 'A.9.2', name: 'User access provisioning' },
      ]);
      const { client } = await connectClient('org_a');
      const body = parse(
        await client.callTool({
          name: 'get_control',
          arguments: { controlId: 'ctl_1' },
        }),
      );
      expect(body.openTaskCount).toBe(1);
      expect(body.unpublishedPolicyCount).toBe(1);
      expect(body.evidenceCount).toBe(1);
      // The archived mapping is not a requirement this control still answers.
      expect(body.requirements).toHaveLength(1);
      expect(body.requirements[0].identifier).toBe('A.9.2');
    });

    it('list_evidence is org-scoped and paged, and withholds the payload', async () => {
      db.evidenceSubmission.findMany.mockResolvedValue([
        {
          id: 'es_1',
          formType: 'file_upload',
          status: 'approved',
          category: 'testing',
          validUntil: null,
          submittedAt: new Date('2026-01-01'),
          reviewedAt: null,
          _count: { evidenceLinks: 2 },
        },
      ]);
      const { client } = await connectClient('org_a');
      const body = parse(
        await client.callTool({ name: 'list_evidence', arguments: {} }),
      );
      expect(db.evidenceSubmission.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ organizationId: 'org_a' }),
          take: 101,
          skip: 0,
        }),
      );
      expect(body.evidence[0].linkedControlCount).toBe(2);
      expect(body.evidence[0].data).toBeUndefined();
    });

    it('get_task reports whether evidence blocks closing it', async () => {
      db.task.findUnique.mockResolvedValue({
        id: 'tsk_1',
        organizationId: 'org_a',
        title: 'Run access review',
        description: 'Do the thing.',
        status: 'todo',
        requiresEvidence: true,
        frequency: null,
        department: null,
        assigneeId: null,
        reviewDate: null,
        lastCompletedAt: null,
        deletedAt: null,
        controls: [{ id: 'ctl_1', name: 'Access reviews' }],
      });
      const { client } = await connectClient('org_a');
      const body = parse(
        await client.callTool({
          name: 'get_task',
          arguments: { taskId: 'tsk_1' },
        }),
      );
      expect(body.requiresEvidence).toBe(true);
      expect(body.controls).toEqual([{ id: 'ctl_1', name: 'Access reviews' }]);
    });
  });
});
