import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { it } from 'vitest';

const workspaceRoot = join(import.meta.dirname, '../..');

// Run after npm run build:packages; packing must not rebuild the artifacts.
it('loads and type-checks the packed frontend and backend from a standalone consumer', () => {
  const consumer = mkdtempSync(join(tmpdir(), 'idi-packed-consumer-'));
  const modules = join(consumer, 'node_modules');
  const run = (command, args, stdio = 'inherit') =>
    execFileSync(command, args, {
      cwd: consumer,
      encoding: 'utf8',
      stdio,
      timeout: 20_000,
    });

  try {
    const packedPackages = new Set();
    const dependencies = new Set(['@types/node', '@types/react']);
    for (const packageFolder of ['frontend', 'backend']) {
      const [{ name, filename }] = JSON.parse(
        run(
          'npm',
          [
            'pack',
            '--ignore-scripts',
            '--offline',
            '--json',
            '--cache',
            join(consumer, 'npm-cache'),
            '--pack-destination',
            consumer,
            join(workspaceRoot, 'packages', packageFolder),
          ],
          ['ignore', 'pipe', 'inherit']
        )
      );
      const destination = join(modules, name);
      mkdirSync(destination, { recursive: true });
      run('tar', ['-xzf', filename, '--strip-components=1', '-C', destination]);
      packedPackages.add(name);

      const manifest = JSON.parse(
        readFileSync(join(destination, 'package.json'), 'utf8')
      );
      for (const dependency of Object.keys({
        ...manifest.dependencies,
        ...manifest.peerDependencies,
      })) {
        dependencies.add(dependency);
      }
    }

    // Link individual dependencies, not the workspace node_modules or its IDI packages.
    for (const dependency of dependencies) {
      if (packedPackages.has(dependency)) continue;
      const destination = join(modules, dependency);
      mkdirSync(dirname(destination), { recursive: true });
      symlinkSync(
        join(workspaceRoot, 'node_modules', dependency),
        destination,
        'junction'
      );
    }

    const consumerModule = 'packed-consumer';
    const consumerSource = `${consumerModule}.mts`;
    copyFileSync(
      join(import.meta.dirname, 'fixtures', consumerSource),
      join(consumer, consumerSource)
    );

    run(process.execPath, [
      join(workspaceRoot, 'node_modules', 'typescript', 'bin', 'tsc'),
      '--strict',
      '--module',
      'nodenext',
      consumerSource,
    ]);
    run(process.execPath, [`${consumerModule}.mjs`]);
  } finally {
    rmSync(consumer, { recursive: true, force: true });
  }
}, 30_000);
