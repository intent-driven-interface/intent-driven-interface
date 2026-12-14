---
name: idi-components
description: Adds, changes, previews, or tests components in an app that uses Intent-Driven Interface (IDI). Use for component definitions and graphics, model-facing schemas, edits, confirmation, closed graphics, follow-up components, reopening, pins, or scenarios and checks with @intent-driven-interface/testing.
---

# Author IDI components

Start with what the user wants to see or do in the app. If the app has no IDI chat yet, use `idi-setup`.

## Define and register the component

1. Use [`defineComponent` and `schema`](../../dist/README.md#1-define-components) in a `*.component.ts` definition module that both server and client can import, separate from the React graphic. Give the component a clear `title` and describe when to open it and what the user can do. Don't imply that opening a component completes an action.
2. Give the model only the inputs needed to open the component, such as a filter or record ID, not fetched records or UI state. Omit `schema.input` if there are no inputs. Otherwise, keep fields required, use `.nullable()` for values that can be unset, and describe expected formats and how to handle missing preferences. Fetch domain data through the app and keep secrets out of input and output.
3. Use [`defineComponentGraphic`](../../dist/README.md#3-register-component-graphics) in a `*.graphic.tsx` module for the React `open` and `closed` graphics. Register the definition and graphic under the same stable ID in `componentDefinitions` and `componentGraphics`; saved chats and pins refer to that ID. Write a `closed` graphic that makes sense without reopening the component and shows the recorded output when there is one.

## Decide what is saved with the message

- Use `componentInput` for settings that should survive reopening. `setComponentInput` replaces the whole input, so preserve unchanged fields when editing one. Keep temporary UI state and approval local.
- Define `schema.output` only if there's a result worth recording. A draft set with `setComponentOutput` can become final if the user sends a message or opens another component. If a result requires confirmation, don't put it in the draft; pass it to `closeComponent({ setComponentOutput: output })` only after confirmation.
- For actions that change app data, validate and authorize the action in the app. Closing records the result; it doesn't perform the action. Await the close and handle failures without repeating an action that already succeeded. Use `agentFollowUp: false` if the closed graphic is enough. See the [component lifecycle](../../dist/README.md#component-lifecycle).

## Add other opening paths only as needed

- Use the [`useOpenComponent` prop](../../dist/docs/follow-up-components.md#open-a-component-from-another-component) for a user-driven follow-up component without a model turn.
- Set `openBy: { user: false }` when a component must not open from history or a pin; set `openBy: { model: false }` separately when the model must not open it. See [`openBy`](../../dist/docs/follow-up-components.md#control-how-components-open).
- For [history reopening](../../dist/README.md#reopen-a-component) or [pins](../../dist/docs/chat-history-and-pins.md#pin-a-component), use the component ID and current input, not its original arguments or output. Only offer these actions for components users can open.

## Preview and test with `@intent-driven-interface/testing`

1. Add [scenarios](../../dist/docs/component-previews.md#1-define-starting-inputs) for each new or changed component in the app's `defineScenarios` catalog: a typical input, an empty or unset input, and edge cases such as missing records or invalid amounts. Use the registered component ID as the key; inputs are typed and validated against the input schema.
2. To preview, open the app's explorer page with `?component=<id>&scenario=<scenario-id>` and check the open graphic, edits, closing, and the closed graphic. If the app has no explorer yet, [mount `IDIComponentExplorer`](../../dist/docs/component-previews.md#2-mount-one-explorer-page) on a QA route with the app's real chat and a separate `createTestEndpoint` route. The preview needs no model or API key.
3. For automated checks, follow the app's existing test setup: render the app's chat with a scenario's `initialMessages`, route `fetch` to a fresh [`createTestEndpoint`](../../dist/docs/component-previews.md#3-inspect-requests-in-a-test), and assert on `messageUpdates` and `generationRequests`. Cover the recorded input and output, whether closing starts a model turn, and recovery after `failNextMessageUpdate()`.
