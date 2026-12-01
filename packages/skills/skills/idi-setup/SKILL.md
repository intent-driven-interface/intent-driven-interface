---
name: idi-setup
description: Integrates Intent-Driven Interface into a React host app. Use when installing IDI, connecting an IDIAgent endpoint to useIDI, or changing the model, endpoint access, or chat persistence.
---

# Set up Intent-Driven Interface

Inspect the host's routes, auth, and storage first. Reuse what exists and ask about unresolved requirements rather than adding login or a database by default. Decide access and persistence separately: a private chat can be ephemeral.

- **Access:** For private chats, authenticate and authorize the requested chat before handing either POST shape to IDI. Derive user and chat scope from trusted host context, not message metadata; don't keep it in process globals. If access is intentionally public, agree on rate limits to control model costs.
- **Persistence:** Omit `onMessageUpdate` for ephemeral chats. If history must survive reloads, wire saving and loading together. The host owns storage, history loading, and pins.

## Wire the chat

1. **Install** `@intent-driven-interface/backend` and `@intent-driven-interface/frontend` in the host app. See [prerequisites and install command](../../dist/README.md#manual-setup).
2. **Register components.** Use `idi-components` to create per-component schemas in server-safe modules and React definitions in separate files. Collect them in matching objects that `satisfies ComponentSchemas` and `satisfies ComponentsFor<typeof componentSchemas>`, respectively. See [schemas](../../dist/README.md#1-create-component-schemas) and [React registration](../../dist/README.md#3-register-react-components).
3. **Configure the server.** Create `new IDIAgent({ componentSchemas, model })` from `@intent-driven-interface/backend` with a configured AI SDK model instance. Prefer a small model that calls tools reliably. Keep credentials and app-specific `instructions` server-side; specify a time zone there if users ask about relative dates. See the [POST handler example](../../dist/README.md#2-create-a-server-endpoint) and [model configuration](../../dist/README.md#choose-a-model).
4. **Handle both POST shapes on one route.** Pass the incoming `Request` to `agent.handleChatRequest(request)` and return its `Response`. `{ messages }` streams a model reply using the server’s registered schemas and the newest whole exchanges that fit the [request and context limits](../../dist/docs/http-api.md#request-and-context-limits). `{ message }` carries a complete assistant message for a client-side component open, edit, or close and gets `204` without running the model, even in an ephemeral chat. Use the agent’s optional `beforeGenerate` hook for generation-only policies. See the [HTTP API](../../dist/docs/http-api.md#http-api).
5. **Connect the React client.** Call `useIDI({ componentSchemas, components, backend })` with `backend.url` and any host-required `backend.requestHeaders` (shared by both POST shapes). Wire `sendMessage`, show pending replies using `status`, and render text plus live views or summaries according to `part.isLive`. Use the returned `error` for generation and update failures; `onError` only handles generation errors. See the [rendering example](../../dist/README.md#4-connect-and-render-the-conversation).

## Add persistence only when needed

- Pass `onMessageUpdate` to `handleChatRequest(request, { onMessageUpdate })` for the authorized chat. Upsert the complete `IDIChatMessage` by message ID within that chat and preserve `message.metadata.timestamp`. Return the write promise if acknowledgment must confirm storage. A background write can fail after acknowledgment, so the host owns its ordering and retries. See [how saving works](../../dist/docs/chat-history-and-pins.md#save-a-message).
- Load and order the authorized history before creating the chat. Validate it with `idiMessagesSchema.safeParseAsync` from `@intent-driven-interface/backend/api-contracts` and pass it as `initialMessages`. `useIDI` does not fetch history or replace the current conversation when only `initialMessages` changes. See the [resume example](../../dist/docs/chat-history-and-pins.md#resume-a-chat).

If users need shortcuts, [store pins](../../dist/docs/chat-history-and-pins.md#pin-a-component) as component IDs and current inputs, not outputs. Respect [standalone-open restrictions](../../dist/docs/follow-up-components.md#control-how-components-open) for pins and history reopen actions.
