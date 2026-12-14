import type { TextUIPart } from 'ai';
import { expect, it, vi } from 'vitest';

import type { ComponentActionRuntime } from '../src/lifecycle/component-actions.js';
import { convertIDIChatMessagesToRenderMessages } from '../src/rendering/render-message.conversion.js';
import {
  componentId,
  componentDefinitions,
  componentToolType,
  componentGraphics,
  finalOutput,
  getComponent,
  initialInput,
  openComponentMessage,
  renderParts,
  toolCallId,
} from './use-idi-lifecycle.fixture.js';

const runtime: ComponentActionRuntime = {
  appendComponentMessage: vi.fn(),
  setMessages: vi.fn(),
  notifyMessageUpdate: vi.fn().mockResolvedValue(undefined),
  requestAgentFollowUp: vi.fn().mockResolvedValue(undefined),
  canInteract: () => true,
};

it('hides an open component when sibling text is still streaming after generation stops', () => {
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

it('passes a closed component only final output that matches its current output schema', () => {
  const renderClosedWithOutput = (output: unknown) => {
    const message = openComponentMessage();
    return getComponent(
      convertIDIChatMessagesToRenderMessages(
        [
          {
            ...message,
            parts: [
              {
                type: componentToolType,
                toolCallId,
                state: 'output-available',
                input: initialInput,
                output,
                toolMetadata: { closedAt: '2026-01-01T00:01:00.000Z' },
              },
            ],
          },
        ],
        componentDefinitions,
        componentGraphics,
        runtime,
        false
      )
    );
  };

  const closed = renderClosedWithOutput(finalOutput);
  expect(closed).toMatchObject({ isOpen: false, componentOutput: finalOutput });
  expect(closed.componentProps.componentOutput).toBeUndefined();
  expect(renderClosedWithOutput({ note: 42 }).componentOutput).toBeUndefined();
  expect(renderClosedWithOutput(null).componentOutput).toBeUndefined();
});
