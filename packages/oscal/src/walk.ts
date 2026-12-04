/**
 * Tree traversal and prose resolution for OSCAL catalogs.
 *
 * Everything here is pure and side-effect free so it can be exercised against a
 * vendored catalog in tests without a database.
 */
import type {
  OscalControl,
  OscalControlContainer,
  OscalGroup,
  OscalParam,
  OscalPart,
  OscalProp,
} from './types.js';

/** A control together with where it sits in the catalog tree. */
export interface FlatControl {
  control: OscalControl;
  /** Groups from outermost to innermost. Empty when the control hangs off the catalog root. */
  groupPath: OscalGroup[];
  /** Enclosing control, when this is a sub-requirement. */
  parent?: OscalControl;
  /** 0 for a top-level control in its group, 1 for a child control, and so on. */
  depth: number;
  /** Position in document order across the whole catalog. Feeds FrameworkEditorRequirement.sortOrder. */
  order: number;
}

/**
 * Every control in document order, parents before their children.
 *
 * Grundschutz++ nests 126 controls one level deep — those children are
 * sub-requirements in their own right, not NIST-style enhancements, so they are
 * returned as first-class entries rather than folded into the parent.
 */
export function flattenControls(root: OscalControlContainer): FlatControl[] {
  const out: FlatControl[] = [];

  const visitControl = (
    control: OscalControl,
    groupPath: OscalGroup[],
    parent: OscalControl | undefined,
    depth: number,
  ): void => {
    out.push({ control, groupPath, parent, depth, order: out.length });
    for (const child of control.controls ?? []) {
      visitControl(child, groupPath, control, depth + 1);
    }
  };

  const visitContainer = (node: OscalControlContainer, groupPath: OscalGroup[]): void => {
    for (const control of node.controls ?? []) {
      visitControl(control, groupPath, undefined, 0);
    }
    for (const group of node.groups ?? []) {
      visitContainer(group, [...groupPath, group]);
    }
  };

  visitContainer(root, []);
  return out;
}

/** A group together with its ancestors. */
export interface FlatGroup {
  group: OscalGroup;
  /** Ancestors from outermost to innermost, excluding `group` itself. */
  ancestors: OscalGroup[];
  depth: number;
}

/** Every group in document order, parents before their children. */
export function flattenGroups(root: OscalControlContainer): FlatGroup[] {
  const out: FlatGroup[] = [];

  const visit = (node: OscalControlContainer, ancestors: OscalGroup[]): void => {
    for (const group of node.groups ?? []) {
      out.push({ group, ancestors, depth: ancestors.length });
      visit(group, [...ancestors, group]);
    }
  };

  visit(root, []);
  return out;
}

/**
 * Groups that directly hold at least one control — the Praktiken in
 * Grundschutz++, and the granularity we create control templates at.
 *
 * "Leaf" means *holds controls*, not *has no subgroups*: a group could do both,
 * and dropping it because it also nests would silently lose its controls.
 */
export function leafGroups(root: OscalControlContainer): FlatGroup[] {
  return flattenGroups(root).filter(({ group }) => (group.controls ?? []).length > 0);
}

/** First part with the given name, searched depth-first through nested parts. */
export function findPart(
  container: Pick<OscalControl, 'parts'> | OscalPart,
  name: string,
): OscalPart | undefined {
  for (const part of container.parts ?? []) {
    if (part.name === name) return part;
    const nested = findPart(part, name);
    if (nested) return nested;
  }
  return undefined;
}

/** Values of every prop with the given name, in order. */
export function propValues(props: OscalProp[] | undefined, name: string): string[] {
  return (props ?? []).filter((prop) => prop.name === name).map((prop) => prop.value);
}

/** First value of the named prop, or undefined. */
export function propValue(props: OscalProp[] | undefined, name: string): string | undefined {
  return propValues(props, name)[0];
}

export class OscalInsertError extends Error {
  override readonly name = 'OscalInsertError';
}

/**
 * OSCAL prose insert: `{{ insert: param, gc.1.1-prm1 }}`.
 * Whitespace around the delimiters varies between publishers, so it's loose.
 */
const INSERT_PATTERN = /\{\{\s*insert:\s*([A-Za-z-]+)\s*,\s*([^}\s]+)\s*\}\}/g;

/** Resolve one param to the text that replaces its insert. */
function paramText(param: OscalParam): string | undefined {
  if (param.values && param.values.length > 0) return param.values.join(', ');
  // BSI sets label and values to the same string; other publishers use label
  // alone for a fixed value. A choice list is NOT a resolution — a param the
  // adopting org still has to decide can't be rendered as settled prose.
  if (param.label) return param.label;
  return undefined;
}

/**
 * Substitute `{{ insert: param, … }}` in prose against the params in scope.
 *
 * Throws rather than passing an unresolved insert through. All 999 Grundschutz++
 * statements use this templating, and a requirement description reaching a
 * customer with a literal `{{ insert: … }}` in it is worse than a failed import.
 *
 * `scopes` are searched in order, so pass narrowest first (control params, then
 * group, then catalog) and the innermost definition wins as OSCAL requires.
 */
export function resolveParamInserts(
  prose: string,
  scopes: Array<OscalParam[] | undefined>,
  context = '<prose>',
): string {
  if (!prose.includes('{{')) return prose;

  const byId = new Map<string, OscalParam>();
  for (const scope of scopes) {
    for (const param of scope ?? []) {
      // First scope wins: narrowest is passed first.
      if (!byId.has(param.id)) byId.set(param.id, param);
    }
  }

  const unresolved: string[] = [];
  const resolved = prose.replace(INSERT_PATTERN, (match, type: string, id: string) => {
    if (type !== 'param') {
      unresolved.push(`unsupported insert type "${type}" in ${match}`);
      return match;
    }
    const param = byId.get(id);
    if (!param) {
      unresolved.push(`no param "${id}" in scope`);
      return match;
    }
    const text = paramText(param);
    if (text === undefined) {
      unresolved.push(`param "${id}" has no values and no label`);
      return match;
    }
    return text;
  });

  if (unresolved.length > 0) {
    throw new OscalInsertError(`${context}: ${unresolved.join('; ')}`);
  }

  // A publisher could use a delimiter shape the pattern doesn't match; catching
  // that here is the whole point of failing loudly.
  if (/\{\{\s*insert/i.test(resolved)) {
    throw new OscalInsertError(`${context}: unrecognised insert syntax remains after resolution`);
  }

  return resolved;
}

/**
 * Param labels BSI uses to express a review interval or a deadline.
 *
 * Matched against the label rather than the statement prose: BSI models the
 * interval as an addressable param with a stable id, so this reads a field
 * instead of guessing at German sentences. Deliberately broader than the labels
 * currently in the catalog, so a refresh that introduces `jährlich` as a label
 * is caught rather than silently dropped.
 */
const CADENCE_LABEL_PATTERN = /regelm(ä|ae)ßig|regelm(ä|ae)ssig|frist|intervall|j(ä|ae)hrlich|anlassbezogen|zeitnah|unverz(ü|ue)glich/i;

/**
 * Params on this control that carry a cadence duty BSI left for the adopting
 * organisation to quantify.
 *
 * The empty-`values` condition is the whole point. Across the Grundschutz++
 * catalog only 2 of 221 params carry values, and neither is a cadence param:
 * BSI created the interval slots and deliberately left every one of them blank,
 * because the Prüfintervall is the institution's decision, not the BSI's. A
 * param that already has a value is a settled fact, not an open question.
 */
export function cadenceParams(entry: FlatControl): OscalParam[] {
  return (entry.control.params ?? []).filter(
    (param) =>
      !(param.values && param.values.length > 0) &&
      param.label !== undefined &&
      CADENCE_LABEL_PATTERN.test(param.label),
  );
}

/**
 * Statement prose for a control, params resolved.
 * Returns undefined when the control has no statement part at all.
 */
export function controlStatement(
  entry: FlatControl,
  catalogParams?: OscalParam[],
): string | undefined {
  const statement = findPart(entry.control, 'statement');
  if (!statement?.prose) return undefined;

  const scopes: Array<OscalParam[] | undefined> = [
    entry.control.params,
    entry.parent?.params,
    // Innermost group first.
    ...[...entry.groupPath].reverse().map((group) => group.params),
    catalogParams,
  ];

  return resolveParamInserts(statement.prose, scopes, entry.control.id);
}
