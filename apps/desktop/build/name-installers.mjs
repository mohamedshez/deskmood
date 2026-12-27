import { renameSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

/** electron-builder can only put its own word for the chip in a file name. People know theirs by another one. */
const NAMES = {
  'Deskmood-mac-arm64.dmg': 'Deskmood-mac-apple-silicon.dmg',
  'Deskmood-mac-x64.dmg': 'Deskmood-mac-intel.dmg',
};

export default function afterAllArtifactBuild({ artifactPaths }) {
  for (const path of artifactPaths) {
    const name = NAMES[basename(path)];
    if (name) renameSync(path, join(dirname(path), name));
  }
  return [];
}
