
import {
  createUIMessageStreamResponse,
  generateId,
  streamText,
  toUIMessageStream,
  type LanguageModel,
  type ToolSet,
} from 'ai';

import {
  hasStreamingParts,
  type IDIChatMessage,
  type IDIGenerationRequest,
} from '../api-contracts.js';
import { IDIRequestError } from '../agent/idi-request-error.js';
import { getRequestLogger } from '../logger.js';
import { fitModelContext } from './model-context.fitting.js';

export type AgentGenerationSettings = Pick<
  Parameters<typeof streamText>[0],
  'providerOptions' | 'reasoning' | 'temperature' | 'maxOutputTokens'
> & {
  /** AI SDK model instance configured by the host. */
  model: Extract<LanguageModel, object>;

  /**
   * The selected model's total context window (input and output), in tokens.
   * Defaults to a 16,384-token budget; set this lower for smaller models.
   * Fitting reserves `maxOutputTokens` (default: a quarter of the budget,
   * up to 4,096) plus 5% of the window (at least 256 tokens).
   * This is a text/JSON estimate, not model tokenization.
   */
  modelContextWindowTokens?: number;
};

/**
 * Streams a single model turn; component tools are completed by the client.
 * `beforeStream` runs only after context fitting succeeds.
 */
export async function streamAgentTurn(
  { messages }: IDIGenerationRequest,
  {
    tools,
    modelContextWindowTokens,
    maxOutputTokens,
    ...settings
  }: AgentGenerationSettings & {
    instructions: string;
    tools: ToolSet;
    abortSignal: AbortSignal;
  },
  publishAssistantMessage?: (message: IDIChatMessage) => Promise<void>,
  beforeStream?: () => Promise<void>
): Promise<Response> {
  const fittedContext = await fitModelContext(messages, {
    instructions: settings.instructions,
    tools,
    modelContextWindowTokens,
    maxOutputTokens,
  });
  if ('error' in fittedContext) {
    throw new IDIRequestError(413, fittedContext.error);
  }

  await beforeStream?.();

  // Measure model latency only, excluding context fitting and the host's write.
  const requestLogger = getRequestLogger();
  let firstOutputMs: number | null = null;
  const startedAt = performance.now();
  const elapsedMs = () => Math.round(performance.now() - startedAt);
  const stream = streamText({
    ...settings,
    messages: fittedContext.modelMessages,
    maxOutputTokens: fittedContext.maxOutputTokens,
    tools,
    onChunk: ({ chunk }) => {
      if (
        firstOutputMs === null &&
        ((chunk.type === 'text-delta' && chunk.text.length > 0) ||
          (chunk.type === 'reasoning-delta' && chunk.text.length > 0) ||
          chunk.type === 'tool-input-start' ||
          (chunk.type === 'tool-input-delta' && chunk.delta.length > 0) ||
          chunk.type === 'tool-call')
      ) {
        firstOutputMs = elapsedMs();
      }
      if (chunk.type === 'finish' || chunk.type === 'abort') {
        requestLogger.info('IDI model turn ended', {
          finishReason:
            chunk.type === 'finish' ? chunk.finishReason : 'aborted',
          firstOutputMs,
          totalMs: elapsedMs(),
        });
      }
    },
    onStepError: () => {
      requestLogger.warn('IDI model turn failed', {
        firstOutputMs,
        totalMs: elapsedMs(),
      });
    },
  });

  const lastMessage = messages.at(-1);
  const uiMessageStream = toUIMessageStream({
    stream: stream.stream,
    tools,
    redactToolErrors: true,
    // A continuation keeps the original assistant ID and creation time.
    originalMessages: messages,
    generateMessageId: generateId,
    messageMetadata: ({ part }) => {
      if (part.type !== 'start') return undefined;
      return {
        timestamp:
          lastMessage?.role === 'assistant'
            ? lastMessage.metadata.timestamp
            : new Date().toISOString(),
      };
    },
    // Without a callback the SDK need not reconstruct the message on the server.
    onEnd: publishAssistantMessage
      ? async (event) => {
          if (
            event.outcome.status === 'completed' &&
            !event.isAborted &&
            !event.isCancelled &&
            event.finishReason !== undefined &&
            event.finishReason !== 'error' &&
            event.finishReason !== 'interrupted' &&
            !hasStreamingParts(event.responseMessage)
          ) {
            await publishAssistantMessage(event.responseMessage);
          }
        }
      : undefined,
  });

  return createUIMessageStreamResponse({ stream: uiMessageStream });
}
