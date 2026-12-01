/** An expected pre-stream failure. Its message is safe to return to the client. */
export class IDIRequestError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
    if (!Number.isInteger(status) || status < 400 || status > 599) {
      throw new RangeError('IDIRequestError requires a 4xx or 5xx HTTP status');
    }
    this.name = 'IDIRequestError';
  }
}
