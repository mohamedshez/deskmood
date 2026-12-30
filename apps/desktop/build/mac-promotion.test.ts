import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const workflow = readFileSync(new URL('../../../.github/workflows/mac-0.1.2.yml', import.meta.url), 'utf8');
const steps = workflow.split('        run: |\n').slice(1).map((text) =>
  text.split(/\n(?: {0,8}\S)/)[0]!.split('\n').map((line) => line.slice(10)).join('\n'));
const folder = mkdtempSync(join(tmpdir(), 'mac-promotion-'));
afterAll(() => rmSync(folder, { recursive: true, force: true }));
const filename = 'Deskmood-mac-apple-silicon.dmg';
const digest = createHash('sha256').update('reviewed').digest('hex');
const jobs = ['checks / checks', 'interface (mac-apple-silicon)', 'interface (windows)', 'package (mac-apple-silicon)', 'package (windows)', 'package (ubuntu)', 'release'];
const trial = {
  path: '.github/workflows/release.yml', event: 'workflow_dispatch', head_branch: 'main', head_sha: 'abc',
  conclusion: 'success', actor: { id: 2903699 }, triggering_actor: { login: 'mohamedshez' },
};
mkdirSync(join(folder, 'installer'));
mkdirSync(join(folder, 'metadata'));
writeFileSync(join(folder, 'installer', filename), 'reviewed');
writeFileSync(join(folder, 'metadata/SHA256SUMS.txt'), `${digest}  ${filename}\n`);

function run(index: number, overrides = {}) {
  const mock = `gh() {
    case "$1 $2" in
      "api "*/jobs*) echo "$JOBS" ;;
      "api "*/actions/runs/*) echo "$TRIAL" ;;
      "api "*/contents/*) echo "$VERSION" ;;
      "api "*/heads/main) echo "$MAIN" ;;
      "api "*/tags/v0.1.2) echo "$TAG" ;;
      "release create") echo "CREATE $*" ;;
      *) exit 2 ;;
    esac
  }`;
  return spawnSync('bash', ['-e', '-c', mock + '\n' + steps[index]], {
    cwd: folder, encoding: 'utf8',
    env: {
      PATH: process.env['PATH'], GITHUB_REPOSITORY: 'mohamedshez/deskmood', GITHUB_SHA: 'abc', RUN_ID: '123',
      GITHUB_OUTPUT: join(folder, 'output'), GITHUB_STEP_SUMMARY: join(folder, 'summary'),
      TRIAL: JSON.stringify(trial), VERSION: Buffer.from('{"version":"0.1.2"}').toString('base64'),
      JOBS: JSON.stringify({ jobs: [...jobs.map((name) => ({ name, conclusion: 'success' })), { name: 'publish', conclusion: 'skipped' }] }),
      MAIN: 'abc', TAG: 'abc', DIGEST: digest, ...overrides,
    },
  });
}

it('keeps publication behind the original owner dispatch and protected environment', () => {
  const [review, publish] = workflow.split('\n  publish:\n');
  expect(review).not.toContain('contents: write');
  for (const job of [review, publish]) {
    expect(job).toContain("github.actor_id == '2903699'");
    expect(job).toContain("github.triggering_actor == 'mohamedshez'");
    expect(job).toContain("github.ref == 'refs/heads/main'");
    expect(job).toContain('github.run_attempt == 1');
    expect(job).toContain('run-id: ${{ inputs.run_id }}');
  }
  expect(publish).toContain('needs: review');
  expect(publish).toContain('environment: app-release');
  expect(publish).not.toContain('actions/checkout');
});

describe.runIf(process.platform !== 'win32')('Mac-only promotion', () => {
  it('requires all platform checks on the reviewed main commit', () => {
    expect(run(0).status).toBe(0);
    for (const change of [{ head_sha: 'other' }, { head_branch: 'other' }, { path: 'other' }, { conclusion: 'failure' }, { actor: { id: 1 } }]) {
      expect(run(0, { TRIAL: JSON.stringify({ ...trial, ...change }) }).status).not.toBe(0);
    }
    expect(run(0, { JOBS: '{"jobs":[]}' }).status).not.toBe(0);
    expect(run(0, { RUN_ID: '../other' }).status).not.toBe(0);
    expect(run(0, { VERSION: Buffer.from('{"version":"0.1.3"}').toString('base64') }).status).not.toBe(0);
  });

  it('selects only the Mac checksum', () => {
    expect(run(1).status).toBe(0);
    expect(readFileSync(join(folder, 'output'), 'utf8')).toContain('digest=' + digest);
  });

  it('rejects a stale commit, wrong tag or altered installer before publication', () => {
    for (const change of [{ MAIN: 'other' }, { TAG: 'other' }, { DIGEST: '0'.repeat(64) }]) {
      const result = run(2, change);
      expect(result.status).not.toBe(0);
      expect(result.stdout).not.toContain('CREATE');
    }
    const result = run(2);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain('CREATE release create v0.1.2 ' + filename + ' SHA256SUMS.txt');
    expect(result.stdout).toContain('--verify-tag --latest=false');
  });
});
