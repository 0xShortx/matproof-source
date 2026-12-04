import { ComparisonOperator, DSLStepSchema, PaginationConfigSchema } from '../dsl/types';

/**
 * The DSL reference handed to a model when it authors a check.
 *
 * The lists are read out of the Zod schemas rather than typed here. A prompt that
 * repeats the step names by hand goes stale the moment someone adds a step, and a
 * stale prompt produces definitions that fail validation for reasons the model
 * cannot see. Deriving them means the guide cannot drift from the interpreter.
 */

type UnknownSchema = {
  options?: unknown[];
  shape?: Record<string, { value?: unknown; _def?: { values?: unknown[] } }>;
  _def?: { getter?: () => UnknownSchema };
};

/**
 * DSLStepSchema is wrapped in z.lazy so the step union can contain itself
 * (forEach nests steps). A lazy schema exposes nothing until its getter runs.
 */
function unwrap(schema: unknown): UnknownSchema {
  const s = schema as UnknownSchema;
  return typeof s?._def?.getter === 'function' ? s._def.getter() : s;
}

/** Read the literal value of a discriminator field, across zod versions. */
function discriminatorOf(option: unknown, field: string): string | undefined {
  const literal = (option as UnknownSchema).shape?.[field];
  if (typeof literal?.value === 'string') return literal.value;
  const values = literal?._def?.values;
  return Array.isArray(values) && typeof values[0] === 'string' ? values[0] : undefined;
}

function discriminators(schema: unknown, field: string): string[] {
  const options = unwrap(schema).options ?? [];
  return options
    .map((option) => discriminatorOf(option, field))
    .filter((value): value is string => typeof value === 'string')
    .sort();
}

/** Every step type the interpreter can execute. */
export function stepTypes(): string[] {
  return discriminators(DSLStepSchema, 'type');
}

/** Every comparison operator a condition can use. */
export function conditionOperators(): string[] {
  return [...ComparisonOperator.options].sort();
}

/** Every pagination strategy fetchPages accepts. */
export function paginationStrategies(): string[] {
  return discriminators(PaginationConfigSchema, 'strategy');
}

/**
 * Steps a definition we author should not use.
 *
 * `code` runs unsandboxed JavaScript from a database row with access to decrypted
 * credentials. A model must never reach for it, and a human should treat needing
 * it as a gap in the DSL worth closing.
 */
export const DISCOURAGED_STEPS = ['code'] as const;

export function buildDslGuide(): string {
  const steps = stepTypes().filter(
    (step) => !DISCOURAGED_STEPS.includes(step as (typeof DISCOURAGED_STEPS)[number]),
  );

  return `# Declarative check DSL

A check is JSON: { "steps": [ ... ] }. The interpreter runs the steps in order.

## Step types
${steps.map((step) => `- ${step}`).join('\n')}

Do not use the "${DISCOURAGED_STEPS.join('", "')}" step. It runs unsandboxed
JavaScript with access to decrypted customer credentials.

## fetch
{ "type": "fetch", "path": "/users", "as": "users", "dataPath": "data",
  "params": { "limit": "100" }, "onError": "fail" | "skip" | "empty" }

- "path" is relative to the integration's baseUrl. An absolute URL overrides it.
- "dataPath" pulls the array out of an envelope, e.g. "result" or "values".
- "onError": "skip" leaves the value unset, so a condition on it cannot pass. Use
  it when a missing answer must not be reported as compliant.

## fetchPages
{ "type": "fetchPages", "path": "/zones", "as": "zones",
  "pagination": { "strategy": "page", "perPage": 50, "dataPath": "result" } }

Strategies: ${paginationStrategies().join(', ')}.
Always set "dataPath" when the API wraps each page in an envelope.

## forEach
{ "type": "forEach", "collection": "zones", "itemAs": "zone",
  "resourceType": "zone", "resourceIdPath": "zone.id",
  "filter": { ... }, "steps": [ ... ],
  "conditions": [ ... ],
  "onPass": { "title": "...", "resourceType": "zone", "resourceId": "{{zone.id}}" },
  "onFail": { "title": "...", "resourceType": "zone", "resourceId": "{{zone.id}}",
              "severity": "high", "remediation": "..." } }

- Nested "steps" run before the conditions, with the item in scope. Use them to
  fetch a detail per item.
- Whenever a nested step fetches a detail, add "skipWhen" testing that the value
  exists, e.g. { "field": "setting", "operator": "notExists" }. A 403 or a
  timeout leaves it unset, and without skipWhen the item falls through to
  "onFail" and reports the customer as non-compliant for data you never read.
- "filter" skips items entirely. Two forEach blocks with opposite filters give
  two different severities over the same collection.
- All conditions must hold for the item to pass.

## branch and emit
{ "type": "branch", "condition": { ... }, "then": [ ... ], "else": [ ... ] }
{ "type": "emit", "result": "pass" | "fail", "template": { ... } }

Use these when the API returns one object rather than a list.

## aggregate
{ "type": "aggregate", "collection": "users", "operation": "countWhere",
  "filter": { ... }, "condition": { "operator": "eq", "value": 0 },
  "onPass": { ... }, "onFail": { ... } }

## Conditions
{ "field": "zone.settings.value", "operator": "eq", "value": "on" }
{ "op": "and" | "or", "conditions": [ ... ] }
{ "op": "not", "condition": { ... } }

Operators: ${conditionOperators().join(', ')}.

## Templating
Any string in a result template may interpolate scope with {{path}}, for example
"{{zone.name}} serves plain HTTP". Available at the top level: variables,
credentials, accessToken, connectionId, organizationId, metadata, plus anything a
step bound with "as".

## Rules for a good check
1. Every failure needs a "remediation" that names where to click or what to run.
0. Never judge a resource on data you failed to fetch. Guard every per-item
   detail fetch with "skipWhen".
2. Never report a resource as passing when the data needed to judge it is missing.
3. Prefer one check per claim. A check that proves two things reports neither well.
4. Severity reflects consequence, not effort: credential and access failures are
   high or critical.`;
}
