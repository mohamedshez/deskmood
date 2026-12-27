/**
 * Finds the Vercel project by name and hands its id to the next steps of the website workflow.
 * Usage: node tools/find-vercel-project.mjs <root directory the project should have>
 */
import { appendFileSync } from 'node:fs';

const [rootDirectory] = process.argv.slice(2);
const { VERCEL_PROJECT_NAME: name, VERCEL_ORG_ID: team, VERCEL_TOKEN: token, GITHUB_ENV: file } = process.env;

function stop(message) {
  console.error(`::error::${message}`);
  process.exit(1);
}

const url = new URL(`https://api.vercel.com/v9/projects/${encodeURIComponent(name)}`);
url.searchParams.set('teamId', team);
const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15_000) });
if (!response.ok) stop(`Cannot find the Vercel project "${name}" (${response.status}).`);
const project = await response.json();
if (project.name !== name) stop('Vercel returned a different project.');
if (project.rootDirectory !== rootDirectory) {
  stop(`Set the root directory of the Vercel project "${name}" to ${rootDirectory}. It is ${project.rootDirectory ?? 'not set'} now.`);
}
if (project.outputDirectory && project.outputDirectory !== '.next') {
  stop(`Clear the output directory of the Vercel project "${name}". It is ${project.outputDirectory}, from when the website was a static export.`);
}
appendFileSync(file, `VERCEL_PROJECT_ID=${project.id}\n`);
