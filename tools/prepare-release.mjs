/**
 * Checks that all four installers are there, then writes their checksums and the release notes.
 * Usage: node tools/prepare-release.mjs <folder with the installers> <file for the notes>
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BRAND, CHECKSUMS_FILE, DOWNLOADS } from '../packages/core/src/brand.ts';

const [folder, notesFile] = process.argv.slice(2);
const downloads = Object.values(DOWNLOADS);
const expected = downloads.map(({ file }) => file).sort();
const found = readdirSync(folder)
  .filter((file) => file !== CHECKSUMS_FILE)
  .sort();
if (found.join() !== expected.join()) {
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

Every installer was installed and opened by GitHub on its own kind of system before this release was made.

These installers are not signed with a paid certificate, so your computer warns you the first time. The [README](${BRAND.repoUrl}#first-open) says what you will see and what to do. \`${CHECKSUMS_FILE}\` lets you check that a download arrived unchanged.
`;
writeFileSync(notesFile, notes);
console.log(lines.join('\n'));
