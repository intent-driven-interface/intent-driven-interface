import {
  idiRequestBodySchema,
  type IDIChatMessage,
  type IDIRequestBody,
  type IDIGenerationRequest,
} from '@intent-driven-interface/backend/api-contracts';
import {
  IDI_REQUEST_MAX_BYTES,
  IDI_REQUEST_SIZE_ERROR,
} from '@intent-driven-interface/backend/trim-messages-for-agent';
import {
  createUIMessageStream,
  createUIMessageStreamResponse,
  generateId,
} from 'ai';

type MessageUpdate = Extract<IDIRequestBody, { message: unknown }>;

const testEndpointOrigin = 'http://idi.test';
const requestTooLarge = new Error(IDI_REQUEST_SIZE_ERROR);
const previewReplyText =
  'This is a fixed preview reply. Previews don’t send messages to a real model.';

/** Answer a generation request with a fixed assistant message instead of a model turn. */
function createPreviewReply(): Response {
  const textId = generateId();
  const stream = createUIMessageStream<IDIChatMessage>({
    execute({ writer }) {
      writer.write({
        type: 'start',
        messageId: generateId(),
        messageMetadata: { timestamp: new Date().toISOString() },
      });
      writer.write({ type: 'text-start', id: textId });
      writer.write({ type: 'text-delta', id: textId, delta: previewReplyText });
      writer.write({ type: 'text-end', id: textId });
      writer.write({ type: 'finish', finishReason: 'stop' });
    },
  });
  return createUIMessageStreamResponse({ stream });
}

export type TestEndpointOptions = {
  /** Target for the in-memory fetch adapter; relative URLs are supported. */
  url?: string;
  /** Keep a log of validated requests, including updates whose acknowledgement fails. Defaults to true. */
  record?: boolean;
};

export type TestEndpoint = {
  /** The configured URL, as given; pass it to the chat's `backend`. */
  url: string;
  /** Route handler for a host app, e.g. a Next.js `POST` export. */
  handleRequest: (request: Request) => Promise<Response>;
  /** In-memory `fetch` for tests; throws for any URL other than `url`. */
  fetch: typeof globalThis.fetch;
  /** Validated `{ message }` bodies in arrival order; empty when `record` is false. */
  messageUpdates: readonly MessageUpdate[];
  /** Validated `{ messages }` bodies in arrival order; empty when `record` is false. */
  generationRequests: readonly IDIGenerationRequest[];
  /** Queue a 500 acknowledgement for the next valid component update. Calls accumulate. */
  failNextMessageUpdate: () => void;
};

async function readRequestJson(request: Request): Promise<unknown> {
  let receivedBytes = 0;
  const limitedBody = request.body?.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        receivedBytes += chunk.byteLength;
        if (receivedBytes > IDI_REQUEST_MAX_BYTES) throw requestTooLarge;
        controller.enqueue(chunk);
      },
    })
  );
  return new Response(limitedBody).json();
}

/** Accept component updates and answer model requests with a fixed preview reply, without forwarding traffic. */
export function createTestEndpoint({
  record = true,
  url = '/api/idi',
}: TestEndpointOptions = {}): TestEndpoint {
  const targetUrl = new URL(url, testEndpointOrigin);
  const messageUpdates: MessageUpdate[] = [];
  const generationRequests: IDIGenerationRequest[] = [];
  let failedAcknowledgements = 0;

  const handleRequest = async (request: Request): Promise<Response> => {
    if (request.method !== 'POST') {
      return Response.json(
        { error: 'Method not allowed' },
        { status: 405, headers: { Allow: 'POST' } }
      );
    }

    let body: unknown;
    try {
      body = await readRequestJson(request);
    } catch (error) {
      return error === requestTooLarge
        ? Response.json({ error: IDI_REQUEST_SIZE_ERROR }, { status: 413 })
        : Response.json({ error: 'Invalid payload' }, { status: 400 });
    }

    const parsed = await idiRequestBodySchema.safeParseAsync(body);
    if (!parsed.success) {
      return Response.json({ error: 'Invalid payload' }, { status: 400 });
    }

    if ('message' in parsed.data) {
      if (record) messageUpdates.push(parsed.data);
      if (failedAcknowledgements > 0) {
        failedAcknowledgements--;
        return Response.json(
          { error: 'Message update failed' },
          { status: 500 }
        );
      }
      return new Response(null, { status: 204 });
    }

    if (record) generationRequests.push(parsed.data);
    return createPreviewReply();
  };

  return {
    url,
    handleRequest,
    async fetch(input, init) {
      const target =
        typeof input === 'string' ? new URL(input, testEndpointOrigin) : input;
      const request = new Request(target, init);
      if (request.url !== targetUrl.href)
        throw new Error(`Unexpected request to ${request.url}`);
      return handleRequest(request);
    },
    messageUpdates,
    generationRequests,
    failNextMessageUpdate() {
      failedAcknowledgements++;
    },
  };
}
