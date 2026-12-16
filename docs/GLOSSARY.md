# IDI glossary

Use these terms in identifiers, comments, documentation, and UI copy across the repository. Use the exact API name when referring to a field or function. End-user UI copy names the feature as it appears on screen (**Spending**, **Purchase details**) and otherwise uses plain verbs such as **Pin** and **Reopen**. Don’t use _component_ or _tool_ there, and don’t invent a replacement noun.

## Framework and host app

- **Intent-Driven Interface (IDI)** is the framework. Keep the hyphen and capitalization; use `IDI` after the first mention. Package names use `@intent-driven-interface/`.
- **Host app** means the app integrating IDI. It supplies the components (definitions and graphics), data, authorization, and storage. **Future Bank** (`apps/demo`) is the live demo host app; `apps/landing` contains the **scripted showcase**. Neither defines framework-wide business terms.
- **Intent** is what the user wants to do; a **user message** expresses it. Opening a transfer component in response to a request does not _confirm_ a transfer. Reserve action verbs such as **confirm** or **send** for the host action that actually happens.
- **Agent**, **model**, and **assistant** have different jobs in technical prose. The **IDI agent** (`IDIAgent`) handles chat requests; the **model** generates text or selects a tool; **assistant** is the role of a reply in chat. A **coding agent** uses the repository’s skills during development, not during a chat.

## Components and registration

- **Component** is the whole unit IDI can open, made of parts registered under one component ID: its definition, its graphic, and later its data, actions, and text. Use _component_ in identifiers only for the whole unit (`openComponent`, `componentId`, `componentInput`); name a part after what it is. In UI copy, use the visible feature name (such as **Purchase details**).
- **Component definition** (`defineComponent`, in `*.component.ts`) is the server-safe part: `title`, `description`, `schema`, and `openBy`. **Schema** (`schema.input`, `schema.output`) is only the contract inside the definition. **Opening rules** (`openBy`) say whether the model or the user can open the component. **Definition registry** (`componentDefinitions`, typed with `ComponentDefinitions`) collects the definitions keyed by component ID.
- **Component graphic** (`defineComponentGraphic`, in `*.graphic.tsx`) is the React part that renders the component. **Graphic registry** (`componentGraphics`, typed with `ComponentGraphicsFor`) collects the graphics under the same IDs.
- A **tool** is the model-facing representation of a component, not the component or its graphic.
- **Component ID** (`componentId`) is the stable registry key, not the display `title`. A **component instance** is one opening of that component: `toolCallId` identifies the invocation, while `message.id` identifies the enclosing chat message. Reopening keeps the component ID, not the invocation ID.
- **Open graphic** (`graphic.open`) is the interactive rendering while the instance is open. **Closed graphic** (`graphic.closed`) represents the component after it closes, using its current input and optional final output. Use `part.isOpen` to choose between them; `toolState` describes SDK state instead.

## Input, output, and lifecycle

- **Initial input** (`componentInputInitial`) is the parsed input the instance opened with. **Current input** (`componentInput`) is what the graphic renders now. `setComponentInput` replaces the whole current input; it does not patch individual fields. An **input override** is that replacement, stored as `toolMetadata.componentInputState` and represented to the model as `inputOverride`.
- **Draft output** is the editable result set with `setComponentOutput` and stored as `toolMetadata.componentOutputState`. **Final output** is the result recorded on close. The render field `componentOutput` means the validated draft while open and the validated final output after close. Neither is the component’s input or a record of user authorization.
- **Open** starts an instance. A **model open** comes from a tool call; a **user open** comes from `useIDI().openComponent`; a **nested open** comes from the `useOpenComponent` prop of another component’s open graphic. `openBy.model` and `openBy.user` govern the first two paths independently; neither blocks nested opens.
- **Close** ends the open instance and finalizes any draft. An **agent follow-up** is a subsequent model turn (`agentFollowUp`); a **follow-up component** is another component opened from the current one’s open graphic. **Return to the caller** (`reopenThisComponentOnClose`) reopens the calling component with its captured input after an explicit close; it does not request a model reply.
- **Reopen** a component from history or a pin: open a new instance with the saved current input as its initial input. Do not say _resume_ here: the original closed graphic stays in place and previous output does not carry over. **Resume a chat** means load its saved messages.
- **Pin** is both the action and the host-stored reference: a component ID plus its current input. A pin is not a saved message, screenshot, or receipt. In UI copy use **Pin**, **Pinned**, and **Reopen**. In technical prose, say **pin a component**.

## Messages and requests

- **Chat message** (`IDIChatMessage`) is the timestamped message the host can send and store. A **render message** (`IDIRenderMessage`) is the UI representation returned by `useIDI`. A stored component **tool part** (`tool-<componentId>`) becomes a `render-component` part for the UI. **Model messages** are prepared for generation, not persistence.
- **Chat history** is the ordered sequence of chat messages. **Request context** is the portion sent for generation; trimming it does not delete history. An **exchange** is a user message and the assistant messages that follow it, or an initial group of assistant-only messages.
- **Generation request** (`{ messages }`, plural) starts a **model turn** to generate a reply. A **component update** (`{ message }`, singular) reports a client-side open, edit, or close without calling the model. `onMessageUpdate` receives a complete chat message, not a patch. **Message timestamp** (`metadata.timestamp`) records creation; **close timestamp** (`toolMetadata.closedAt`) records when the instance closed.

For behavior and examples, see [component lifecycle](../README.md#component-lifecycle), [follow-up components](follow-up-components.md), [chat history and pins](chat-history-and-pins.md), and the [HTTP API](http-api.md).
