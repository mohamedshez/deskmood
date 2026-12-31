import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { macDigest, verifyDeployment } from '../../../tools/site-version.mjs';

const workflow = readFileSync(new URL('../../../.github/workflows/site.yml', import.meta.url), 'utf8');

it('only permits a fresh owner dispatch on main to reach production', () => {
  const [before, deploy] = workflow.split('\n  deploy:\n');
  expect(before).toContain('on:\n  workflow_dispatch:\npermissions:\n  contents: read');
  expect(before).not.toContain('secrets.');
  expect(deploy).toContain('needs: [prepare, checks]');
  expect(deploy).toContain('environment: website-production');
  expect(deploy).toContain("github.repository == 'mohamedshez/deskmood'");
  expect(deploy).toContain("github.actor_id == '2903699'");
  expect(deploy).toContain("github.triggering_actor == 'mohamedshez'");
  expect(deploy).toContain("github.ref == 'refs/heads/main'");
  expect(deploy).toContain('github.run_attempt == 1');
  expect(deploy).toContain('secrets.WEBSITE_VERCEL_TOKEN');
  expect(workflow).not.toContain('secrets.VERCEL_TOKEN');
  expect(workflow).not.toContain('contents: write');
  expect(workflow).not.toContain('gh api --method POST');
});

it('checks the approved revision before using Vercel and again before uploading', () => {
  const steps = workflow.split('run: node tools/site-version.mjs verify');
  expect(steps).toHaveLength(3);
  expect(steps[0]).not.toContain('secrets.');
  expect(steps[1]).toContain('build --prod');
  expect(steps[2]).toContain('deploy --prebuilt --prod');
  expect(steps[2]).toContain('run: node tools/site-version.mjs confirm');
});

const approved = { sha: 'tested', main: 'tested', tag: 'tested', app: '0.1.0', latest: '0.1.0' };
it('accepts the owner tag only for the current main and reviewed app version', () => {
  expect(() => verifyDeployment(approved)).not.toThrow();
  expect(() => verifyDeployment({ ...approved, app: '', latest: null })).not.toThrow();
});

it.each([{ main: 'newer' }, { tag: undefined }, { tag: 'other' }, { latest: '0.1.1' }, { latest: null }])(
  'blocks an upload when the approved state changes by %j',
  (change) => expect(() => verifyDeployment({ ...approved, ...change })).toThrow(/main|tag|app version/),
);

it('only embeds a valid digest for the uploaded Mac installer', () => {
  const hash = 'b'.repeat(64);
  const mac = { name: 'Deskmood-mac-apple-silicon.dmg', state: 'uploaded', digest: 'sha256:' + hash };
  expect(macDigest({ assets: [mac] })).toBe(hash);
  for (const change of [{ state: 'starter' }, { digest: 'sha256:abc' }, { name: 'wrong.dmg' }]) {
    expect(macDigest({ assets: [{ ...mac, ...change }] })).toBe('');
  }
  expect(macDigest(null)).toBe('');
  expect(workflow).toContain('NEXT_PUBLIC_MAC_SHA256: ${{ needs.prepare.outputs.mac_sha256 }}');
});
