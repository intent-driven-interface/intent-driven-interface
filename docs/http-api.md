# HTTP API

[`useIDI`](../README.md#4-connect-and-render-the-conversation) sends both POST shapes to `backend.url` with `backend.requestHeaders` if configured. Pass the incoming `Request` directly to [`agent.handleChatRequest(request, { onMessageUpdate })`](../README.md#2-create-a-server-endpoint) and return its `Response`. The agent reads and validates the body; your route does not need to parse JSON or catch errors.

## Generate a reply

Send `{ messages }` to start a model turn. A successful response is a `200 OK` stream, not a single JSON message. The assistant can reply with text, open a component, or do both.

`messages` is a non-empty list of conversation messages. It carries the new user message or a finalized component result, along with recent conversation context. IDI trims only the request context, not the UI or stored chat history.

For app-specific generation checks, configure `beforeGenerate({ messages })` on the agent. It runs after validation and before any message is saved or the model is called. To reject the request, throw `new IDIRequestError(status, publicMessage)` from `@intent-driven-interface/backend`; IDI returns `{ "error": publicMessage }` with that HTTP status. Component updates skip this hook, so authorize access to the chat in your route for both POST shapes.

`IDIAgent` builds the available tools from its configured `componentSchemas`, excluding schemas with `disableAgentOpen: true`. The browser does not send tool definitions.

Calling `closeComponent()` first sends a [component update](#save-a-component-change). Once the endpoint acknowledges it, IDI normally requests a reply without a new user message. It skips that request when you pass `agentFollowUp: false` or the close [returns to the component that opened it](follow-up-components.md#open-a-component-from-another-component).

## Save a component change

Send `{ message }` to report a change without running the model. The message must be a complete, non-streaming assistant message with at least one component tool part (`tool-<componentId>`). IDI sends this shape for client-side opens, draft edits, and closes. For example, changing the week in a selector sends the entire message containing the selector and its updated input, not just the new week.

The endpoint passes the message to [`onMessageUpdate`](../README.md#save-chat-history-with-onmessageupdate) and returns `204 No Content` when the callback completes. If no callback is configured, it returns `204` without saving anything.

## Request and context limits

Both POST shapes are limited to **256 KiB (262,144 bytes)** of UTF-8 JSON, including the wrapper. For generation, the browser sends at most 40 messages and drops the oldest whole exchanges until the request fits. An exchange includes a user message and the assistant messages that follow it; an assistant-only opening is kept together. If the current exchange or a single component update cannot fit, `useIDI` reports an error without uploading it. For large component results, return an ID and a short summary rather than the full dataset.

`handleChatRequest` checks the actual bytes received before parsing JSON. For generation, `IDIAgent` also fits whole exchanges to `modelContextWindowTokens` (default: 16,384). This is a local estimate of the model-facing messages, instructions, and tool definitions at one token per three UTF-8 bytes, not a provider token count. IDI reserves `maxOutputTokens` for the reply (default: one quarter of the window, up to 4,096) and a 5% margin (at least 256 tokens). Set the window to suit your model and deployment.

## Message timestamps

Every message carries its ISO 8601 creation time at `message.metadata.timestamp`.

Generation request:

```json
{
  "messages": [{
    "id": "user-1",
    "role": "user",
    "metadata": { "timestamp": "2026-04-01T09:00:00Z" },
    "parts": [{ "type": "text", "text": "Show me the tasks for today." }]
  }]
}
```

Component update request (the user changes the week in an open selector):

```json
{
  "message": {
    "id": "assistant-1",
    "role": "assistant",
    "metadata": { "timestamp": "2026-04-01T09:00:01Z" },
    "parts": [{
      "type": "tool-selectWeek",
      "toolCallId": "call-1",
      "state": "output-available",
      "input": { "weekOf": "2026-04-06" },
      "toolMetadata": { "componentInputState": { "weekOf": "2026-04-13" } }
    }]
  }
}
```

Preserve the original creation time when saving updates. IDI includes user and assistant timestamps in the model’s context so it can interpret phrases like “next week.”

The browser timestamps user messages and assistant messages created by client-side component opens. The server timestamps new assistant replies when they start. Continuing an existing assistant message keeps its original timestamp.

## HTTP Error codes

- **`400 Bad Request`** — IDI couldn’t read the body as `{ messages }` to [generate a reply](#generate-a-reply) or `{ message }` to [save a component change](#save-a-component-change). For example, a generation request with `messages: []` is invalid. The response is `{ "error": "Invalid payload" }`.
- **`413 Content Too Large`** — The POST body exceeds 256 KiB, or the current exchange cannot fit the generation limits. No model call is made.
- **`500 Internal Server Error`** — Your app’s `onMessageUpdate` callback failed while saving a new user message before the reply starts or while saving a component change. For example, this happens if the callback returns a database write that fails. The response is `{ "error": "Message update failed" }`. Other unexpected failures before streaming return `{ "error": "Chat request failed" }`.

Once a reply starts streaming, a later error can’t change its HTTP status.
