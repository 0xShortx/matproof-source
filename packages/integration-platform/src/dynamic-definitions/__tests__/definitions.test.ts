import { describe, expect, it } from 'bun:test';
import { validateIntegrationDefinition } from '../../dsl';
import { AUTHORED_DEFINITIONS } from '../index';
import { TASK_TEMPLATES } from '../../task-mappings';

const TASK_TEMPLATE_IDS = new Set(Object.values(TASK_TEMPLATES));

describe('authored definitions', () => {
  for (const definition of AUTHORED_DEFINITIONS) {
    describe(definition.slug, () => {
      it('passes the same schema the API validates against', () => {
        const result = validateIntegrationDefinition(definition);

        // Print the reason rather than just "expected true to be false".
        if (!result.success) throw new Error(result.errors?.join('\n'));
        expect(result.success).toBe(true);
      });

      it('ships inactive until a real tenant confirms it', () => {
        expect(definition.isActive).toBe(false);
      });

      it('has at least one check, and every check has a definition', () => {
        expect(definition.checks.length).toBeGreaterThan(0);
        for (const check of definition.checks) {
          expect(check.definition).toBeDefined();
          expect(check.description.length).toBeGreaterThan(20);
        }
      });

      it('only maps checks to task templates that exist', () => {
        for (const check of definition.checks) {
          const mapping = (check as { taskMapping?: string }).taskMapping;
          if (!mapping) continue;
          expect(TASK_TEMPLATE_IDS.has(mapping as never)).toBe(true);
        }
      });

      it('gives every failure a remediation', () => {
        // A finding without a remediation tells a customer they are broken and
        // nothing else. Walk the steps and require one on each failure path.
        const failures = collectFailureTemplates(check_definitions(definition));
        expect(failures.length).toBeGreaterThan(0);
        for (const failure of failures) {
          expect(typeof failure.remediation).toBe('string');
          expect((failure.remediation as string).length).toBeGreaterThan(10);
        }
      });
    });
  }

  it('uses a unique slug per definition', () => {
    const slugs = AUTHORED_DEFINITIONS.map((d) => d.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});

function check_definitions(definition: (typeof AUTHORED_DEFINITIONS)[number]) {
  return definition.checks.map((c) => c.definition as { steps: unknown[] });
}

/** Walk nested steps and collect every template that records a failure. */
function collectFailureTemplates(
  definitions: Array<{ steps: unknown[] }>,
): Array<Record<string, unknown>> {
  const found: Array<Record<string, unknown>> = [];

  const walk = (steps: unknown[]) => {
    for (const raw of steps) {
      const step = raw as Record<string, unknown>;

      if (step.onFail) found.push(step.onFail as Record<string, unknown>);
      if (step.type === 'emit' && step.result === 'fail') {
        found.push(step.template as Record<string, unknown>);
      }

      for (const key of ['steps', 'then', 'else']) {
        const nested = step[key];
        if (Array.isArray(nested)) walk(nested);
      }
    }
  };

  for (const definition of definitions) walk(definition.steps);
  return found;
}
