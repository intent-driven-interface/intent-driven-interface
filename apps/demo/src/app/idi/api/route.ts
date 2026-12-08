import { createTestEndpoint } from '@intent-driven-interface/testing';

export const runtime = 'nodejs';

export const POST = createTestEndpoint({ record: false }).handleRequest;
