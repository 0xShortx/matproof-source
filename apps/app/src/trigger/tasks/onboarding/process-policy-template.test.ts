import { describe, expect, it } from 'vitest';
import {
  buildFlags,
  buildVariables,
  hasUnresolvedMarkers,
  processTemplate,
} from './process-policy-template';

const CONTEXT = [
  'What Industry is your company in?',
  'Fintech',
  'How many employees do you have',
  '42',
  'Where do you host your application and data',
  'AWS eu-central-1',
  'Where is your data located',
  'Germany',
].join('\n');

/** One paragraph holding one text node. The shape our templates actually use. */
const para = (text: string) => ({
  type: 'paragraph',
  content: [{ type: 'text', text }],
});

const run = (content: unknown[], frameworks: Array<{ name: string }> = []) =>
  processTemplate({
    content: content as Record<string, unknown>[],
    companyName: 'Acme GmbH',
    contextHub: CONTEXT,
    frameworks,
  });

const flatten = (nodes: unknown[]): string => JSON.stringify(nodes);

describe('buildVariables', () => {
  it('reads each answer from the line after its question', () => {
    const vars = buildVariables({ companyName: 'Acme GmbH', contextHub: CONTEXT });
    expect(vars.COMPANY).toBe('Acme GmbH');
    expect(vars.INDUSTRY).toBe('Fintech');
    expect(vars.EMPLOYEES).toBe('42');
    expect(vars.CRITICAL).toBe('AWS eu-central-1');
    expect(vars.GEO).toBe('Germany');
  });

  it('leaves an unanswered placeholder unset rather than guessing', () => {
    const vars = buildVariables({ companyName: 'Acme GmbH', contextHub: CONTEXT });
    expect(vars.DEVICES).toBeUndefined();
  });
});

describe('buildFlags', () => {
  it('matches our framework names', () => {
    const flags = buildFlags([{ name: 'SOC 2' }, { name: 'ISO 27001' }]);
    expect(flags.soc2).toBe(true);
    expect(flags.iso27001).toBe(true);
    expect(flags.hipaa).toBe(false);
  });

  it('matches NEN 7510, which upstream never does', () => {
    // Upstream has no nen7510 entry, so their {{#if nen7510}} is always false
    // even for a customer who holds the framework. Ours must not be.
    expect(buildFlags([{ name: 'NEN 7510' }]).nen7510).toBe(true);
  });
});

describe('value placeholders', () => {
  it('substitutes the company name', () => {
    const out = run([para('{{COMPANY}} shall maintain access control.')]);
    expect(flatten(out)).toContain('Acme GmbH shall maintain access control.');
    expect(hasUnresolvedMarkers(out)).toBe(false);
  });

  it('falls back to N/A rather than inventing a value', () => {
    const out = run([para('Devices in scope: {{DEVICES}}.')]);
    expect(flatten(out)).toContain('Devices in scope: N/A.');
  });

  it('resolves several placeholders in one node', () => {
    const out = run([para('{{COMPANY}} ({{INDUSTRY}}) hosts on {{CRITICAL}} in {{GEO}}.')]);
    expect(flatten(out)).toContain('Acme GmbH (Fintech) hosts on AWS eu-central-1 in Germany.');
  });
});

describe('inline conditionals', () => {
  it('keeps the branch when the flag is on', () => {
    const out = run([para('Baseline. {{#if soc2}}SOC 2 applies.{{/if}}')], [{ name: 'SOC 2' }]);
    expect(flatten(out)).toContain('SOC 2 applies.');
    expect(hasUnresolvedMarkers(out)).toBe(false);
  });

  it('drops the branch when the flag is off', () => {
    const out = run([para('Baseline. {{#if hipaa}}HIPAA applies.{{/if}}')], [{ name: 'SOC 2' }]);
    expect(flatten(out)).not.toContain('HIPAA applies.');
    expect(flatten(out)).toContain('Baseline.');
    expect(hasUnresolvedMarkers(out)).toBe(false);
  });
});

describe('conditionals spanning sibling nodes', () => {
  // This is the shape a template author produces by putting the marker on its
  // own line, and the shape a single-string regex cannot handle.
  const doc = [
    para('Always present.'),
    para('{{#if hipaa}}'),
    para('PHI must be encrypted at rest.'),
    para('{{/if}}'),
    para('Also always present.'),
  ];

  it('keeps the block for a HIPAA customer', () => {
    const out = run(doc, [{ name: 'HIPAA' }]);
    const json = flatten(out);
    expect(json).toContain('PHI must be encrypted at rest.');
    expect(json).toContain('Always present.');
    expect(hasUnresolvedMarkers(out)).toBe(false);
  });

  it('drops the block for a non-HIPAA customer, markers and all', () => {
    const out = run(doc, [{ name: 'SOC 2' }]);
    const json = flatten(out);
    expect(json).not.toContain('PHI must be encrypted at rest.');
    expect(json).toContain('Always present.');
    expect(json).toContain('Also always present.');
    expect(hasUnresolvedMarkers(out)).toBe(false);
  });

  it('never leaves a marker node behind either way', () => {
    for (const frameworks of [[{ name: 'HIPAA' }], [{ name: 'SOC 2' }], []]) {
      expect(hasUnresolvedMarkers(run(doc, frameworks))).toBe(false);
    }
  });
});

describe('nested conditionals across siblings', () => {
  const doc = [
    para('{{#if soc2}}'),
    para('SOC 2 section.'),
    para('{{#if hipaa}}'),
    para('SOC 2 and HIPAA.'),
    para('{{/if}}'),
    para('End of SOC 2 section.'),
    para('{{/if}}'),
    para('Tail.'),
  ];

  it('keeps only the outer branch when the inner flag is off', () => {
    const json = flatten(run(doc, [{ name: 'SOC 2' }]));
    expect(json).toContain('SOC 2 section.');
    expect(json).toContain('End of SOC 2 section.');
    expect(json).not.toContain('SOC 2 and HIPAA.');
    expect(json).toContain('Tail.');
  });

  it('keeps both when both flags are on', () => {
    const json = flatten(run(doc, [{ name: 'SOC 2' }, { name: 'HIPAA' }]));
    expect(json).toContain('SOC 2 and HIPAA.');
    expect(json).toContain('Tail.');
  });

  it('drops the whole nest when the outer flag is off, and still emits the tail', () => {
    const json = flatten(run(doc, []));
    expect(json).not.toContain('SOC 2 section.');
    expect(json).not.toContain('SOC 2 and HIPAA.');
    expect(json).toContain('Tail.');
  });
});

describe('nested content', () => {
  it('substitutes inside list items, not only top-level paragraphs', () => {
    const out = run([
      {
        type: 'bulletList',
        content: [
          { type: 'listItem', content: [para('Owner: {{COMPANY}}')] },
          { type: 'listItem', content: [para('Region: {{GEO}}')] },
        ],
      },
    ]);
    const json = flatten(out);
    expect(json).toContain('Owner: Acme GmbH');
    expect(json).toContain('Region: Germany');
  });
});

describe('hasUnresolvedMarkers', () => {
  it('is the post-condition the pipeline logs on', () => {
    expect(hasUnresolvedMarkers([para('{{COMPANY}}')])).toBe(true);
    expect(hasUnresolvedMarkers([para('Acme GmbH')])).toBe(false);
    expect(hasUnresolvedMarkers(null)).toBe(false);
  });
});

describe('the real seed corpus', () => {
  // The point of the whole exercise. 168 of 201 seeded templates carry
  // {{...}} tokens; production shipped 40 percent of policies with them
  // still in place. After substitution none may survive, for any customer
  // shape. If this test fails, a marker form exists that the parser cannot
  // resolve and it will reach a customer document again.
  const templates =
    require('../../../../../../packages/db/prisma/seed/primitives/FrameworkEditorPolicyTemplate.json') as Array<{
      id: string;
      name: string;
      content: unknown;
    }>;

  const shapes: Array<{ label: string; frameworks: Array<{ name: string }> }> = [
    { label: 'no frameworks', frameworks: [] },
    { label: 'SOC 2 only', frameworks: [{ name: 'SOC 2' }] },
    { label: 'HIPAA only', frameworks: [{ name: 'HIPAA' }] },
    { label: 'NEN 7510 only', frameworks: [{ name: 'NEN 7510' }] },
    {
      label: 'everything',
      frameworks: [
        { name: 'SOC 2' },
        { name: 'HIPAA' },
        { name: 'GDPR' },
        { name: 'NEN 7510' },
        { name: 'PCI DSS' },
      ],
    },
  ];

  it('has templates to check', () => {
    expect(templates.length).toBeGreaterThan(100);
  });

  for (const shape of shapes) {
    it(`resolves every marker for: ${shape.label}`, () => {
      const survivors: string[] = [];

      for (const template of templates) {
        const doc = template.content as { content?: Record<string, unknown>[] } | null;
        if (!Array.isArray(doc?.content)) continue;

        const out = processTemplate({
          content: doc.content,
          companyName: 'Acme GmbH',
          contextHub: CONTEXT,
          frameworks: shape.frameworks,
        });

        if (hasUnresolvedMarkers(out)) survivors.push(template.name);
      }

      expect(survivors, `templates still carrying markers: ${survivors.join(', ')}`).toEqual([]);
    });
  }
});
