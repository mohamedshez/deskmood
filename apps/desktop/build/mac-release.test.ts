import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const workflow = readFileSync(new URL('../../../.github/workflows/release.yml', import.meta.url), 'utf8');
const script = new URL('../../../tools/sign-mac.sh', import.meta.url);

it('only exposes signing credentials to the protected Mac publishing build', () => {
  expect(workflow).toContain("matrix.name == 'mac-apple-silicon' && inputs.publish && 'mac-signing'");
  expect(workflow).toContain("if: runner.os != 'macOS' || !inputs.publish");
  const parts = workflow.split('      - name: Sign and notarize the Mac installer');
  expect(parts).toHaveLength(2);
  expect(parts[0]).not.toContain('secrets.MAC_CERTIFICATE');
  const step = parts[1]!.split('      - name:')[0]!;
  expect(step).toContain("if: runner.os == 'macOS' && inputs.publish");
  expect(step).toContain('secrets.MAC_CERTIFICATE');
  expect(step).toContain('run: bash ../../tools/sign-mac.sh');
  expect(parts[1]).toContain('run: |\n          try=(node tools/try-installer.mjs');
});

it('requires signing, notarization, stapling and Gatekeeper assessment', () => {
  const commands = readFileSync(script, 'utf8');
  expect(commands).toContain('--config.forceCodeSigning=true');
  expect(commands).toContain('--config.mac.hardenedRuntime=true');
  expect(commands).toContain('--config.dmg.sign=true');
  expect(commands).toContain('notarytool submit');
  expect(commands).toContain('stapler validate');
  expect(commands).toContain('spctl --assess --type open');
  expect(commands).toContain('spctl --assess --type execute');
});

it('refuses to build a Mac release without credentials', () => {
  const result = spawnSync('bash', ['tools/sign-mac.sh'], { env: { PATH: process.env.PATH }, encoding: 'utf8' });
  expect(result.status).not.toBe(0);
  expect(result.stderr).toContain('CSC_LINK');
});
