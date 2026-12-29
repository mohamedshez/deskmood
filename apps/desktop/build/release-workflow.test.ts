import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';

const workflow = readFileSync(fileURLToPath(new URL('../../../.github/workflows/release.yml', import.meta.url)), 'utf8');
const folder = mkdtempSync(join(tmpdir(), 'deskmood-workflow-'));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

/** The shell script of a step, without its indentation. */
function scriptOf(step: string): string {
  const lines = workflow.slice(workflow.indexOf(`- name: ${step}\n`)).split('\n');
  const body = lines.slice(lines.findIndex((line) => line.trim() === 'run: |') + 1);
  const end = body.findIndex((line) => line !== '' && !line.startsWith('          '));
  return body.slice(0, end).map((line) => line.slice(10)).join('\n');
}

const program = (name: string, script: string) => writeFileSync(join(folder, name), `#!/bin/bash\n${script}\n`, { mode: 0o755 });

/** Runs the step as GitHub does, with an answer from GitHub for the release and for its tags. */
function ready({ split = false, version = '1.0.0', tagCommit = 'other', released = false, tags = [] as string[], apiFails = false, publish = true, ref = 'refs/heads/main' }) {
  program('jq', `echo ${version}`);
  program(
    'gh',
    [
      `if [ "$1" = release ]; then exit ${released ? 0 : 1}; fi`,
      `if [ "$2" = repos/owner/name/git/ref/tags/v1.0.0 ]; then echo "${tagCommit}"; exit 0; fi`,
      apiFails ? 'echo "HTTP 502" >&2; exit 1' : `printf '%s' '${tags.map((tag) => `refs/tags/${tag}\n`).join('')}'`,
    ].join('\n'),
  );
  const { status, stdout } = spawnSync('bash', ['-e', '-c', scriptOf('Check the branch and version')], {
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${folder}${delimiter}${process.env['PATH']}`,
      GITHUB_REF: ref,
      GITHUB_SHA: 'tested',
      GITHUB_REPOSITORY: 'owner/name',
      GITHUB_OUTPUT: join(folder, 'output'),
      PUBLISH: String(publish),
      SPLIT: String(split),
    },
  });
  return { passed: status === 0, stdout };
}

describe.skipIf(process.platform === 'win32')('before publishing', () => {
  it('allows a version that has no release and no tag', () => {
    expect(ready({}).passed).toBe(true);
    expect(ready({ tags: ['v1.0.0-beta.1', 'v1.0.01'] }).passed).toBe(true);
  });

  it('publishes only main, but lets any branch be tried', () => {
    expect(ready({ ref: 'refs/heads/other' })).toEqual({ passed: false, stdout: expect.stringContaining('Only main') });
    expect(ready({ ref: 'refs/heads/other', publish: false }).passed).toBe(true);
  });

  it('stops when the version is released', () => {
    expect(ready({ released: true })).toEqual({ passed: false, stdout: expect.stringContaining('already released') });
  });

  it('stops when only the tag is left, because the release would then point at its old commit', () => {
    expect(ready({ tags: ['v1.0.0', 'v1.0.0-beta.1'] })).toEqual({ passed: false, stdout: expect.stringContaining('tag v1.0.0') });
  });

  it('allows a fresh run after the owner tagged this exact commit', () => {
    expect(ready({ tags: ['v1.0.0'], tagCommit: 'tested' }).passed).toBe(true);
  });

  it('stops when GitHub cannot say which tags there are', () => {
    expect(ready({ apiFails: true }).passed).toBe(false);
  });

  it('checks neither when nothing will be published', () => {
    expect(ready({ released: true, tags: ['v1.0.0'], publish: false }).passed).toBe(true);
  });
});

it('reserves write access for the protected publish job after all installer tests', () => {
  const [build, publish] = workflow.split('\n  publish:\n');
  expect(build).not.toContain('contents: write');
  expect(build).toContain('needs: [ready, interface, package]');
  expect(workflow).toContain('default: false');
  expect(publish).toContain('needs: [ready, release]');
  expect(publish).toContain('sha256sum --strict --check ../metadata/SHA256SUMS.txt');
  expect(publish).toContain('environment: app-release');
  expect(publish).toContain('if: inputs.publish &&');
  expect(publish).toContain("github.actor_id == '2903699'");
  expect(publish).toContain("github.triggering_actor == 'mohamedshez'");
  expect(publish).toContain("github.ref == 'refs/heads/main'");
  expect(publish).toContain("github.repository == 'mohamedshez/deskmood'");
  expect(publish).toContain('github.run_attempt == 1');
  expect(publish).toContain('contents: write');
  expect(publish).not.toContain('actions/checkout');
});

function publishWith(tag: string, main = 'tested', split = false) {
  program('gh', `case "$1 $2" in
    "api repos/mohamedshez/deskmood/git/ref/heads/main") echo "${main}" ;;
    "api repos/mohamedshez/deskmood/git/ref/tags/${split ? 'v0.1.1' : 'v1.0.0'}") ${tag ? 'echo ' + tag : 'exit 1'} ;;
    "release create") echo "CREATE $*" ;;
    *) exit 2 ;;
  esac`);
  return spawnSync('bash', ['-e', '-c', scriptOf('Publish the release')], {
    cwd: folder,
    encoding: 'utf8',
    env: {
      PATH: `${folder}${delimiter}${process.env['PATH']}`,
      GITHUB_REPOSITORY: 'mohamedshez/deskmood',
      GITHUB_SHA: 'tested',
      GITHUB_STEP_SUMMARY: join(folder, 'summary'),
      TAG: split ? 'v0.1.1' : 'v1.0.0',
      SPLIT: String(split),
    },
  });
}

describe.runIf(process.platform !== 'win32')('after owner approval', () => {
  it.each([['', 'tested'], ['other', 'tested'], ['tested', 'newer']])('refuses tag %s on main %s', (tag, main) => {
    const result = publishWith(tag, main);
    expect(result.status).toBe(1);
    expect(result.stdout).not.toContain('CREATE');
  });

  it('requires explicit selection for the two-platform release and keeps the owner tag check', () => {
    expect(ready({ split: true }).passed).toBe(false);
    expect(ready({ version: '0.1.1' }).passed).toBe(false);
    expect(ready({ version: '0.1.1', publish: false }).passed).toBe(true);
    expect(ready({ version: '0.1.1', split: true }).passed).toBe(true);
    expect(publishWith('other', 'tested', true).status).toBe(1);
    const result = publishWith('tested', 'tested', true);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('CREATE release create v0.1.1 installers/Deskmood-windows-setup.exe installers/Deskmood-ubuntu-amd64.deb metadata/SHA256SUMS.txt');
    expect(result.stdout).toContain('--latest=false');
    expect(result.stdout).toContain('--verify-tag');
    expect(result.stdout).not.toContain('.dmg');
  });

  it('only publishes an existing tag at the tested commit', () => {
    const result = publishWith('tested');
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('CREATE release create v1.0.0');
    expect(result.stdout).toContain('--verify-tag');
    expect(result.stdout).not.toContain('--target');
  });
});

it('includes only the selected installers in checksums and release notes', () => {
  const dir = mkdtempSync(join(folder, 'assets-'));
  const notes = join(folder, 'notes.md');
  const prepare = (split: boolean) => spawnSync(process.execPath, ['tools/prepare-release.mjs', dir, notes], {
    env: { ...process.env, SPLIT: String(split) }, encoding: 'utf8',
  });
  const mac = 'Deskmood-mac-apple-silicon.dmg';
  writeFileSync(join(dir, 'Deskmood-windows-setup.exe'), 'windows');
  expect(prepare(true).status).toBe(1);
  writeFileSync(join(dir, 'Deskmood-ubuntu-amd64.deb'), 'linux');
  expect(prepare(false).status).toBe(1);
  expect(prepare(true).status).toBe(0);
  expect(readFileSync(notes, 'utf8')).toContain('/releases/tag/v0.1.0');
  expect(readFileSync(join(dir, 'SHA256SUMS.txt'), 'utf8').trim().split('\n')).toHaveLength(2);
  writeFileSync(join(dir, mac), 'mac');
  expect(prepare(true).status).toBe(1);
  expect(prepare(false).status).toBe(0);
  expect(readFileSync(join(dir, 'SHA256SUMS.txt'), 'utf8')).toContain(mac);
});
