export const logger = {
  error(message: string, ...details: unknown[]): void {
    console.error(`[@intent-driven-interface/frontend] ${message}`, ...details);
  },
};
