'use client';

import type { IDIChatMessage } from '@intent-driven-interface/backend/api-contracts';
import type { ComponentDefinitions } from '@intent-driven-interface/backend/component-definitions';
import type { IDIBackend } from '@intent-driven-interface/frontend';
import {
  useEffect,
  useEffectEvent,
  useId,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Caret } from './explorer-caret.js';
import { describeInputFields } from './explorer-fields.js';
import {
  formatInput,
  parseDraft,
  validateInput,
  type InputIssue,
} from './explorer-input.js';
import { InputPanel } from './explorer-input-panel.js';
import {
  createCatalog,
  customInputLabel,
  filterCatalog,
  readSelection,
  writeSelection,
  type ExplorerComponent,
  type ExplorerScenarios,
  type NamedScenario,
  type Selection,
} from './explorer-selection.js';
import { explorerClasses as c, explorerStyles } from './explorer-styles.js';

export type IDIComponentExplorerProps<
  Definitions extends ComponentDefinitions = ComponentDefinitions,
> = {
  componentDefinitions: Definitions;
  /** Named inputs from `defineScenarios`; omit to browse with custom input only. */
  scenarios?: ExplorerScenarios<NoInfer<Definitions>>;
  backend: IDIBackend;
  /** Return the full host workspace, including any providers that should reset with chat. */
  renderChat: (options: {
    initialMessages: IDIChatMessage[];
    backend: IDIBackend;
  }) => ReactNode;
};

type EditorSession = {
  selection: Selection;
  /** The edited input, which may be invalid. */
  input: unknown;
  draft: string;
  issues: InputIssue[];
  /** Seed messages from the last valid input; a new value remounts the chat. */
  initialMessages: IDIChatMessage[] | null;
  mountId: number;
};

/** Preview registered components using named fixtures or schema-validated input. */
export function IDIComponentExplorer<Definitions extends ComponentDefinitions>({
  componentDefinitions,
  scenarios = {},
  backend,
  renderChat,
}: IDIComponentExplorerProps<Definitions>) {
  const [search, setSearch] = useState('');
  const [showJson, setShowJson] = useState(false);
  const [session, setSession] = useState<EditorSession | null>(null);

  const searchId = useId();
  const catalog = createCatalog(componentDefinitions, scenarios);
  const visibleCatalog = filterCatalog(catalog, search);
  const selectedComponent = catalog.find(
    ({ id }) => id === session?.selection.componentId
  );
  const selectedScenario = selectedComponent?.scenarios.find(
    ({ id }) => id === session?.selection.scenarioId
  );
  // Converting the schema to JSON Schema is costly; skip it on keystrokes.
  const selectedDefinition = selectedComponent?.definition;
  const inputFields = useMemo(
    () => (selectedDefinition ? describeInputFields(selectedDefinition) : null),
    [selectedDefinition]
  );

  /** Start a fresh chat with a scenario or the component's first example. */
  function loadSelection(
    component: ExplorerComponent,
    scenario: NamedScenario | undefined
  ) {
    const input = scenario
      ? scenario.input
      : (component.definition.schema?.inputExamples?.[0] ?? {});
    const result = scenario ? null : validateInput(component, input);

    setSession((previous) => ({
      selection: {
        componentId: component.id,
        scenarioId: scenario?.id ?? null,
      },
      input,
      draft: formatInput(input),
      issues: result?.ok === false ? result.issues : [],
      initialMessages:
        scenario?.initialMessages ??
        (result?.ok ? result.initialMessages : null),
      mountId: (previous?.mountId ?? 0) + 1,
    }));
  }

  const restoreSelection = useEffectEvent(() => {
    const { component, scenario } = readSelection(
      catalog,
      window.location.search
    );
    if (component) loadSelection(component, scenario);
    else setSession(null);
  });

  useEffect(() => {
    const restoreFromLocation = () => restoreSelection();
    restoreFromLocation();
    window.addEventListener('popstate', restoreFromLocation);
    return () => window.removeEventListener('popstate', restoreFromLocation);
  }, []);

  /** Choosing the current entry again restarts its chat. */
  function choose(component: ExplorerComponent, scenario?: NamedScenario) {
    writeSelection(
      { componentId: component.id, scenarioId: scenario?.id ?? null },
      'push'
    );
    loadSelection(component, scenario);
  }

  /** Restart the chat with a valid edit; keep the last run while it is invalid. */
  function applyInput(input: unknown, draft: string) {
    if (!session || !selectedComponent) return;

    const result = validateInput(selectedComponent, input);
    if (!result.ok) {
      setSession({ ...session, input, draft, issues: result.issues });
      return;
    }

    // Keep the URL shareable whenever the edit matches a named scenario.
    const formatted = formatInput(input);
    const namedRun = selectedComponent.scenarios.find(
      (scenario) => formatInput(scenario.input) === formatted
    );
    const selection = {
      componentId: selectedComponent.id,
      scenarioId: namedRun?.id ?? null,
    };
    writeSelection(selection, 'replace');
    setSession({
      selection,
      input,
      draft,
      issues: [],
      initialMessages: namedRun?.initialMessages ?? result.initialMessages,
      mountId: session.mountId + 1,
    });
  }

  function editDraft(draft: string) {
    if (!session) return;
    const parsed = parseDraft(draft);
    if (!parsed.ok) {
      setSession({ ...session, draft, issues: parsed.issues });
    } else if (
      session.issues.length === 0 &&
      formatInput(parsed.input) === formatInput(session.input)
    ) {
      // Formatting-only edits keep the current chat.
      setSession({ ...session, draft });
    } else {
      applyInput(parsed.input, draft);
    }
  }

  /** Remount the chat, and any providers it renders, with the last valid input. */
  function resetChat() {
    setSession(
      (current) => current && { ...current, mountId: current.mountId + 1 }
    );
  }

  /** Switching views drops an unparsed JSON draft in favor of the current input. */
  function toggleJson(nextShowJson: boolean) {
    if (session && selectedComponent) {
      const result = validateInput(selectedComponent, session.input);
      setSession({
        ...session,
        draft: formatInput(session.input),
        issues: result.ok ? [] : result.issues,
      });
    }
    setShowJson(nextShowJson);
  }

  return (
    <section className={c.root} aria-label="Component previews">
      <style>{explorerStyles}</style>
      <nav className={c.catalog} aria-label="Components and scenarios">
        <label htmlFor={searchId}>Search components and scenarios</label>
        <input
          className={c.search}
          id={searchId}
          type="search"
          value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
        />
        {visibleCatalog.length > 0 ? (
          <ul className={c.groups}>
            {visibleCatalog.map((component) => {
              const isSelectedComponent =
                selectedComponent?.id === component.id;
              return (
                <li key={component.id}>
                  <details
                    open={search.trim().length > 0 || isSelectedComponent}
                  >
                    <summary
                      className={c.groupTitle}
                      aria-current={isSelectedComponent ? 'true' : undefined}
                    >
                      <Caret className={c.groupCaret} />
                      {component.title}
                    </summary>
                    <ul>
                      {component.scenarios.map((scenario) => (
                        <li key={scenario.id}>
                          <button
                            type="button"
                            aria-current={
                              isSelectedComponent &&
                              selectedScenario?.id === scenario.id
                                ? 'true'
                                : undefined
                            }
                            onClick={() => choose(component, scenario)}
                          >
                            {scenario.name}
                          </button>
                        </li>
                      ))}
                      <li>
                        <button
                          type="button"
                          aria-current={
                            isSelectedComponent && !selectedScenario
                              ? 'true'
                              : undefined
                          }
                          onClick={() => choose(component)}
                        >
                          {customInputLabel}
                        </button>
                      </li>
                    </ul>
                  </details>
                </li>
              );
            })}
          </ul>
        ) : (
          <p>
            {catalog.length === 0
              ? 'No components registered.'
              : 'No components or scenarios match your search.'}
          </p>
        )}
      </nav>
      {session && selectedComponent && (
        <div className={c.workspace}>
          <InputPanel
            fields={inputFields}
            input={session.input}
            draft={session.draft}
            issues={session.issues}
            showJson={showJson}
            onShowJsonChange={toggleJson}
            onInputChange={(input) => applyInput(input, formatInput(input))}
            onDraftChange={editDraft}
            onReset={resetChat}
            canReset={session.initialMessages !== null}
          />
          {session.initialMessages && (
            <div className={c.chat} key={session.mountId}>
              {renderChat({
                initialMessages: session.initialMessages,
                backend,
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
