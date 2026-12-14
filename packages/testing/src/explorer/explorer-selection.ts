import type { IDIChatMessage } from '@intent-driven-interface/backend/api-contracts';
import type {
  ComponentDefinition,
  ComponentDefinitions,
} from '@intent-driven-interface/backend/component-definitions';

type ScenarioEntry = {
  readonly name: string;
  readonly input: unknown;
  readonly initialMessages: IDIChatMessage[];
};

export type ExplorerScenarios<Definitions extends ComponentDefinitions> = {
  readonly [ComponentId in keyof Definitions]?: Readonly<
    Record<string, ScenarioEntry>
  >;
};

export type Selection = { componentId: string; scenarioId: string | null };

export type NamedScenario = ScenarioEntry & { id: string };

export type ExplorerComponent = {
  id: string;
  title: string;
  definition: ComponentDefinition;
  scenarios: NamedScenario[];
};

export const customInputLabel = 'Custom input';

const componentParameter = 'component';
const scenarioParameter = 'scenario';

/** List every registered component, in registry order, with its named scenarios. */
export function createCatalog(
  componentDefinitions: ComponentDefinitions,
  scenarios: ExplorerScenarios<ComponentDefinitions>
): ExplorerComponent[] {
  return Object.entries(componentDefinitions).map(([id, definition]) => ({
    id,
    title: definition.title ?? id,
    definition,
    scenarios: Object.entries(
      (Object.hasOwn(scenarios, id) ? scenarios[id] : undefined) ?? {}
    ).map(([scenarioId, scenario]) => ({ ...scenario, id: scenarioId })),
  }));
}

/**
 * Case-insensitive search. A component match keeps all its scenarios; otherwise
 * only matching scenarios remain, and the component stays when its custom-input
 * entry matches.
 */
export function filterCatalog(catalog: ExplorerComponent[], search: string) {
  const query = search.trim().toLowerCase();
  if (!query) return catalog;

  const matches = (value: string) => value.toLowerCase().includes(query);
  return catalog.flatMap((component) => {
    if (matches(component.id) || matches(component.title)) return [component];

    const matchingScenarios = component.scenarios.filter(
      (scenario) => matches(scenario.id) || matches(scenario.name)
    );
    return matchingScenarios.length || matches(customInputLabel)
      ? [{ ...component, scenarios: matchingScenarios }]
      : [];
  });
}

/**
 * Resolve the selection from a query string. An unknown component falls back to
 * the first component and its first scenario; an unknown scenario selects custom input.
 */
export function readSelection(catalog: ExplorerComponent[], search: string) {
  const params = new URLSearchParams(search);
  const componentId = params.get(componentParameter);
  const component = catalog.find(({ id }) => id === componentId);
  if (!component) {
    const first = catalog[0];
    return { component: first, scenario: first?.scenarios[0] };
  }

  const scenarioId = params.get(scenarioParameter);
  return {
    component,
    scenario: component.scenarios.find(({ id }) => id === scenarioId),
  };
}

function selectionUrl(href: string, selection: Selection): URL {
  const url = new URL(href);
  url.searchParams.set(componentParameter, selection.componentId);
  if (selection.scenarioId === null) {
    url.searchParams.delete(scenarioParameter);
  } else {
    url.searchParams.set(scenarioParameter, selection.scenarioId);
  }
  return url;
}

/** Push a new history entry for navigation; replace it for input edits. */
export function writeSelection(
  selection: Selection,
  history: 'push' | 'replace'
) {
  const currentHref = window.location.href;
  const url = selectionUrl(currentHref, selection);
  if (url.href === currentHref) return;
  if (history === 'push') window.history.pushState(null, '', url);
  else window.history.replaceState(null, '', url);
}
