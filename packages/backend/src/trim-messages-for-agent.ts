import { type UIMessage } from 'ai';

export const AGENT_CONTEXT_MAX_MESSAGES = 40;
const REQUEST_MAX_KIB = 256;
export const IDI_REQUEST_MAX_BYTES = REQUEST_MAX_KIB * 1024;
export const IDI_REQUEST_SIZE_ERROR = `Chat request exceeds ${REQUEST_MAX_KIB} KiB. Shorten the message or component data.`;

const encoder = new TextEncoder();
// UTF-16 length is a lower bound: avoid encoding a string already over the limit.
const cappedByteLength = (json: string) =>
  json.length > IDI_REQUEST_MAX_BYTES
    ? IDI_REQUEST_MAX_BYTES + 1
    : encoder.encode(json).byteLength;
const emptyRequestBytes = JSON.stringify({ messages: [] }).length;
type MessageWithRole = Pick<UIMessage, 'role'>;

/** A generation exchange starts at a user message and includes its assistant continuations. */
export function* recentExchanges<M extends MessageWithRole>(messages: M[]) {
  let end = messages.length;
  while (end > 0) {
    let start = end - 1;
    while (start > 0 && messages[start]?.role !== 'user') start--;
    yield { start, end };
    end = start;
  }
}

/** Keep the newest whole exchanges within both POST limits, without changing chat history.
 * Throws RangeError if the current exchange alone exceeds either limit.
 */
export function trimMessagesForAgent<M extends MessageWithRole>(
  messages: M[]
): M[] {
  let first = messages.length;
  let bytes = emptyRequestBytes;
  for (const { start, end } of recentExchanges(messages)) {
    if (messages.length - start > AGENT_CONTEXT_MAX_MESSAGES) {
      if (first === messages.length) {
        throw new RangeError(
          `The current exchange exceeds ${AGENT_CONTEXT_MAX_MESSAGES} messages.`
        );
      }
      break;
    }
    for (let i = end - 1; i >= start; i--) {
      const json = JSON.stringify(messages[i]);
      bytes += cappedByteLength(json);
      if (i < messages.length - 1) bytes++; // JSON array separator
      if (bytes > IDI_REQUEST_MAX_BYTES) break;
    }
    if (bytes > IDI_REQUEST_MAX_BYTES) {
      if (first === messages.length)
        throw new RangeError(IDI_REQUEST_SIZE_ERROR);
      break;
    }
    first = start;
  }
  return first === 0 ? messages : messages.slice(first);
}

/** Check the serialized update before handing it to fetch. */
export function assertRequestSize(json: string): void {
  if (cappedByteLength(json) > IDI_REQUEST_MAX_BYTES) {
    throw new RangeError(IDI_REQUEST_SIZE_ERROR);
  }
}
