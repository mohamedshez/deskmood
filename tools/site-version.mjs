/**
 * Works out what a website build should say about versions, and checks that the live site says it.
 * Usage: node tools/site-version.mjs prepare   before review, records the app version and commit
 *        node tools/site-version.mjs verify    after approval and before upload
 *        node tools/site-version.mjs confirm   after the upload: waits until /version.json shows them
 */
import { appendFileSync, readFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { BRAND, CHECKSUMS_FILE, DOWNLOADS } from '../packages/core/src/brand.ts';

const website = JSON.parse(readFileSync(new URL('../apps/web/package.json', import.meta.url), 'utf8')).version;

/** The version of a GitHub release, once every installer is really in it. Null when nothing is published. */
export function publishedVersion(release) {
  if (!release) return null;
  const version = /^v(\d+\.\d+\.\d+)$/.exec(release.tag_name)?.[1];
  if (!version) throw new Error(`The latest release is ${release.tag_name}, which is not an app version such as v0.1.0.`);
  const uploaded = release.assets.filter(({ state }) => state === 'uploaded').map(({ name }) => name);
  const missing = [...Object.values(DOWNLOADS).map(({ file }) => file), CHECKSUMS_FILE].filter((file) => !uploaded.includes(file));
  if (missing.length > 0) throw new Error(`The release ${release.tag_name} has no ${missing.join(', ')}.`);
  return version;
}

// The 0.1.0 updater assumes every "latest" release supports every system.
// Look up the two-platform release separately and validate both sources.
export function downloadVersion(latest, split) {
  const full = publishedVersion(latest);
  if (full !== '0.1.0' || !split || split.draft || split.prerelease) return full;
  if (split.tag_name !== 'v0.1.1') throw new Error('Expected the Windows and Ubuntu release v0.1.1.');
  const files = split.assets.filter(({ state }) => state === 'uploaded').map(({ name }) => name).sort();
  const expected = [DOWNLOADS['windows-x64'].file, DOWNLOADS['linux-x64'].file, CHECKSUMS_FILE].sort();
  if (files.length !== expected.length || files.some((file, i) => file !== expected[i])) {
    throw new Error('Expected only the Windows and Ubuntu installers and their checksums.');
  }
  return '0.1.1';
}

// A mixed-platform site must never point to a missing, private or incomplete Mac release.
export function checkMacRelease(release) {
  const files = release?.assets.filter(({ state }) => state === 'uploaded').map(({ name }) => name);
  if (release?.tag_name !== 'v0.1.2' || release.draft || release.prerelease ||
      files.length !== 2 || !files.includes(DOWNLOADS['mac-arm64'].file) || !files.includes(CHECKSUMS_FILE)) {
    throw new Error('Expected the published Mac 0.1.2 installer and its checksums.');
  }
}

export function macDigest(release) {
  const image = release?.assets.find(asset => asset.name === DOWNLOADS['mac-arm64'].file && asset.state === 'uploaded');
  return /^sha256:([a-f0-9]{64})$/.exec(image?.digest)?.[1] ?? '';
}

async function currentDownloads() {
  const latest = await github('releases/latest');
  const split = latest?.tag_name === 'v0.1.0' ? await github('releases/tags/v0.1.1') : null;
  const app = downloadVersion(latest, split);
  const mac = app === '0.1.1' ? await github('releases/tags/v0.1.2') : latest;
  if (app === '0.1.1') checkMacRelease(mac);
  return { app, digest: macDigest(mac) };
}

/** A version belongs to one commit. The same commit may be uploaded again, for example after a new app release. */
export function checkTag(tag, ref, commit) {
  if (ref && ref.object.sha !== commit) {
    throw new Error(`The tag ${tag} already exists on another commit. Raise the version in apps/web/package.json first.`);
  }
}

/** Asks the live site until it shows exactly these versions. */
export async function waitUntilLive(expected, { fetch = globalThis.fetch, pause = (ms) => wait(ms), tries = 24 } = {}) {
  const wanted = JSON.stringify(expected);
  let seen = 'nothing';
  for (let i = 0; i < tries; i++) {
    if (i > 0) await pause(5000);
    try {
      const response = await fetch(`${BRAND.site}/version.json`, { cache: 'no-store', signal: AbortSignal.timeout(5000) });
      if (response.ok) {
        const { website, app, commit, mac } = await response.json();
        seen = JSON.stringify({ website, app, commit, mac });
        if (seen === wanted) return;
      } else seen = `an error (${response.status})`;
    } catch (error) {
      seen = error.message;
    }
  }
  throw new Error(`The live site should show ${wanted}, but it shows ${seen}. Check the deployment before retrying.`);
}

/** Reads from this repository on GitHub. Null when it does not exist. */
async function github(path) {
  const { GITHUB_API_URL, GITHUB_REPOSITORY, GH_TOKEN } = process.env;
  const response = await fetch(`${GITHUB_API_URL}/repos/${GITHUB_REPOSITORY}/${path}`, {
    headers: { accept: 'application/vnd.github+json', authorization: `Bearer ${GH_TOKEN}` },
    signal: AbortSignal.timeout(15_000),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`GitHub answered ${response.status} for ${path}.`);
  return response.json();
}

/** Refuse stale approvals even if main changed while the production build ran. */
export function verifyDeployment({ sha, main, tag, app, latest }) {
  if (!sha || main !== sha) throw new Error('The reviewed commit must still be the tip of main.');
  if (tag !== sha) throw new Error('The owner must create the website tag on the reviewed commit.');
  if (app !== (latest ?? '')) throw new Error('The published app version changed. Start a fresh run.');
}

async function verify() {
  const { GITHUB_SHA: sha, APP: app } = process.env;
  const [main, tag, release] = await Promise.all([
    github('git/ref/heads/main'),
    github(`git/ref/tags/web-v${website}`),
    currentDownloads(),
  ]);
  verifyDeployment({ sha, main: main?.object.sha, tag: tag?.object.sha, app, latest: release.app });
  if (release.digest !== process.env.MAC_SHA256) throw new Error('The Mac download changed. Start a fresh run.');
}

async function prepare() {
  const { GITHUB_SHA, GITHUB_OUTPUT, GITHUB_STEP_SUMMARY } = process.env;
  if (!/^\d+\.\d+\.\d+$/.test(website)) throw new Error('Expected a numeric website version.');
  const tag = `web-v${website}`;
  const ref = await github(`git/ref/tags/${tag}`);
  checkTag(tag, ref, GITHUB_SHA);
  const { app, digest } = await currentDownloads();
  if (app === '0.1.1') appendFileSync(GITHUB_STEP_SUMMARY, 'Windows and Ubuntu 0.1.1, Mac 0.1.2\n');
  const commit = GITHUB_SHA.slice(0, 7);
  appendFileSync(GITHUB_OUTPUT, `app=${app ?? ''}\ncommit=${commit}\nmac_sha256=${digest}\n`);
  appendFileSync(GITHUB_STEP_SUMMARY, `Website ${website}, ${app ? `app ${app}` : 'no app published yet'}, commit ${commit}\n\n`);
  if (!ref) {
    appendFileSync(GITHUB_STEP_SUMMARY, [
      'After checks pass, create this tag as mohamedshez before approving website-production.',
      '~~~sh',
      `gh api --method POST repos/mohamedshez/deskmood/git/refs -f ref=refs/tags/${tag} -f sha=${GITHUB_SHA}`,
      '~~~',
      '',
    ].join('\n'));
  } else {
    appendFileSync(GITHUB_STEP_SUMMARY, `${tag} already points to ${GITHUB_SHA}. Review the checks before approving website-production.\n`);
  }
}

if (import.meta.main) {
  const { APP, COMMIT } = process.env;
  try {
    if (process.argv[2] === 'prepare') await prepare();
    else if (process.argv[2] === 'verify') await verify();
    else if (process.argv[2] === 'confirm') await waitUntilLive({ website, app: APP || null, commit: COMMIT, mac: APP === '0.1.1' ? '0.1.2' : undefined });
    else throw new Error('Say prepare, verify or confirm.');
  } catch (error) {
    console.error(`::error::${error.message}`);
    process.exitCode = 1;
  }
}
