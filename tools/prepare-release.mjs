/**
 * Checks that every installer is there, then writes their checksums and the release notes.
 * Usage: node tools/prepare-release.mjs <folder with the installers> <file for the notes>
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BRAND, CHECKSUMS_FILE, DOWNLOADS } from '../packages/core/src/brand.ts';

const [folder, notesFile] = process.argv.slice(2);
const split = process.env.SPLIT === 'true';
const downloads = split ? [DOWNLOADS['windows-x64'], DOWNLOADS['linux-x64']] : Object.values(DOWNLOADS);
const expected = downloads.map(({ file }) => file).sort();
const found = readdirSync(folder)
  .filter((file) => file !== CHECKSUMS_FILE)
  .sort();
if (found.length !== expected.length || found.some((name, index) => name !== expected[index])) {
  console.error(`Expected ${expected.join(', ')} but found ${found.join(', ') || 'nothing'}.`);
  process.exit(1);
}

const lines = expected.map((file) => {
  const hash = createHash('sha256').update(readFileSync(join(folder, file))).digest('hex');
  return `${hash}  ${file}`;
});
writeFileSync(join(folder, CHECKSUMS_FILE), `${lines.join('\n')}\n`);

const notes = `${BRAND.tagline}

${downloads.map(({ file, label, needs }) => `- **${label}** (${needs}): \`${file}\``).join('\n')}

${split ? 'Mac users can continue to download [version 0.1.0](' + BRAND.repoUrl + '/releases/tag/v0.1.0). This release is for Windows and Ubuntu only.\n\n' : ''}Every installer was installed and opened by GitHub on its own kind of system before this release was made.

Windows may warn you about the unsigned Windows installer. The [README](${BRAND.repoUrl}#first-open) says what you will see and what to do. \`${CHECKSUMS_FILE}\` lets you check that a download arrived unchanged.
`;
writeFileSync(notesFile, notes);
console.log(lines.join('\n'));
