import { join } from 'node:path';
import { createPackedConsumer } from 'packed-consumer';
import { it } from 'vitest';

it('type-checks and runs the published package in a standalone consumer', () => {
  const consumer = createPackedConsumer({
    packages: ['testing', 'frontend', 'backend'],
    extraDependencies: ['@types/node', '@types/react'],
  });
  try {
    consumer.typeCheckAndRun(
      join(import.meta.dirname, 'fixtures', 'packed-consumer.mts')
    );
  } finally {
    consumer.dispose();
  }
}, 60_000);
