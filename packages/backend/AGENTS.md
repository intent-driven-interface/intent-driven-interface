This package owns server-side generation and the wire contracts shared with the browser.

- Change request schemas in `src/api-contracts.ts`. Keep that entry point browser-safe and independent of the frontend package.
- Keep generation and update-only handling separate. An update must not invoke the model; await `onMessageUpdate` if provided before returning `204`.
- During generation, notify the request-scoped `onMessageUpdate` for the last submitted message if it is a complete user message, and for the complete assistant message after a successful stream. Do not notify for tokens or replayed history.
- Leave `execute` off component tools: the client, not the model loop, decides when a component is complete.
- Build model context without mutating stored tool arguments or results. Use `trimMessagesForAgent` before `streamText` and preserve assistant IDs and creation timestamps across continuations.
