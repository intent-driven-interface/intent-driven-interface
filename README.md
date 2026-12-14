# Intent-Driven Interface

**Intent-Driven Interface (IDI) turns natural-language requests into focused interactions with your app’s components.**

Instead of sending people to a page full of controls, IDI opens a component built for the task they asked for. If someone asks to see this month’s expenses, IDI can open the expenses component with its month filter already set to the current month. When a component produces a result, the app can pass it back to the model to continue the conversation.

Your app provides the components and controls what data it shares with the model. It can also let users reopen a component from chat history with its saved settings or pin those settings for quick access.

**[Watch the scripted showcase](https://www.intent-driven-interface.dev/#how-it-works)** or **[try the live Future Bank demo](https://www.intent-driven-interface.dev/demo)** with fictional accounts and purchases.

---

## Set up IDI

- **[Set up with a coding agent](#add-skills-to-your-coding-agent).** Register the IDI skills, then ask your agent to integrate IDI into your app.
- **[Set up manually](#manual-setup).** Define a component, connect a server endpoint, and render its graphic in chat.

## Add skills to your coding agent

IDI provides two skills for your coding agent:

- `idi-setup` helps integrate IDI into your app.
- `idi-components` helps build, preview, and test the components IDI opens.

From the directory containing your app’s `package.json`, install the skills package:

```sh
npm install --save-dev @intent-driven-interface/skills
```

Then register both skills with the command for your coding agent. Registration creates project-local links to the installed skills, so updating the package updates the linked content.

**Codex, Cursor, Gemini CLI, OpenCode, and other agents that read `.agents/skills/`:**

```sh
npx @intent-driven-interface/skills add-skills
```

**Claude Code:**

```sh
npx @intent-driven-interface/skills add-skills --agent claude
```

**GitHub Copilot:**

```sh
npx @intent-driven-interface/skills add-skills --agent github
```

**Cline:**

```sh
npx @intent-driven-interface/skills add-skills --agent cline
```

---

## Manual setup

Use Node.js 22+ and React 19.2.4+ and install the IDI packages:

```sh
npm install @intent-driven-interface/frontend @intent-driven-interface/backend react@^19.2.4
```

_Your app owns authentication, storage, domain data, and the React UI. IDI manages the active conversation in the browser, streams model responses, and lets the model choose from the components your app registers._

### 1. Define components

**Your coding agent can build and maintain IDI components for you.** [Add the IDI skills](#add-skills-to-your-coding-agent), then tell your agent what users should be able to see or do.

Say a user asks, “Show my expenses for April 2026.” The model can pick the `expenses` component and supply `{ month: '2026-04' }`. A component is everything IDI needs to open it. Start with its definition: a server-safe module that both the server and the React client can import. Keep React code, credentials, and server-only dependencies out of this module.

```ts
// expenses.component.ts
import {
  defineComponent,
  schema,
} from '@intent-driven-interface/backend/component-definitions';

export const expensesDefinition = defineComponent({
  title: 'Show expenses',
  description: 'Show expenses for the requested month.',
  schema: {
    input: schema.object({
      month: schema
        .string()
        .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
        .describe('Month in YYYY-MM format'),
    }),
  },
});
```

`title` and `description` tell the model when to open the component. `schema.input` tells it what to pass. Omit it when the component takes no arguments. Add `schema.output` if the component produces a result. The `schema` import re-exports [Zod](https://zod.dev). Keep fields required for strict tool inputs; use `.nullable()` when a value can be unset rather than making it optional or giving it a default. Add `schema.inputExamples` if a valid input would be hard to guess.

Collect your definitions in an object keyed by component ID. Keep each ID stable: [saved messages](docs/chat-history-and-pins.md#resume-a-chat) and [pins](docs/chat-history-and-pins.md#pin-a-component) use it to find the component, so you can change the display title without renaming the key.

```ts
// component-definitions.ts
import type { ComponentDefinitions } from '@intent-driven-interface/backend/component-definitions';
import { expensesDefinition } from './expenses.component';
import { accountBalancesDefinition } from './account-balances.component';
import { upcomingBillsDefinition } from './upcoming-bills.component';

export const componentDefinitions = {
  expenses: expensesDefinition,
  accountBalances: accountBalancesDefinition,
  upcomingBills: upcomingBillsDefinition,
} satisfies ComponentDefinitions;
```

### 2. Create a server endpoint

Configure an `IDIAgent` with the shared `componentDefinitions` and your model. The server builds the model’s component tools from these definitions; the browser sends messages, not definitions.

```ts
import { IDIAgent, gateway } from '@intent-driven-interface/backend';
import { getUserFromRequest } from './auth';
import { componentDefinitions } from './component-definitions';
import { messagesTable } from './db';

const agent = new IDIAgent({
  componentDefinitions,
  model: gateway('openai/gpt-oss-20b'),
  providerOptions: { gateway: { order: ['groq'], sort: 'ttft' } },
  instructions: 'Be a kind, quick-witted guide. Help first, joke when it fits.',
});

export async function POST(request: Request): Promise<Response> {
  const user = await getUserFromRequest(request);
  if (!user) return new Response(null, { status: 401 });

  return agent.handleChatRequest(request, {
    onMessageUpdate: (message) => messagesTable.upsert(user.id, message),
  });
}
```

#### Choose a `model`

IDI requires an [AI SDK](https://ai-sdk.dev) model. The example uses [Vercel AI Gateway](https://vercel.com/ai-gateway). To run it, [create a Gateway API key](https://vercel.com/docs/ai-gateway/authentication-and-byok/api-keys) and set `AI_GATEWAY_API_KEY` on your server.

**IDI doesn’t need a frontier model.** Its main job is to pick a component from the list your app registers and fill in its inputs, not build a UI from scratch. Prefer a small, fast model that makes reliable tool calls and keeps replies brief. [`gpt-oss-20b`](https://vercel.com/ai-gateway/models/openai/gpt-oss-20b) is our top pick for this job: it’s fast, inexpensive and well suited to a focused task. It’s open-weight: you can self-host it, or you can run it locally on a midrange machine with about 16 GB of memory available to the model.

For `gpt-oss-20b` on Vercel AI Gateway, we recommend the routing options shown above: prefer Groq and sort by time to first token (`ttft`).

To use a different provider or a model you host yourself, pass its AI SDK model instance as `model`. Set optional generation settings such as `temperature`, `reasoning`, `maxOutputTokens`, and `providerOptions` alongside `model`. The default context budget is 16,384 tokens; set `modelContextWindowTokens` to match your deployment. See [request and context limits](docs/http-api.md#request-and-context-limits).

#### Customize the assistant with `instructions`

Add `instructions` to give the assistant a voice or app-specific guidance. IDI appends them to its built-in instructions.

#### Save chat history with `onMessageUpdate`

Before calling the model, IDI calls `onMessageUpdate` for the last submitted message if it’s a complete user message. After a successful stream, it calls the callback for the complete assistant message. It also calls the callback for browser-reported component opens, edits, and closes, without running the model. Each call provides the complete message, including its ISO 8601 creation time at `message.metadata.timestamp`.

Use the message ID to insert or update the record in your app’s storage, and preserve `message.metadata.timestamp` when restoring saved messages as `initialMessages`. For an ephemeral chat, omit the callback; IDI does not save messages itself.

### 3. Register component graphics

Use `defineComponentGraphic` with the definition’s type to define what the component shows while open and after it closes.

```tsx
// expenses.graphic.tsx
import { defineComponentGraphic } from '@intent-driven-interface/frontend';
import { ExpenseList } from './expense-list';
import type { expensesDefinition } from './expenses.component';

export const expensesGraphic = defineComponentGraphic<
  typeof expensesDefinition
>({
  open: ({ componentInput }) => (
    <section>
      <h2>Expenses for {componentInput.month}</h2>
      <ExpenseList month={componentInput.month} />
    </section>
  ),
  closed: ({ componentInput }) => (
    <span>Expenses: {componentInput.month}</span>
  ),
});
```

While the component is open, `open` uses your app’s `ExpenseList` to show individual expenses for the selected month. After the component closes, `closed` shows the selected month in the conversation. It receives the input and, if the definition declares `schema.output`, the final output, so it can show the result too.

Register each graphic under the same ID as its definition. `ComponentGraphicsFor<typeof componentDefinitions>` checks the matching keys and types.

```ts
// component-graphics.ts
import type { ComponentGraphicsFor } from '@intent-driven-interface/frontend';
import type { componentDefinitions } from './component-definitions';
import { expensesGraphic } from './expenses.graphic';
import { accountBalancesGraphic } from './account-balances.graphic';
import { upcomingBillsGraphic } from './upcoming-bills.graphic';

export const componentGraphics = {
  expenses: expensesGraphic,
  accountBalances: accountBalancesGraphic,
  upcomingBills: upcomingBillsGraphic,
} satisfies ComponentGraphicsFor<typeof componentDefinitions>;
```

### 4. Connect and render the conversation

Call `useIDI` inside your chat UI. It returns `messages` to render, `sendMessage` to send the user’s input, and `status` to track the response.

- Set `backend.url` to your `POST` endpoint (`/api/idi` in this example).
- Pass the shared `componentDefinitions` and the matching `componentGraphics` to `useIDI`.
- Render `part.graphic.open` when `part.isOpen` is `true` and `part.graphic.closed` otherwise.
- Show a loading indicator while waiting for the reply (`submitted`) or receiving it (`streaming`).

```tsx
'use client';

import { useIDI, type IDIChatMessage } from '@intent-driven-interface/frontend';
import { componentDefinitions } from './component-definitions';
import { componentGraphics } from './component-graphics';

export function Chat({
  initialMessages,
}: {
  initialMessages?: IDIChatMessage[];
}) {
  const { messages, sendMessage, status, error } = useIDI({
    componentDefinitions,
    componentGraphics,
    backend: { url: '/api/idi' },
    initialMessages,
  });

  return (
    <>
      <ul>
        {messages.map((message) => (
          <li
            key={message.id}
            className={message.role === 'user' ? 'right' : 'left'}
          >
            {message.parts.map((part, index) => {
              if (part.type === 'text') return part.text;
              if (part.type !== 'render-component') return null;

              // Component is open and interactive
              if (part.isOpen)
                return (
                  <part.graphic.open key={index} {...part.componentProps} />
                );

              return (
                <part.graphic.closed
                  key={index}
                  componentInput={part.componentInput}
                  componentOutput={part.componentOutput}
                />
              );
            })}
          </li>
        ))}
      </ul>

      {(status === 'submitted' || status === 'streaming') && (
        <p role="status">Responding…</p>
      )}
      {error && <p role="alert">The chat request failed.</p>}

      <form action={(data) => sendMessage(String(data.get('message')))}>
        <label>
          Message <input name="message" required />
        </label>
        <button type="submit">Send</button>
      </form>
    </>
  );
}
```

#### Reopen a component

To let users reopen a closed component, take `openComponent` from the same `useIDI` hook. Show this button beside the closed graphic. If [`openBy.user`](docs/follow-up-components.md#control-how-components-open) is `false`, show just the closed graphic.

```tsx
...

const { messages, sendMessage, status, openComponent } = useIDI({
  componentDefinitions,
  componentGraphics,
  backend: { url: '/api/idi' },
});

...

{part.openBy?.user !== false && (
  <button
    type="button"
    disabled={status === 'submitted' || status === 'streaming'}
    onClick={() => openComponent(part.componentId, part.componentInput)}
  >
    Reopen {part.title ?? part.componentId}
  </button>
)}

...
```

Reopening adds a new instance at the end of the chat without asking the model. The original closed graphic stays in place. If the user changed the month from April to May, the new instance starts with May as its initial input. No override or output carries over.

---

## Component lifecycle

1. **Open.** Only the last part of the latest message can remain open. The model can open a component by ending its reply with a call to it, or your app can open one directly with `openComponent`. IDI omits open graphics from the render parts while a reply is pending or streaming, or when their message still contains a streaming part. Render `part.graphic.open` when `part.isOpen` is `true` and `part.graphic.closed` otherwise.
2. **Edit.** `setComponentInput` replaces the whole current input (`part.componentInput`) rather than merging fields. `part.componentInputInitial` keeps the original value. If the component defines `schema.output`, use `setComponentOutput` to edit the draft or `setComponentOutput(undefined)` to clear it. Both setters accept a value or an updater function; neither starts a model turn.
3. **Close.** Call `closeComponent()` to use the draft as the final result, or pass a new result with `closeComponent({ setComponentOutput: output })`. If the server doesn’t acknowledge the update, the promise rejects, the component stays open with its draft intact, and no follow-up turn starts.
4. **Show the closed graphic.** Pass the current input and optional final output to `graphic.closed`. `part.componentOutput` holds the validated draft while the component is open and the validated final output once it closes.

An explicit `closeComponent()` normally starts another model turn after acknowledgment, unless it [returns to the component that opened it](docs/follow-up-components.md#open-a-component-from-another-component). Sending a new message or opening another component also closes the current component and finalizes its draft output, but doesn’t request a separate follow-up. In the model’s context, the tool call keeps the original input, and the result contains `output` (the final outcome or `null`) plus the complete `inputOverride` if the input was edited. A result that triggers a turn also carries its [close timestamp](docs/http-api.md#message-timestamps). To close without a model turn, call `closeComponent({ agentFollowUp: false })`. This does not prevent returning to the caller.

---

## Guides and reference

- [Preview and test components](docs/component-previews.md) — Browse scenarios or try custom inputs inside your app’s chat without a model.
- [Glossary](docs/GLOSSARY.md) — Shared terms for code, documentation, and UI copy.
- [Chat history and pins](docs/chat-history-and-pins.md) — Save and resume conversations and let users pin components.
- [Follow-up components](docs/follow-up-components.md) — Chain components and control how they can open.
- [HTTP API](docs/http-api.md) — See what starts a reply, what saves a component change, and which errors the endpoint returns.

---

## Roadmap

1. **Context handling.** Design a context management system that selects relevant past messages and additional context from the host app, prioritizing what the model needs for each request within its context budget.
2. **Native offline mode.** Add built-in IDI support for running inference, accessing chat history, and managing pins entirely on-device after initial setup.
3. **Ready-to-use React components for IDI chat.** Ship animated transitions to compact cards, a virtualized chat history that preserves scroll position, and a sidebar for pins.
4. **Component migrations.** Version component input schemas so host apps can migrate saved inputs when reopening a component from chat history. Leave the original entry unchanged, and mark the component as unavailable if its inputs can’t be migrated.
5. **Component prefiltering.** Rank the components the host app makes available by relevance to the prompt and conversation context. Give the model a bounded shortlist of tools so IDI can support catalogs with thousands of components.
6. **Suggested follow-up messages.** Suggest what the user is most likely to say or ask next based on the conversation.

---

## License

[MIT](LICENSE)
