import { idiRequestBodySchema, type IDIRequestBody } from '../api-contracts.js';
import {
  IDI_REQUEST_MAX_BYTES,
  IDI_REQUEST_SIZE_ERROR,
} from '../trim-messages-for-agent.js';
import { IDIRequestError } from './idi-request-error.js';

const invalidPayload = () => new IDIRequestError(400, 'Invalid payload');

/** Count actual streamed bytes before parsing, then validate the wire shape once. */
export async function readIDIRequestBody(
  request: Request
): Promise<IDIRequestBody> {
  if (!request.body || request.bodyUsed || request.body.locked)
    throw invalidPayload();
  const reader = request.body.getReader();
  let body: unknown;
  try {
    const decoder = new TextDecoder();
    let byteCount = 0;
    let json = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      byteCount += value.byteLength;
      if (byteCount > IDI_REQUEST_MAX_BYTES) {
        // A branched stream's cancellation can wait on another consumer.
        void reader.cancel().catch(() => undefined);
        throw new IDIRequestError(413, IDI_REQUEST_SIZE_ERROR);
      }
      json += decoder.decode(value, { stream: true });
    }
    body = JSON.parse(json + decoder.decode());
  } catch (error) {
    if (error instanceof IDIRequestError) throw error;
    throw invalidPayload();
  } finally {
    reader.releaseLock();
  }
  const parsed = await idiRequestBodySchema.safeParseAsync(body);
  if (!parsed.success) throw invalidPayload();
  return parsed.data;
}
