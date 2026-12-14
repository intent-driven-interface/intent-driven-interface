# Chat history and pins

Your app owns storage for chat messages and pins. If you haven’t connected your chat yet, start with [Set up IDI](../README.md#set-up-idi).

## Save a message

Use the server-side [`onMessageUpdate` callback](../README.md#save-chat-history-with-onmessageupdate) to save the complete `IDIChatMessage`, including its original ISO 8601 creation time at `message.metadata.timestamp`. Insert or update by message ID so editing or closing a component updates the existing message instead of creating a duplicate.

Return the database write promise from `onMessageUpdate` if IDI should wait for storage. This makes a new user message wait for its write before generation starts, and a component update wait for its write before the endpoint acknowledges it.

If you schedule a background write instead, the endpoint can acknowledge an update before it’s stored. Use `waitUntil` or your runtime’s equivalent to keep the write running after the request ends; in this case a later write failure won’t reach the chat.

## Resume a chat

On page load, read the messages [saved by the server endpoint](../README.md#save-chat-history-with-onmessageupdate) in chronological order. Validate them with `idiMessagesSchema.safeParseAsync` and pass them to the [chat component](../README.md#4-connect-and-render-the-conversation) as `initialMessages`.

```tsx
import { eq } from 'drizzle-orm';
import { idiMessagesSchema } from '@intent-driven-interface/backend/api-contracts';
import { Chat } from './chat';
import { db } from './db';
import { chatMessages } from './db/schema';

export async function SavedChat({ userId }: { userId: string }) {
  const rows = await db
    .select({ message: chatMessages.message })
    .from(chatMessages)
    .where(eq(chatMessages.userId, userId))
    .orderBy(chatMessages.sequence);

  const history = await idiMessagesSchema.safeParseAsync(
    rows.map(({ message }) => message)
  );
  if (!history.success) throw new Error('Could not load saved chat messages');

  return <Chat initialMessages={history.data} />;
}
```

With no saved messages, the chat starts empty. To supply a welcome message, use `defineInitialMessages` from `@intent-driven-interface/frontend`. `useIDI` reads `initialMessages` when it creates the chat; changing those messages alone does not replace the current conversation. To load a different chat, remount the chat component or change the `id` passed to `useIDI` along with `initialMessages`. This `id` is client-side only; the host still decides how requests identify the chat on the server.

## Pin a component

A pin lets users reopen a component without having to find the original message in chat history or ask the agent again to open it.

### Pin from the chat

To pin a chat component, save `part.componentId` and the current input (`part.componentInput`). Don’t offer pinning for components with `openBy: { user: false }`.

```ts
// save-pin.ts
'use server';

import { getCurrentUser } from './auth';
import { db } from './db';
import { chatPins } from './db/schema';
import {
  canUserOpenComponent,
  getComponentInputSchema,
  type ComponentDefinitions,
} from '@intent-driven-interface/backend/component-definitions';
import { componentDefinitions } from './component-definitions';

const definitions: ComponentDefinitions = componentDefinitions;

export async function savePin(
  componentId: string,
  input: unknown
): Promise<void> {
  const user = await getCurrentUser(); // Read the signed-in user from the server session.
  if (!user) throw new Error('Sign in to save a pin');

  const component = Object.hasOwn(definitions, componentId)
    ? definitions[componentId]
    : undefined;
  if (!component || !canUserOpenComponent(component))
    throw new Error('Component cannot be pinned');
  const parsed = getComponentInputSchema(component).safeParse(input);
  if (!parsed.success) throw new Error('Invalid pin input');

  await db
    .insert(chatPins)
    .values({ userId: user.id, componentId, input: parsed.data });
}
```

Call `renderPinButton(part)` next to the component’s open or closed graphic.

```tsx
function renderPinButton(part: {
  componentId: string;
  componentInput: object;
  openBy?: { user?: boolean };
}) {
  if (part.openBy?.user === false) return null;

  return (
    <form action={() => savePin(part.componentId, part.componentInput)}>
      <button type="submit">Pin</button>
    </form>
  );
}
```

### Show and reopen pins

To reopen a pin, narrow the stored ID to a supported component, check that users can still open it, and validate its saved input. Then call `openComponent` from `useIDI` to open a new instance without calling the model. This example uses the `expenses` component from the setup guide; use one branch per supported ID to keep each closed graphic paired with its input type.

```tsx
import {
  canUserOpenComponent,
  getComponentInputSchema,
} from '@intent-driven-interface/backend/component-definitions';

const pins = usePins();

const pinsList = (
  <ul>
    {pins.map(({ id, componentId, input }) => {
      if (componentId !== 'expenses') return null;
      const componentDefinition = componentDefinitions[componentId];
      if (!canUserOpenComponent(componentDefinition)) return null;
      const savedInput =
        getComponentInputSchema(componentDefinition).safeParse(input);
      if (!savedInput.success) {
        console.error(`Saved input is invalid for ${componentId}.`);
        return null;
      }

      const Closed = componentGraphics[componentId].closed;
      return (
        <li key={id}>
          <Closed componentInput={savedInput.data} />
          <button
            type="button"
            onClick={() => openComponent(componentId, savedInput.data)}
          >
            Reopen
          </button>
        </li>
      );
    })}
  </ul>
);
```
