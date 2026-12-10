/**
 * Installs workspace packages from their `npm pack` tarballs into a temporary
 * consumer project, so tests see exactly the files and manifests npm publishes.
 * Run after `npm run build:packages`; packing skips lifecycle scripts and does
 * not rebuild `dist/`.
 */
import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative } from 'node:path';
import process from 'node:process';

const workspaceRoot = join(import.meta.dirname, '../..');
const workspaceModules = join(workspaceRoot, 'node_modules');
const commandTimeout = 20_000;

/**
 * @typedef {object} PackageManifest
 * @property {string | Record<string, string>} [bin]
 * @property {Record<string, string>} [dependencies]
 * @property {Record<string, string>} [peerDependencies]
 * @property {Record<string, { optional?: boolean }>} [peerDependenciesMeta]
 */

/**
 * @param {string} path
 * @returns {PackageManifest}
 */
function readManifest(path) {
  return JSON.parse(readFileSync(join(path, 'package.json'), 'utf8'));
}

/** Workspace packages are symlinked into the root node_modules from the repository. */
function isWorkspacePackage(/** @type {string} */ name) {
  const location = relative(
    workspaceRoot,
    realpathSync(join(workspaceModules, name))
  );
  return !location.startsWith('node_modules');
}

/**
 * @typedef {object} PackedConsumer
 * @property {string} directory Consumer project directory containing `package.json` and `node_modules`.
 * @property {(command: string, args: string[]) => string} run Runs a command in the consumer and returns its stdout; throws on a non-zero exit.
 * @property {(fixturePath: string) => void} typeCheckAndRun Copies a `.mts` fixture into the consumer, compiles it with `tsc --strict`, and runs the output with Node.
 * @property {() => void} dispose Removes the consumer directory.
 */

/**
 * @param {object} options
 * @param {string[]} options.packages Folder names under `packages/` to pack and install.
 * @param {string[]} [options.extraDependencies] Workspace `node_modules` entries the consumer's own code needs, such as type packages for fixtures.
 * @returns {PackedConsumer}
 */
export function createPackedConsumer({ packages, extraDependencies = [] }) {
  const directory = mkdtempSync(join(tmpdir(), 'idi-packed-consumer-'));
  const modules = join(directory, 'node_modules');
  /** @type {PackedConsumer['run']} */
  const run = (command, args) =>
    execFileSync(command, args, {
      cwd: directory,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'inherit'],
      timeout: commandTimeout,
    });
  /** Shows output directly, because tsc reports type errors on stdout. */
  const runWithOutput = (/** @type {string[]} */ args) =>
    execFileSync(process.execPath, args, {
      cwd: directory,
      stdio: 'inherit',
      timeout: commandTimeout,
    });
  const dispose = () => rmSync(directory, { recursive: true, force: true });

  try {
    writeFileSync(join(directory, 'package.json'), '{"private":true}\n');

    /** @type {Map<string, PackageManifest>} */
    const packedManifests = new Map();
    for (const packageFolder of packages) {
      const [{ name, filename }] = JSON.parse(
        run('npm', [
          'pack',
          '--ignore-scripts',
          '--offline',
          '--json',
          '--cache',
          join(directory, 'npm-cache'),
          '--pack-destination',
          directory,
          join(workspaceRoot, 'packages', packageFolder),
        ])
      );
      const destination = join(modules, name);
      mkdirSync(destination, { recursive: true });
      run('tar', ['-xzf', filename, '--strip-components=1', '-C', destination]);
      packedManifests.set(name, readManifest(destination));
    }

    const dependencies = new Set(extraDependencies);
    for (const [name, manifest] of packedManifests) {
      const optionalPeers = manifest.peerDependenciesMeta ?? {};
      for (const dependency of Object.keys({
        ...manifest.dependencies,
        ...manifest.peerDependencies,
      })) {
        if (packedManifests.has(dependency)) continue;
        // Never resolve a sibling package from the workspace sources.
        if (isWorkspacePackage(dependency)) {
          if (optionalPeers[dependency]?.optional) continue;
          throw new Error(`${name} requires ${dependency}; pack it too.`);
        }
        dependencies.add(dependency);
      }
    }

    // Link individual dependencies, not the whole workspace node_modules, so a
    // dependency missing from a manifest still fails to resolve.
    for (const dependency of dependencies) {
      const destination = join(modules, dependency);
      mkdirSync(dirname(destination), { recursive: true });
      symlinkSync(join(workspaceModules, dependency), destination, 'junction');
    }

    const binDirectory = join(modules, '.bin');
    for (const [name, manifest] of packedManifests) {
      const bins =
        typeof manifest.bin === 'string'
          ? { [basename(name)]: manifest.bin }
          : (manifest.bin ?? {});
      for (const [command, path] of Object.entries(bins)) {
        mkdirSync(binDirectory, { recursive: true });
        symlinkSync(join('..', name, path), join(binDirectory, command));
      }
    }
  } catch (error) {
    dispose();
    throw error;
  }

  return {
    directory,
    run,
    typeCheckAndRun(fixturePath) {
      const source = basename(fixturePath);
      copyFileSync(fixturePath, join(directory, source));
      runWithOutput([
        join(workspaceModules, 'typescript', 'bin', 'tsc'),
        '--strict',
        '--module',
        'nodenext',
        source,
      ]);
      runWithOutput([source.replace(/\.mts$/, '.mjs')]);
    },
    dispose,
  };
}
