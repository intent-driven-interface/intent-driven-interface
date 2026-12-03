---
name: idi-components
description: Adds or changes React components in an app that uses Intent-Driven Interface (IDI). Use for component registration, model-facing schemas, edits, confirmation, summaries, follow-up views, reopening, or pins.
---

# Author IDI components

Start with what the user wants to see or do in the app. If the app has no IDI chat yet, use `idi-setup`.

## Define and register the view

1. Use [`defineComponentSchema` and `schema`](../../dist/README.md#1-create-component-schemas) in a module that both server and client can import, separate from the React view. Give the component a clear `title` and describe when to open it and what the user can do. Don't imply that opening a view completes an action.
2. Give the model only the inputs needed to open the view, such as a filter or record ID, not fetched records or UI state. Omit `inputSchema` if there are no inputs. Otherwise, keep fields required, use `.nullable()` for values that can be unset, and describe expected formats and how to handle missing preferences. Fetch domain data through the app and keep secrets out of input and output.
3. Use [`defineComponent`](../../dist/README.md#3-register-react-components) for the React view. Register its schema and view under the same stable ID in `componentSchemas` and `components`; saved chats and pins refer to that ID. Write a `componentSummary` that makes sense without reopening the view, and use `outputSummary` when a recorded result needs its own label.

## Decide what is saved with the message

- Use `componentInput` for settings that should survive reopening. `setComponentInput` replaces the whole input, so preserve unchanged fields when editing one. Keep temporary UI state and approval local.
- Define `outputSchema` only if there's a result worth recording. A draft set with `setComponentOutput` can become final if the user sends a message or opens another view. If a result requires confirmation, don't put it in the draft; pass it to `closeComponent({ setComponentOutput: output })` only after confirmation.
- For actions that change app data, validate and authorize the action in the app. Closing records the result; it doesn't perform the action. Await the close and handle failures without repeating an action that already succeeded. Use `agentFollowUp: false` if the summary is enough. See the [component lifecycle](../../dist/README.md#component-lifecycle).

## Add other opening paths only as needed

- Use [`useOpenComponent`](../../dist/docs/follow-up-components.md#open-a-component-from-another-component) for a user-driven next view without a model turn.
- Set `disableStandaloneOpen` when a view must not open from history or a pin; set `disableAgentOpen` separately when the model must not open it. See [opening rules](../../dist/docs/follow-up-components.md#control-how-components-open).
- For [history reopening](../../dist/README.md#reopen-a-component) or [pins](../../dist/docs/chat-history-and-pins.md#pin-a-component), use the component ID and current input, not its original arguments or output. Only offer these actions for views that allow standalone opening.
