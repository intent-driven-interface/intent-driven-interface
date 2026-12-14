import type { TextUIPart } from 'ai';
import { expect, it, vi } from 'vitest';

import type { ComponentActionRuntime } from '../src/lifecycle/component-actions.js';
import { convertIDIChatMessagesToRenderMessages } from '../src/rendering/render-message.conversion.js';
import {
  componentId,
  componentDefinitions,
  componentGraphics,
  getComponent,
  openComponentMessage,
  renderParts,
} from './use-idi-lifecycle.fixture.js';

it('hides a live component when sibling text is still streaming after generation stops', () => {
  const runtime: ComponentActionRuntime = {
    appendComponentMessage: vi.fn(),
    setMessages: vi.fn(),
    notifyMessageUpdate: vi.fn().mockResolvedValue(undefined),
    requestAgentFollowUp: vi.fn().mockResolvedValue(undefined),
    canInteract: () => true,
  };
  const message = openComponentMessage();
  const text: TextUIPart = {
    type: 'text',
    text: 'Here is the note editor.',
    state: 'streaming',
  };
  const renderWithText = (textPart: TextUIPart) =>
    convertIDIChatMessagesToRenderMessages(
      [{ ...message, parts: [textPart, ...message.parts] }],
      componentDefinitions,
      componentGraphics,
      runtime,
      false
    );

  expect(renderParts(renderWithText(text))).toEqual([text]);
  expect(
    getComponent(renderWithText({ ...text, state: 'done' }))
  ).toMatchObject({
    componentId,
    isOpen: true,
  });
});
