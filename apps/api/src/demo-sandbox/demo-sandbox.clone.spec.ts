import {
  buildSandboxPlan,
  sandboxFakeEmail,
  stripFileReferences,
  type TemplateSnapshot,
} from './demo-sandbox.clone';

const T0 = new Date('2026-10-01T00:00:00.000Z');
const NOW = new Date('2026-10-28T00:00:00.000Z');
const OFFSET = NOW.getTime() - T0.getTime();
const EXPIRES = new Date('2026-11-04T00:00:00.000Z');

function d(iso: string) {
  return new Date(iso);
}

function fixture(): TemplateSnapshot {
  return {
    org: {
      id: 'org_template',
      name: 'Brightline Analytics GmbH',
      website: 'https://brightline-analytics.example',
      createdAt: T0,
      locale: 'en',
      policyLanguage: 'en',
      employeeCount: 120,
      identityProvider: 'google-workspace',
      evidenceApprovalEnabled: false,
      advancedModeEnabled: false,
    },
    onboarding: { organizationId: 'org_template' },
    context: [{ question: 'What do you do?', answer: 'Forecasting', tags: ['company'] }],
    members: [
      { id: 'mem_ciso', role: 'admin', department: 'it', jobTitle: 'CISO', user: { name: 'Anna', email: 'anna.schmidt.template@demo.matproof.invalid' } },
      { id: 'mem_cto', role: 'owner,admin', department: 'itsm', jobTitle: 'CTO', user: { name: 'Jonas', email: 'jonas.weber.template@demo.matproof.invalid' } },
    ],
    frameworkInstances: [
      { id: 'frm_iso', frameworkId: 'frk_iso' },
      { id: 'frm_nis2', frameworkId: 'frk_nis2' },
    ],
    controls: [
      { id: 'ctl_1', name: 'Access control', description: 'd', controlTemplateId: 'frk_ct_1', lastReviewDate: d('2026-09-20T00:00:00Z'), nextReviewDate: null },
      { id: 'ctl_2', name: 'Change mgmt', description: 'd', controlTemplateId: 'frk_ct_2', lastReviewDate: null, nextReviewDate: null },
    ],
    policies: [
      {
        id: 'pol_1', name: 'ISMS policy', description: null, status: 'published', content: [{ type: 'p' }], draftContent: [],
        frequency: 'yearly', department: 'it', isRequiredToSign: true, reviewDate: null, visibility: 'ALL', visibleToDepartments: [],
        lastPublishedAt: d('2026-09-01T00:00:00Z'), currentVersion: 1, assigneeId: 'mem_ciso', approverId: 'mem_gone', policyTemplateId: 'frk_pt_1',
      },
    ],
    policyVersions: [{ policyId: 'pol_1', version: 1, content: [{ type: 'p' }], changelog: 'v1', publishedBy: 'mem_ciso', createdAt: d('2026-09-01T00:00:00Z') }],
    tasks: [
      {
        id: 'tsk_1', title: '2FA', description: 'd', status: 'failed', automationStatus: 'AUTOMATED', requiresEvidence: false,
        frequency: 'quarterly', department: 'it', order: 0, lastCompletedAt: null, reviewDate: null, approvedAt: null,
        previousStatus: null, assigneeId: 'mem_cto', approverId: null, taskTemplateId: 'frk_tt_2fa',
      },
      {
        id: 'tsk_2', title: 'Reviews', description: 'd', status: 'done', automationStatus: 'MANUAL', requiresEvidence: true,
        frequency: 'quarterly', department: 'it', order: 1, lastCompletedAt: d('2026-09-25T00:00:00Z'), reviewDate: null, approvedAt: null,
        previousStatus: null, assigneeId: null, approverId: null, taskTemplateId: null,
      },
    ],
    requirementMaps: [
      { id: 'req_a', controlId: 'ctl_1', requirementId: 'frk_rq_iso_a5', frameworkInstanceId: 'frm_iso' },
      { id: 'req_b', controlId: 'ctl_2', requirementId: 'frk_rq_nis2_21', frameworkInstanceId: 'frm_nis2' },
    ],
    risks: [
      {
        id: 'rsk_1', title: 'Phishing', description: 'd', category: 'people', department: null, status: 'open', likelihood: 'likely',
        impact: 'major', residualLikelihood: 'unlikely', residualImpact: 'moderate', treatmentStrategy: 'mitigate',
        treatmentStrategyDescription: 'MFA', assigneeId: 'mem_ciso',
      },
    ],
    vendors: [
      {
        id: 'vnd_1',
        data: { name: 'AWS', description: 'cloud', category: 'cloud', status: 'assessed', contractStartDate: d('2026-01-01T00:00:00Z') },
        assigneeId: 'mem_cto',
        contacts: [{ name: 'Team', email: 'x@demo.matproof.invalid', phone: '1' }],
      },
    ],
    findings: [
      {
        type: 'iso27001', status: 'open', severity: 'high', content: 'No 2FA', revisionNote: null, dueDate: null,
        taskId: 'tsk_1', evidenceSubmissionId: null, createdById: 'mem_ciso',
      },
    ],
    joins: {
      controlPolicy: [['ctl_1', 'pol_1']],
      controlTask: [['ctl_1', 'tsk_1'], ['ctl_2', 'tsk_2'], ['ctl_x', 'tsk_1']],
      controlVendor: [['ctl_1', 'vnd_1']],
      riskTask: [['rsk_1', 'tsk_1']],
      taskVendor: [['tsk_2', 'vnd_1']],
    },
    connections: [
      {
        id: 'icn_gw', providerId: 'prv_gw', status: 'active', authStrategy: 'oauth2',
        metadata: { accountName: 'brightline', demo: false, readOnly: false }, lastSyncAt: d('2026-10-01T00:00:00Z'),
      },
    ],
    checkRuns: [
      {
        id: 'icr_1', connectionId: 'icn_gw', taskId: 'tsk_1', checkId: 'two-factor-auth', checkName: '2SV', status: 'failed',
        failureClass: 'finding', startedAt: T0, completedAt: T0, durationMs: 100, totalChecked: 2, passedCount: 1, failedCount: 1,
        results: [
          { passed: true, resourceType: 'user', resourceId: 'a', title: 'ok', description: null, severity: null, remediation: null, evidence: { sample: true, url: 'https://s3/x' }, collectedAt: T0 },
          { passed: false, resourceType: 'user', resourceId: 'b', title: 'no', description: null, severity: 'high', remediation: 'fix', evidence: null, collectedAt: T0 },
        ],
      },
    ],
    evidenceSubmissions: [
      {
        id: 'es_1', formType: 'board_meeting', status: 'approved', category: 'operational',
        data: { title: 'Q3 review', fileKey: 'org_template/secret.pdf', nested: { s3Key: 'x', keep: 1 } },
        validUntil: null, submittedAt: d('2026-09-30T00:00:00Z'), reviewedAt: null, submittedById: 'mem_cto', reviewedById: 'mem_ciso',
      },
    ],
    evidenceLinks: [{ evidenceSubmissionId: 'es_1', controlId: 'ctl_1', requirementMapId: 'req_a', note: 'n', linkedById: 'mem_ciso' }],
  };
}

function plan(snapshot = fixture()) {
  let n = 0;
  return buildSandboxPlan(snapshot, {
    ownerUserId: 'usr_visitor',
    leadEmail: 'jane@acme.com',
    now: NOW,
    expiresAt: EXPIRES,
    newId: (prefix) => `${prefix}_new${String(++n).padStart(4, '0')}`,
  });
}

/** Every string value anywhere in the plan. */
function allStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => allStrings(v, out));
  else if (value && typeof value === 'object' && !(value instanceof Date)) Object.values(value).forEach((v) => allStrings(v, out));
  return out;
}

describe('buildSandboxPlan', () => {
  it('creates a demo org that is never a trial and expires', () => {
    const p = plan();
    expect(p.organization).toMatchObject({
      id: p.organizationId,
      isDemo: true,
      demoExpiresAt: EXPIRES,
      trialEndsAt: null,
      plan: 'enterprise',
      hasAccess: true,
      onboardingCompleted: true,
    });
    expect(p.organization.slug).not.toBe('demo-template');
    expect(JSON.parse(p.organization.metadata as string)).toMatchObject({ demoLeadEmail: 'jane@acme.com' });
  });

  it('never leaks a template org-scoped id into the plan', () => {
    const p = plan();
    const templateIds = [
      'org_template', 'mem_ciso', 'mem_cto', 'frm_iso', 'frm_nis2', 'ctl_1', 'ctl_2', 'pol_1', 'tsk_1', 'tsk_2',
      'req_a', 'req_b', 'rsk_1', 'vnd_1', 'icn_gw', 'icr_1', 'es_1',
    ];
    const strings = allStrings({ ...p, organization: { ...p.organization, metadata: null } });
    for (const id of templateIds) expect(strings).not.toContain(id);
  });

  it('keeps shared catalog ids (framework, templates, requirements, provider)', () => {
    const p = plan();
    expect(p.frameworkInstances.map((f) => f.frameworkId)).toEqual(['frk_iso', 'frk_nis2']);
    expect(p.controls.map((c) => c.controlTemplateId)).toEqual(['frk_ct_1', 'frk_ct_2']);
    expect(p.requirementMaps.map((r) => r.requirementId)).toEqual(['frk_rq_iso_a5', 'frk_rq_nis2_21']);
    expect(p.connections[0]!.providerId).toBe('prv_gw');
  });

  it('scopes every org-owned row to the new org', () => {
    const p = plan();
    const scoped = [
      ...p.members, ...p.context, ...p.frameworkInstances, ...p.controls, ...p.policies, ...p.tasks, ...p.risks,
      ...p.vendors, ...p.findings, ...p.connections, ...p.evidenceSubmissions, ...p.evidenceLinks,
    ];
    for (const row of scoped) expect((row as { organizationId: string }).organizationId).toBe(p.organizationId);
    expect(p.onboarding.organizationId).toBe(p.organizationId);
  });

  it('makes the visitor the only owner and strips owner from fake members', () => {
    const p = plan();
    const owners = p.members.filter((m) => m.role.split(',').includes('owner'));
    expect(owners).toHaveLength(1);
    expect(owners[0]).toMatchObject({ id: p.ownerMemberId, userId: 'usr_visitor' });
    expect(p.members.find((m) => m.jobTitle === 'CTO')!.role).toBe('admin');
  });

  it('creates per-sandbox fake users on the demo domain', () => {
    const p = plan();
    expect(p.users).toHaveLength(2);
    for (const u of p.users) {
      expect(u.email.endsWith('@demo.matproof.invalid')).toBe(true);
      expect(u.email).not.toContain('.template@');
    }
    const userIds = new Set(p.users.map((u) => u.id));
    expect(p.members.filter((m) => userIds.has(m.userId))).toHaveLength(2);
  });

  it('remaps foreign keys consistently', () => {
    const p = plan();
    const ctl1 = p.controls[0]!.id;
    const ctl2 = p.controls[1]!.id;
    const [tsk1, tsk2] = p.tasks.map((t) => t.id);
    const pol1 = p.policies[0]!.id;
    const vnd1 = p.vendors[0]!.id;
    const rsk1 = p.risks[0]!.id;
    const ciso = p.members.find((m) => m.jobTitle === 'CISO')!.id;
    const cto = p.members.find((m) => m.jobTitle === 'CTO')!.id;
    const [fiIso, fiNis2] = p.frameworkInstances.map((f) => f.id);

    expect(p.requirementMaps).toEqual([
      expect.objectContaining({ controlId: ctl1, frameworkInstanceId: fiIso }),
      expect.objectContaining({ controlId: ctl2, frameworkInstanceId: fiNis2 }),
    ]);
    expect(p.policies[0]).toMatchObject({ assigneeId: ciso, approverId: null }); // unknown member dropped
    expect(p.policyVersions[0]).toMatchObject({ policyId: pol1, publishedBy: ciso });
    expect(p.tasks[0]!.assigneeId).toBe(cto);
    expect(p.risks[0]!.assigneeId).toBe(ciso);
    expect(p.vendors[0]!.assigneeId).toBe(cto);
    expect(p.vendorContacts[0]!.vendorId).toBe(vnd1);
    expect(p.findings[0]).toMatchObject({ taskId: tsk1, createdById: ciso });
    expect(p.evidenceSubmissions[0]).toMatchObject({ submittedById: cto, reviewedById: ciso });
    expect(p.evidenceLinks[0]).toMatchObject({
      evidenceSubmissionId: p.evidenceSubmissions[0]!.id,
      controlId: ctl1,
      requirementMapId: p.requirementMaps[0]!.id,
      linkedById: ciso,
    });
    expect(p.checkRuns[0]).toMatchObject({ connectionId: p.connections[0]!.id, taskId: tsk1 });
    expect(p.checkResults.every((r) => r.checkRunId === p.checkRuns[0]!.id)).toBe(true);
    expect(p.joins).toEqual({
      controlPolicy: [[ctl1, pol1]],
      controlTask: [[ctl1, tsk1], [ctl2, tsk2]], // pair with unknown control dropped
      controlVendor: [[ctl1, vnd1]],
      riskTask: [[rsk1, tsk1]],
      taskVendor: [[tsk2, vnd1]],
    });
  });

  it('copies integrations as demo/read-only with no credentials', () => {
    const p = plan();
    expect(p.connections[0]).toMatchObject({
      status: 'active',
      activeCredentialVersionId: null,
      metadata: { accountName: 'brightline', demo: true, readOnly: true },
    });
    expect(p.checkResults.map((r) => r.passed)).toEqual([true, false]);
    expect(p.checkRuns[0]).toMatchObject({ passedCount: 1, failedCount: 1, status: 'failed' });
  });

  it('never references stored files', () => {
    const p = plan();
    expect(p.evidenceSubmissions[0]!.data).toEqual({ title: 'Q3 review', nested: { keep: 1 } });
    expect(p.checkResults[0]!.evidence).toEqual({ sample: true });
    expect(p.policies[0]).toMatchObject({ pdfUrl: null, displayFormat: 'EDITOR', signedBy: [] });
  });

  it('shifts dates by the template age', () => {
    const p = plan();
    expect(p.tasks[1]!.lastCompletedAt).toEqual(new Date(d('2026-09-25T00:00:00Z').getTime() + OFFSET));
    expect(p.checkRuns[0]!.completedAt).toEqual(NOW);
    expect(p.vendors[0]!.contractStartDate).toEqual(new Date(d('2026-01-01T00:00:00Z').getTime() + OFFSET));
    expect(p.controls[1]!.lastReviewDate).toBeNull();
  });

  it('generates unique ids', () => {
    const p = plan();
    const ids = [
      p.organizationId, ...p.users, ...p.members, ...p.context, ...p.frameworkInstances, ...p.controls, ...p.policies,
      ...p.policyVersions, ...p.tasks, ...p.requirementMaps, ...p.risks, ...p.vendors, ...p.vendorContacts, ...p.findings,
      ...p.connections, ...p.checkRuns, ...p.checkResults, ...p.evidenceSubmissions, ...p.evidenceLinks,
    ].map((x) => (typeof x === 'string' ? x : (x as { id: string }).id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('throws on a dangling required reference instead of writing a broken sandbox', () => {
    const s = fixture();
    s.requirementMaps.push({ id: 'req_bad', controlId: 'ctl_missing', requirementId: 'r', frameworkInstanceId: 'frm_iso' });
    expect(() => plan(s)).toThrow(/control ctl_missing/);
  });

  it('uses the default id generator shape', () => {
    const p = buildSandboxPlan(fixture(), { ownerUserId: 'usr_v', leadEmail: 'a@b.co', now: NOW, expiresAt: EXPIRES });
    expect(p.organizationId).toMatch(/^org_[0-9a-f]{24}$/);
  });
});

describe('helpers', () => {
  it('stripFileReferences removes file-ish keys at any depth', () => {
    expect(stripFileReferences({ a: 1, url: 'x', list: [{ fileKey: 'k', b: 2 }] })).toEqual({ a: 1, list: [{ b: 2 }] });
  });

  it('sandboxFakeEmail derives a per-sandbox address', () => {
    expect(sandboxFakeEmail('anna.schmidt.template@demo.matproof.invalid', 'ab12cd34')).toBe(
      'anna.schmidt.ab12cd34@demo.matproof.invalid',
    );
  });
});
