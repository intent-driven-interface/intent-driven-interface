# Preview and test components

`@intent-driven-interface/testing` lets your host app open its real chat at a specific component without prompting a model. Use the same named inputs for QA previews and automated checks.

## 1. Define starting inputs

Install `@intent-driven-interface/testing` alongside your IDI packages (`npm install -D @intent-driven-interface/testing` for a test-only setup). Add it as an app dependency if the deployed app serves the explorer. Define scenarios once, keyed by IDs from your existing component schema registry:

```ts
import { defineScenarios } from '@intent-driven-interface/testing';
import { componentSchemas } from './component-schemas';

export const scenarios = defineScenarios(componentSchemas, {
  expenses: {
    april: { name: 'April expenses', input: { month: '2026-04' } },
  },
});
```

Each entry contains `name`, `input`, and ready-to-use `initialMessages`: a closed copy of the component showing its summary, a user message, and then the live component. Inputs must be JSON values accepted by the component's input schema. `defineScenarios` validates named inputs when building the catalog. No scenario is required for a component to appear in the explorer.

## 2. Mount one explorer page

Let the host chat accept `backend` and `initialMessages` and pass them through to its existing `useIDI` call. On a client-rendered page, mount the explorer with your registries and the chat you already use:

```tsx
<IDIComponentExplorer
  componentSchemas={componentSchemas}
  scenarios={scenarios}
  backend={{ url: '/qa/idi/api' }}
  renderChat={({ backend, initialMessages }) => (
    <Chat backend={backend} initialMessages={initialMessages} />
  )}
/>
```

Import `IDIComponentExplorer` from `@intent-driven-interface/testing/explorer`. Omit `scenarios` to browse components with custom input only. Bind the QA endpoint to its own route, separate from the model endpoint. For example, in a Next.js route:

```ts
import { createTestEndpoint } from '@intent-driven-interface/testing';

export const POST = createTestEndpoint({ record: false }).handleRequest;
```

Expand a component to select a named scenario or **Custom input**, or use search to reveal matching entries. The explorer derives controls from the top-level properties of the input schema; select **JSON** to edit the raw input, including nested values. Each valid change starts a fresh chat, and an invalid one shows its errors and leaves the current chat intact. **Reset** restarts the chat with the last valid input. The `component` and `scenario` query parameters track the selection, so the URL links to a named scenario; an edit that matches no scenario selects **Custom input**, which is not written to the URL.

The explorer follows the page's `color-scheme`: set `color-scheme: light dark` on the page to switch it to dark mode with the system theme.

Put any providers that need to reset inside `renderChat`. The test endpoint only handles IDI traffic: use sandbox domain data, isolate local storage, and apply your app's QA access policy if the components work with non-demo data.

## 3. Inspect requests in a test

Create a fresh `createTestEndpoint()` for each check so recorded requests and queued failures don't carry over. Install its `fetch` with your test runner's fetch stub and restore it after the check. Render your own chat with `initialMessages={scenarios.expenses.april.initialMessages}` and `backend={{ url: endpoint.url }}`. For example, with Vitest and Testing Library:

```tsx
import { createTestEndpoint } from '@intent-driven-interface/testing';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';

afterEach(() => vi.unstubAllGlobals());

test('closing the expenses view records it without a model turn', async () => {
  const endpoint = createTestEndpoint();
  vi.stubGlobal('fetch', endpoint.fetch);
  render(
    <Chat
      backend={{ url: endpoint.url }}
      initialMessages={scenarios.expenses.april.initialMessages}
    />
  );

  await userEvent.click(screen.getByRole('button', { name: 'Done' }));

  expect(endpoint.messageUpdates).toHaveLength(1);
  expect(endpoint.generationRequests).toEqual([]);
});
```

The example assumes the component closes with `closeComponent({ agentFollowUp: false })`.

- `endpoint.messageUpdates` records validated `{ message }` bodies, including failed acknowledgments. After closing, inspect the tool part's `output` for the submitted result.
- `endpoint.generationRequests` records validated `{ messages }` bodies. Generation streams a fixed assistant reply saying previews don’t send messages to a real model; the endpoint never runs a model. Assert this list is empty for interactions that should not start a turn.
- Updates return `204`. Call `endpoint.failNextMessageUpdate()` before an action to return `500` for the next valid update, e.g. to exercise a retry. The in-memory fetch adapter rejects requests to other URLs.

See the [Future Bank demo](../apps/demo/README.md#preview-a-component) for a complete integration.
