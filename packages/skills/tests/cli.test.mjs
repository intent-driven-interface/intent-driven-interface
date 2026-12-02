import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  readlink,
  realpath,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import process from 'node:process';
import { afterAll, beforeAll, test } from 'vitest';

import manifest from '../package.json' with { type: 'json' };

const registrationCommand = 'add-skills';
const skillNames = ['idi-setup', 'idi-components'];
const defaultSkillsPath = '.agents/skills';
const projectManifest = '{"private":true}\n';
let temporaryDirectory;
let tarball;

function runCommand(cwd, command, args) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: 'utf8',
    timeout: 20_000,
  });
  if (result.error) throw result.error;
  return result;
}

function runNpm(cwd, ...args) {
  return runCommand(cwd, 'npm', [
    '--offline',
    '--cache',
    join(temporaryDirectory, 'npm-cache'),
    ...args,
  ]);
}

function assertExit(result, status = 0) {
  assert.equal(result.status, status, `${result.stdout}\n${result.stderr}`);
}

function addSkills(projectDirectory, ...args) {
  return runNpm(
    projectDirectory,
    'exec',
    '--no',
    '--',
    manifest.name,
    registrationCommand,
    ...args
  );
}

async function installSkills() {
  const projectDirectory = await mkdtemp(join(temporaryDirectory, 'project-'));
  await writeFile(join(projectDirectory, 'package.json'), projectManifest);
  assertExit(
    runNpm(
      projectDirectory,
      'install',
      '--save-dev',
      '--ignore-scripts',
      '--no-audit',
      '--no-fund',
      '--no-package-lock',
      tarball
    )
  );
  return projectDirectory;
}

async function assertSkillsLinked(
  projectDirectory,
  skillsPath,
  installDirectory = projectDirectory
) {
  const skillsDirectory = join(projectDirectory, skillsPath);
  return Promise.all(
    skillNames.map(async (skillName) => {
      const installedSkill = join(
        installDirectory,
        'node_modules',
        manifest.name,
        'skills',
        skillName
      );
      const linkedSkill = join(skillsDirectory, skillName);
      assert.equal(
        await readlink(linkedSkill),
        relative(skillsDirectory, installedSkill)
      );
      assert.equal(
        await readFile(join(linkedSkill, 'SKILL.md'), 'utf8'),
        await readFile(join(installedSkill, 'SKILL.md'), 'utf8')
      );
      return (await lstat(linkedSkill)).ino;
    })
  );
}

beforeAll(async () => {
  temporaryDirectory = await mkdtemp(join(tmpdir(), 'idi-skills-cli-'));
  // Exercise the npm file list without running the workspace build in prepack.
  const result = runNpm(
    join(import.meta.dirname, '..'),
    'pack',
    '--ignore-scripts',
    '--json',
    '--pack-destination',
    temporaryDirectory
  );
  assertExit(result);
  const [packed] = JSON.parse(result.stdout);
  tarball = join(temporaryDirectory, packed.filename);
});

afterAll(async () => {
  if (temporaryDirectory)
    await rm(temporaryDirectory, { recursive: true, force: true });
});

test('links both installed skills with reachable guides and preserves the links on rerun', async () => {
  const project = await installSkills();

  assertExit(addSkills(project));
  const linkInodes = await assertSkillsLinked(project, defaultSkillsPath);

  for (const skillName of skillNames) {
    const linkedSkillFile = join(
      project,
      defaultSkillsPath,
      skillName,
      'SKILL.md'
    );
    // Guide links are relative to the installed skill, not the agent directory.
    const installedSkillFile = await realpath(linkedSkillFile);
    const skillMarkdown = await readFile(installedSkillFile, 'utf8');
    const guideLinks = skillMarkdown.matchAll(
      /\]\((\.\.?\/[^#)\s]+\.md)(?:#[^)\s]+)?\)/g
    );
    const guidePaths = new Set(
      Array.from(guideLinks, ([, guidePath]) => guidePath)
    );
    assert.ok(
      guidePaths.size > 0,
      `${skillName} should link to packaged guides`
    );
    for (const guidePath of guidePaths) {
      await assert.doesNotReject(
        readFile(join(dirname(installedSkillFile), guidePath)),
        `${skillName} links to a missing or unreadable guide: ${guidePath}`
      );
    }
  }

  assertExit(addSkills(project));
  assert.deepEqual(
    await assertSkillsLinked(project, defaultSkillsPath),
    linkInodes
  );
});

test('links only the selected agent directories in a project with a hoisted install', async () => {
  const installDirectory = await installSkills();
  const project = join(installDirectory, 'nested-project');
  await mkdir(project);
  await writeFile(join(project, 'package.json'), projectManifest);

  const installedCli = join(
    installDirectory,
    'node_modules',
    manifest.name,
    manifest.bin.skills
  );
  assertExit(
    runCommand(project, process.execPath, [
      installedCli,
      registrationCommand,
      '--agent',
      'claude,',
      'github,',
      'cline',
    ])
  );
  for (const skillsPath of [
    '.claude/skills',
    '.github/skills',
    '.cline/skills',
  ]) {
    await assertSkillsLinked(project, skillsPath, installDirectory);
  }
  await assert.rejects(lstat(join(project, defaultSkillsPath)), {
    code: 'ENOENT',
  });
});

test('rejects an unknown agent before creating links for valid agents', async () => {
  const project = await installSkills();

  const result = addSkills(project, '--agent', 'default,unknown');
  assertExit(result, 1);
  assert.match(result.stderr, /Invalid --agent value: "unknown"/);
  await assert.rejects(lstat(join(project, defaultSkillsPath)), {
    code: 'ENOENT',
  });
});

for (const conflict of ['directory', 'dangling symlink']) {
  test(`refuses to replace an existing ${conflict}`, async () => {
    const project = await installSkills();
    const skillsDirectory = join(project, defaultSkillsPath);
    const destination = join(skillsDirectory, skillNames[0]);
    const localSkill = 'User-authored skill\n';
    const symlinkTarget = 'missing-skill';
    await mkdir(skillsDirectory, { recursive: true });
    if (conflict === 'directory') {
      await mkdir(destination);
      await writeFile(join(destination, 'SKILL.md'), localSkill);
    } else {
      await symlink(symlinkTarget, destination, 'dir');
    }

    const result = addSkills(project);
    assertExit(result, 1);
    assert.match(result.stderr, /Refusing to replace existing path:/);
    if (conflict === 'directory') {
      assert.ok((await lstat(destination)).isDirectory());
      assert.equal(
        await readFile(join(destination, 'SKILL.md'), 'utf8'),
        localSkill
      );
    } else {
      assert.equal(await readlink(destination), symlinkTarget);
    }
  });
}
