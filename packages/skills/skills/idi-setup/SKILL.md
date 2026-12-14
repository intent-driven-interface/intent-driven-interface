---
name: idi-setup
description: Connects Intent-Driven Interface (IDI) to a React app. Use when installing IDI, wiring IDIAgent to useIDI, or changing the app's model, chat access, or history persistence.
---

# Set up IDI in a React app

Reuse the app's routing, auth, and storage. Decide who can access the chat and whether it needs saved history separately: a private chat can be ephemeral. If either requirement is unclear, ask before adding login or storage.

1. Install the backend and frontend packages using the [setup guide](../../dist/README.md#manual-setup). Use the `idi-components` skill to define and register the components this app needs.
2. Create an [`IDIAgent` on the server](../../dist/README.md#2-create-a-server-endpoint) with the shared `componentDefinitions` and an [AI SDK model](../../dist/README.md#choose-a-model). Keep provider credentials on the server.
3. Route chat generation and component updates through the same POST endpoint: pass the `Request` to `agent.handleChatRequest(request)` and return its `Response`. For private chats, verify the caller's access to the requested chat before delegating either request; don't trust message data to identify the caller or grant access. For public chats, rate-limit model usage.
4. [Connect and render the chat](../../dist/README.md#4-connect-and-render-the-conversation) with `useIDI({ componentDefinitions, componentGraphics, backend })`. Set `backend.url` and any required `backend.requestHeaders`. Wire `sendMessage`, render `part.graphic.open` or `part.graphic.closed` using `part.isOpen`, and use `status` and `error` for pending and failed requests.

## Save history only when requested

Leave `onMessageUpdate` unset for ephemeral chats. For saved chats, [use `onMessageUpdate`](../../dist/docs/chat-history-and-pins.md#save-a-message) to upsert the complete message by ID within the authorized chat. Return the write promise if the update must be stored before acknowledgment. [Load and validate that chat's history](../../dist/docs/chat-history-and-pins.md#resume-a-chat) in chronological order and pass it as `initialMessages` when creating the chat.
