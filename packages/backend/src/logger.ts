import { createLogger, getTraceContext } from '@futuristic.digital/logger';

const logger = createLogger({ name: '@intent-driven-interface/backend' });

export const getRequestLogger = () => logger.child(getTraceContext());
