import {
  createLoggerForModule,
  getTraceContext,
} from '@futuristic.digital/logger';
import { type ToolSet } from 'ai';

import {
  hasStreamingParts,
  type IDIChatMessage,
  type IDIGenerationRequest,
} from '../api-contracts.js';
import { type ComponentSchemas } from '../component-schemas.js';
import {
  streamAgentTurn,
  type AgentGenerationSettings,
} from '../generation/agent-turn.stream.js';
import { buildComponentTools } from '../generation/component-schemas-to-tools.conversion.js';
import { defaultAgentSettings } from './default.instructions.js';

import { IDIRequestError } from './idi-request-error.js';
import { readIDIRequestBody } from './read-idi-request-body.js';

const logger = createLoggerForModule(import.meta.url);
const messageUpdateFailure = 'Message update failed';

/** Receives a complete message once per logical update rather than per token. */
export type OnMessageUpdate = (message: IDIChatMessage) => void | Promise<void>;

/** Host-supplied configuration for an IDI agent. */
export type IDIAgentOptions = AgentGenerationSettings & {
  /** Shared component schemas used to configure this agent's tools. */
  componentSchemas: ComponentSchemas;

  /** Appended to the shared base instructions from {@link defaultAgentSettings}. */
  instructions?: string;

  /** Check a validated generation request before persistence or model use. Throw IDIRequestError to reject it. */
  beforeGenerate?: (request: IDIGenerationRequest) => void | Promise<void>;
};

/** Host-supplied options scoped to a single chat request. */
export type IDIChatRequestOptions = {
  /** Return a promise to wait for a write, or schedule background work in the host and return void. */
  onMessageUpdate?: OnMessageUpdate;
};

/**
 * Configures and runs an IDI backend response generator.
 *
 * Each generation request runs one LLM turn (`streamText`). Tools are not
 * executed on the server; the client can send finalized component output in
 * a later generation request.
 *
 * Appends custom `instructions` to the shared base prompt so every agent keeps
 * the same tool-use rules.
 */
export class IDIAgent {
  private readonly generationSettings: AgentGenerationSettings;
  private readonly instructions: string;
  private readonly tools: ToolSet;
  private readonly beforeGenerate: IDIAgentOptions['beforeGenerate'];

  constructor({
    instructions: additionalInstructions,
    componentSchemas,
    beforeGenerate,
    ...generationSettings
  }: IDIAgentOptions) {
    this.generationSettings = generationSettings;
    this.beforeGenerate = beforeGenerate;

    this.tools = buildComponentTools(componentSchemas);

    const defaultInstructionsTrimmed = defaultAgentSettings.instructions
      .toString()
      .trim();
    const additionalInstructionsTrimmed = additionalInstructions
      ?.toString()
      .trim();
    this.instructions =
      defaultInstructionsTrimmed +
      (additionalInstructionsTrimmed ? '\n\n' : '') +
      (additionalInstructionsTrimmed ?? '');
  }

  /**
   * Reads and validates the incoming POST, then streams a reply or acknowledges a component update.
   * Failures before streaming are returned as JSON error responses.
   */
  public async handleChatRequest(
    request: Request,
    { onMessageUpdate }: IDIChatRequestOptions = {}
  ): Promise<Response> {
    const requestLogger = logger.child(getTraceContext());

    const publishUpdate = async (message: IDIChatMessage) => {
      try {
        await onMessageUpdate?.(message);
      } catch (error) {
        requestLogger.error(messageUpdateFailure, { error });
        // Do not disclose errors from the host's storage to chat clients.
        throw new IDIRequestError(500, messageUpdateFailure);
      }
    };

    try {
      const body = await readIDIRequestBody(request);
      if ('message' in body) {
        await publishUpdate(body.message);
        return new Response(null, { status: 204 });
      }
      await this.beforeGenerate?.(body);
      // Component continuations have already published their final assistant snapshot.
      const latest = body.messages.at(-1);
      requestLogger.info('Generating IDI response', {
        messageCount: body.messages.length,
      });
      return await streamAgentTurn(
        body,
        {
          ...this.generationSettings,
          instructions: this.instructions,
          tools: this.tools,
          abortSignal: request.signal,
        },
        onMessageUpdate ? publishUpdate : undefined,
        onMessageUpdate && latest?.role === 'user' && !hasStreamingParts(latest)
          ? () => publishUpdate(latest)
          : undefined
      );
    } catch (error) {
      if (error instanceof IDIRequestError) {
        requestLogger.warn('Chat request rejected', { status: error.status });
        return Response.json(
          { error: error.message },
          { status: error.status }
        );
      }
      requestLogger.error('Chat request failed', { error });
      return Response.json({ error: 'Chat request failed' }, { status: 500 });
    }
  }
}
