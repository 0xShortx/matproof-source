import { describe, expect, it } from 'vitest';
import {
  cadenceParams,
  controlStatement,
  findPart,
  flattenControls,
  flattenGroups,
  leafGroups,
  OscalInsertError,
  propValue,
  propValues,
  resolveParamInserts,
} from '../walk.js';
import type { OscalControlContainer, OscalGroup } from '../types.js';

describe('flattenControls', () => {
  it('returns controls in document order, parents before children', () => {
    const root: OscalControlContainer = {
      groups: [
        {
          id: 'G',
          title: 'Group',
          controls: [
            { id: 'a', title: 'A', controls: [{ id: 'a.1', title: 'A.1' }] },
            { id: 'b', title: 'B' },
          ],
        },
      ],
    };
    expect(flattenControls(root).map((e) => e.control.id)).toEqual(['a', 'a.1', 'b']);
  });

  it('records depth, parent and group path', () => {
    const child: OscalControlContainer = {
      groups: [
        {
          id: 'outer',
          title: 'Outer',
          groups: [{ id: 'inner', title: 'Inner', controls: [{ id: 'c', title: 'C' }] }],
        },
      ],
    };
    const entries = flattenControls(child);
    expect(entries).toHaveLength(1);
    const entry = entries[0]!;
    expect(entry.depth).toBe(0);
    expect(entry.parent).toBeUndefined();
    expect(entry.groupPath.map((g) => g.id)).toEqual(['outer', 'inner']);
  });

  it('keeps controls that hang directly off the root', () => {
    expect(flattenControls({ controls: [{ id: 'loose', title: 'Loose' }] })).toHaveLength(1);
  });

  it('assigns order matching the returned position', () => {
    const entries = flattenControls({
      controls: [{ id: 'x', title: 'X', controls: [{ id: 'x.1', title: 'X.1' }] }, { id: 'y', title: 'Y' }],
    });
    expect(entries.map((e) => e.order)).toEqual([0, 1, 2]);
  });
});

describe('flattenGroups / leafGroups', () => {
  const root: OscalControlContainer = {
    groups: [
      {
        id: 'thema',
        title: 'Thema',
        groups: [{ id: 'praktik', title: 'Praktik', controls: [{ id: 'c', title: 'C' }] }],
      },
      { id: 'empty', title: 'Empty' },
    ],
  };

  it('returns every group with its ancestors', () => {
    expect(flattenGroups(root).map((g) => [g.group.id, g.depth])).toEqual([
      ['thema', 0],
      ['praktik', 1],
      ['empty', 0],
    ]);
  });

  it('leafGroups keeps only groups that directly hold controls', () => {
    expect(leafGroups(root).map((g) => g.group.id)).toEqual(['praktik']);
  });

  it('leafGroups keeps a group that holds controls AND subgroups', () => {
    // "Leaf" means holds-controls, not has-no-subgroups. Dropping such a group
    // would silently lose its controls' template.
    const both: OscalControlContainer = {
      groups: [
        {
          id: 'mixed',
          title: 'Mixed',
          controls: [{ id: 'c', title: 'C' }],
          groups: [{ id: 'sub', title: 'Sub', controls: [{ id: 'd', title: 'D' }] }],
        },
      ],
    };
    expect(leafGroups(both).map((g) => g.group.id)).toEqual(['mixed', 'sub']);
  });
});

describe('findPart / propValues', () => {
  it('finds a nested part depth-first', () => {
    const control = {
      id: 'c',
      title: 'C',
      parts: [{ name: 'wrapper', parts: [{ name: 'statement', prose: 'inner' }] }],
    };
    expect(findPart(control, 'statement')?.prose).toBe('inner');
  });

  it('returns undefined when the part is absent', () => {
    expect(findPart({ parts: [{ name: 'guidance' }] }, 'statement')).toBeUndefined();
  });

  it('propValues returns every match in order; propValue the first', () => {
    const props = [
      { name: 'tags', value: 'one' },
      { name: 'sec_level', value: 'erhöht' },
      { name: 'tags', value: 'two' },
    ];
    expect(propValues(props, 'tags')).toEqual(['one', 'two']);
    expect(propValue(props, 'sec_level')).toBe('erhöht');
    expect(propValue(props, 'absent')).toBeUndefined();
  });
});

describe('cadenceParams', () => {
  const entry = (params: Array<Record<string, unknown>>) => ({
    control: { id: 'c', title: 'C', params: params as never },
    groupPath: [],
    depth: 0,
    order: 0,
  });

  it('picks up an unquantified interval label', () => {
    expect(cadenceParams(entry([{ id: 'p1', label: 'regelmäßig' }])).map((p) => p.id)).toEqual(['p1']);
  });

  it('ignores a param whose interval the publisher already fixed', () => {
    // The distinction the whole tag rests on: an empty `values` is an open
    // question for the adopting organisation, a populated one is a settled fact.
    expect(cadenceParams(entry([{ id: 'p1', label: 'regelmäßig', values: ['jährlich'] }]))).toEqual([]);
  });

  it('ignores a param whose label carries no interval', () => {
    expect(cadenceParams(entry([{ id: 'p1', label: 'die zuständige Rolle' }]))).toEqual([]);
  });

  it('matches labels the catalog does not use yet, so a refresh cannot slip one past', () => {
    // `jährlich` and `Intervall` appear nowhere in the vendored snapshot. They
    // are matched anyway: the failure mode to avoid is BSI introducing a new
    // interval word and it silently losing its tag.
    const ids = cadenceParams(
      entry([
        { id: 'a', label: 'jährlich' },
        { id: 'b', label: 'in einem festgelegten Intervall' },
        { id: 'c', label: 'unverzüglich' },
        { id: 'd', label: 'eine bestimmte Frist' },
      ]),
    ).map((p) => p.id);
    expect(ids).toEqual(['a', 'b', 'c', 'd']);
  });

  it('is empty for a control with no params at all', () => {
    expect(cadenceParams(entry([]))).toEqual([]);
  });
});

describe('resolveParamInserts', () => {
  const param = (id: string, extra: Record<string, unknown> = {}) => ({ id, ...extra });

  it('substitutes values', () => {
    expect(
      resolveParamInserts('at least {{ insert: param, p1 }} days', [[param('p1', { values: ['30'] })]]),
    ).toBe('at least 30 days');
  });

  it('joins multiple values', () => {
    expect(
      resolveParamInserts('{{ insert: param, p1 }}', [[param('p1', { values: ['a', 'b'] })]]),
    ).toBe('a, b');
  });

  it('falls back to label when there are no values', () => {
    expect(resolveParamInserts('{{ insert: param, p1 }}', [[param('p1', { label: 'quarterly' })]])).toBe(
      'quarterly',
    );
  });

  it('tolerates whitespace variants', () => {
    expect(resolveParamInserts('{{insert: param,p1}}', [[param('p1', { values: ['x'] })]])).toBe('x');
  });

  it('returns prose untouched when there is nothing to insert', () => {
    expect(resolveParamInserts('plain prose', [])).toBe('plain prose');
  });

  it('lets the narrowest scope win', () => {
    expect(
      resolveParamInserts('{{ insert: param, p1 }}', [
        [param('p1', { values: ['near'] })],
        [param('p1', { values: ['far'] })],
      ]),
    ).toBe('near');
  });

  it('throws naming the param when it is not in scope', () => {
    expect(() => resolveParamInserts('{{ insert: param, missing }}', [[]], 'GC.1.1')).toThrow(
      OscalInsertError,
    );
    expect(() => resolveParamInserts('{{ insert: param, missing }}', [[]], 'GC.1.1')).toThrow(
      /GC\.1\.1.*missing/,
    );
  });

  it('throws when a param resolves to nothing — a choice list is not a resolution', () => {
    expect(() =>
      resolveParamInserts('{{ insert: param, p1 }}', [
        [param('p1', { select: { choice: ['a', 'b'] } })],
      ]),
    ).toThrow(OscalInsertError);
  });

  it('throws on an insert type we do not support rather than passing it through', () => {
    expect(() => resolveParamInserts('{{ insert: control, GC.1.1 }}', [[]])).toThrow(OscalInsertError);
  });

  it('throws when an unrecognised insert delimiter survives', () => {
    // A publisher could use a shape INSERT_PATTERN misses. Failing here is the
    // whole point: raw "{{ insert:" reaching a customer is worse than no import.
    expect(() => resolveParamInserts('{{ insert : param , p1 }}', [[param('p1', { values: ['x'] })]])).toThrow(
      OscalInsertError,
    );
  });
});

describe('controlStatement', () => {
  it('resolves against the control, its parent, its groups and the catalog in that order', () => {
    const group: OscalGroup = {
      id: 'g',
      title: 'G',
      params: [{ id: 'p', values: ['group'] }],
    };
    const parent = { id: 'p0', title: 'P', params: [{ id: 'p', values: ['parent'] }] };
    const control = {
      id: 'c',
      title: 'C',
      parts: [{ name: 'statement', prose: '{{ insert: param, p }}' }],
    };

    expect(
      controlStatement({ control, groupPath: [group], parent, depth: 1, order: 0 }, [
        { id: 'p', values: ['catalog'] },
      ]),
    ).toBe('parent');

    expect(
      controlStatement({ control, groupPath: [group], parent: undefined, depth: 0, order: 0 }, [
        { id: 'p', values: ['catalog'] },
      ]),
    ).toBe('group');
  });

  it('returns undefined when there is no statement part', () => {
    expect(
      controlStatement({
        control: { id: 'c', title: 'C', parts: [{ name: 'guidance', prose: 'x' }] },
        groupPath: [],
        depth: 0,
        order: 0,
      }),
    ).toBeUndefined();
  });
});
