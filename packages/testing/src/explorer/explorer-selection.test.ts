// @vitest-environment jsdom

import {
  defineComponent,
  schema as z,
} from '@intent-driven-interface/backend/component-definitions';
import { afterEach, describe, expect, it } from 'vitest';

import {
  createCatalog,
  customInputLabel,
  filterCatalog,
  readSelection,
  writeSelection,
} from './explorer-selection.js';

const componentDefinitions = {
  note: defineComponent({
    title: 'Sticky note',
    schema: {
      input: z.object({ title: z.string() }),
    },
  }),
  transfer: defineComponent({}),
};

const scenarioEntry = (name: string) => ({
  name,
  input: {},
  initialMessages: [],
});

const catalog = createCatalog(componentDefinitions, {
  note: {
    greeting: scenarioEntry('Greeting'),
    farewell: scenarioEntry('Farewell'),
  },
});

describe('createCatalog', () => {
  it('lists every component with its title and named scenarios', () => {
    expect(
      catalog.map(({ id, title, scenarios }) => ({
        id,
        title,
        scenarioIds: scenarios.map((scenario) => scenario.id),
      }))
    ).toEqual([
      {
        id: 'note',
        title: 'Sticky note',
        scenarioIds: ['greeting', 'farewell'],
      },
      { id: 'transfer', title: 'transfer', scenarioIds: [] },
    ]);
  });
});

describe('filterCatalog', () => {
  it('returns the full catalog for a blank search', () => {
    expect(filterCatalog(catalog, '  ')).toBe(catalog);
  });

  it('keeps every scenario of a component whose ID or title matches', () => {
    expect(filterCatalog(catalog, 'STICKY')).toEqual([catalog[0]]);
  });

  it('keeps only the matching scenarios of other components', () => {
    const [note] = filterCatalog(catalog, 'fare');

    expect(note?.scenarios.map(({ id }) => id)).toEqual(['farewell']);
  });

  it('keeps every component when the search matches the custom input entry', () => {
    const matches = filterCatalog(catalog, customInputLabel.slice(0, 6));

    expect(matches.map(({ id }) => id)).toEqual(['note', 'transfer']);
  });

  it('returns nothing when no entry matches', () => {
    expect(filterCatalog(catalog, 'zzz')).toEqual([]);
  });
});

describe('readSelection', () => {
  it('selects the named component and scenario', () => {
    const { component, scenario } = readSelection(
      catalog,
      '?component=note&scenario=farewell'
    );

    expect(component?.id).toBe('note');
    expect(scenario?.id).toBe('farewell');
  });

  it('selects custom input when the scenario is missing or unknown', () => {
    expect(readSelection(catalog, '?component=note').scenario).toBeUndefined();
    expect(
      readSelection(catalog, '?component=note&scenario=missing').scenario
    ).toBeUndefined();
  });

  it('falls back to the first component and scenario', () => {
    const { component, scenario } = readSelection(
      catalog,
      '?component=missing'
    );

    expect(component?.id).toBe('note');
    expect(scenario?.id).toBe('greeting');
  });

  it('selects nothing from an empty catalog', () => {
    expect(readSelection([], '')).toEqual({
      component: undefined,
      scenario: undefined,
    });
  });
});

describe('writeSelection', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/');
  });

  it('pushes a navigation entry and keeps unrelated parameters', () => {
    window.history.replaceState(null, '', '/explorer?theme=dark');
    const startLength = window.history.length;

    writeSelection({ componentId: 'note', scenarioId: 'greeting' }, 'push');

    expect(window.location.search).toBe(
      '?theme=dark&component=note&scenario=greeting'
    );
    expect(window.history.length).toBe(startLength + 1);
  });

  it('replaces the entry and drops the scenario for custom input', () => {
    window.history.replaceState(
      null,
      '',
      '/explorer?component=note&scenario=greeting'
    );
    const startLength = window.history.length;

    writeSelection({ componentId: 'note', scenarioId: null }, 'replace');

    expect(window.location.search).toBe('?component=note');
    expect(window.history.length).toBe(startLength);
  });

  it('does not add a history entry when the URL is unchanged', () => {
    window.history.replaceState(null, '', '/explorer?component=note');
    const startLength = window.history.length;

    writeSelection({ componentId: 'note', scenarioId: null }, 'push');

    expect(window.history.length).toBe(startLength);
  });
});
