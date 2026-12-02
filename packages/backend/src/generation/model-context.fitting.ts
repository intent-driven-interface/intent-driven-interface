import { asSchema, type ModelMessage, type ToolSet } from 'ai';

import { type IDIChatMessage } from '../api-contracts.js';
import {
  recentExchanges,
  trimMessagesForAgent,
} from '../trim-messages-for-agent.js';
import { convertIDIChatMessagesToModelMessages } from './model-message.conversion.js';

const DEFAULT_CONTEXT_WINDOW_TOKENS = 16_384;
const MAX_DEFAULT_OUTPUT_TOKENS = 4_096;
const MIN_CONTEXT_MARGIN_TOKENS = 256;
const CONTEXT_MARGIN_RATIO = 0.05;
const utf8Encoder = new TextEncoder();

const estimateTokens = (value: object): number =>
  Math.ceil(utf8Encoder.encode(JSON.stringify(value)).byteLength / 3);

function getModelToolDefinitions(tools: ToolSet) {
  // Match the SDK's model-facing definitions, not the UI titles, validators, or output schemas.
  return Promise.all(
    Object.entries(tools).map(async ([name, tool]) => {
      if (tool.type === 'provider') {
        return { type: 'provider', name, id: tool.id, args: tool.args };
      }
      return {
        type: 'function',
        name,
        description:
          typeof tool.description === 'string' ? tool.description : undefined,
        inputSchema: await asSchema(tool.inputSchema).jsonSchema,
        inputExamples: tool.inputExamples,
        providerOptions: tool.providerOptions,
        strict: tool.strict,
      };
    })
  );
}

/** Fit complete exchanges based on their model projection, not their UI metadata. */
export async function fitModelContext(
  messages: IDIChatMessage[],
  {
    instructions,
    tools,
    modelContextWindowTokens = DEFAULT_CONTEXT_WINDOW_TOKENS,
    maxOutputTokens = Math.max(
      1,
      Math.min(
        MAX_DEFAULT_OUTPUT_TOKENS,
        Math.floor(modelContextWindowTokens / 4)
      )
    ),
  }: {
    instructions: string;
    tools: ToolSet;
    modelContextWindowTokens?: number;
    maxOutputTokens?: number;
  }
): Promise<
  { modelMessages: ModelMessage[]; maxOutputTokens: number } | { error: string }
> {
  if (
    !Number.isSafeInteger(modelContextWindowTokens) ||
    modelContextWindowTokens < 1
  ) {
    throw new RangeError(
      'modelContextWindowTokens must be a positive safe integer'
    );
  }
  if (!Number.isSafeInteger(maxOutputTokens) || maxOutputTokens < 1) {
    throw new RangeError('maxOutputTokens must be a positive safe integer');
  }
  const margin = Math.max(
    MIN_CONTEXT_MARGIN_TOKENS,
    Math.ceil(modelContextWindowTokens * CONTEXT_MARGIN_RATIO)
  );
  let remainingTokens =
    modelContextWindowTokens -
    maxOutputTokens -
    margin -
    estimateTokens({
      instructions,
      tools: await getModelToolDefinitions(tools),
    });

  let recentMessages: IDIChatMessage[];
  try {
    recentMessages = trimMessagesForAgent(messages);
  } catch (error) {
    if (error instanceof RangeError) return { error: error.message };
    throw error;
  }

  const selected: ModelMessage[][] = [];
  for (const { start, end } of recentExchanges(recentMessages)) {
    const exchange = await convertIDIChatMessagesToModelMessages(
      recentMessages.slice(start, end),
      end === recentMessages.length
    );
    remainingTokens -= estimateTokens(exchange);
    if (remainingTokens < 0) break;
    selected.push(exchange);
  }
  if (!selected.length) {
    return {
      error:
        'The current exchange, instructions, and tools exceed the model context budget.',
    };
  }
  return { modelMessages: selected.reverse().flat(), maxOutputTokens };
}
