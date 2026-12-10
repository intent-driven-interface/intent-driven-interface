import { cleanup, render } from '@testing-library/react';
import { createTestEndpoint } from '@intent-driven-interface/testing';
import { afterEach, vi } from 'vitest';

import { createDemoScenarios } from '../app/idi/scenarios';
import { ChatWorkspace } from '../chat-workspace';
import { createBankSeed } from '../domain/bank-seed';

type DemoScenarios = ReturnType<typeof createDemoScenarios>;
type DemoScenario = {
  [
    ComponentId in keyof DemoScenarios
  ]: DemoScenarios[ComponentId][keyof DemoScenarios[ComponentId]];
}[keyof DemoScenarios];

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** Open the real demo chat at a named scenario, backed by a fresh model-free endpoint. */
export function renderScenario(
  selectScenario: (scenarios: DemoScenarios) => DemoScenario
) {
  const initialBank = createBankSeed();
  const scenarios = createDemoScenarios(initialBank.purchases[0].id);
  const endpoint = createTestEndpoint();
  vi.stubGlobal('fetch', endpoint.fetch);
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  }));
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    }
  );

  render(
    <ChatWorkspace
      backend={{ url: endpoint.url }}
      initialMessages={selectScenario(scenarios).initialMessages}
      initialBank={initialBank}
      persistPins={false}
    />
  );
  return { endpoint, initialBank };
}
