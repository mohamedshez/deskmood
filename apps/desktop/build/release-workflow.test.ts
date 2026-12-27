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
function ready({ released = false, tags = [] as string[], apiFails = false, publish = true, ref = 'refs/heads/main' }) {
  program('jq', 'echo 1.0.0');
  program(
    'gh',
    [
      `if [ "$1" = release ]; then exit ${released ? 0 : 1}; fi`,
      apiFails ? 'echo "HTTP 502" >&2; exit 1' : `printf '%s' '${tags.map((tag) => `refs/tags/${tag}\n`).join('')}'`,
    ].join('\n'),
  );
  const { status, stdout } = spawnSync('bash', ['-e', '-c', scriptOf('Check the branch and version')], {
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${folder}${delimiter}${process.env['PATH']}`,
      GITHUB_REF: ref,
      GITHUB_REPOSITORY: 'owner/name',
      GITHUB_OUTPUT: join(folder, 'output'),
      PUBLISH: String(publish),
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

  it('stops when GitHub cannot say which tags there are', () => {
    expect(ready({ apiFails: true }).passed).toBe(false);
  });

  it('checks neither when nothing will be published', () => {
    expect(ready({ released: true, tags: ['v1.0.0'], publish: false }).passed).toBe(true);
  });
});
