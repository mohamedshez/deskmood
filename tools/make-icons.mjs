/** Run node tools/make-icons.mjs on macOS to regenerate Midnight, including the native ICNS. */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, 'apps/desktop/build');
const artwork = sharp(join(root, 'docs/images/midnight.png'));
const render = (size) => artwork.clone().resize(size).png().toBuffer();

/** Windows shows small sizes most reliably as plain bitmaps; the large ones are PNG to keep the file small. */
function bitmap(size, rgba) {
  const maskRow = Math.ceil(size / 32) * 4;
  const data = Buffer.alloc(40 + size * size * 4 + maskRow * size);
  data.writeUInt32LE(40, 0);
  data.writeInt32LE(size, 4);
  data.writeInt32LE(size * 2, 8); // the colour picture and its mask, stacked
  data.writeUInt16LE(1, 12);
  data.writeUInt16LE(32, 14);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const from = (y * size + x) * 4;
      const to = 40 + ((size - 1 - y) * size + x) * 4;
      data.set([rgba[from + 2], rgba[from + 1], rgba[from], rgba[from + 3]], to);
    }
  }
  return data;
}

function ico(images) {
  const header = Buffer.alloc(6 + images.length * 16);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, i) => {
    const at = 6 + i * 16;
    header.writeUInt8(size % 256, at);
    header.writeUInt8(size % 256, at + 1);
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(data.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map((image) => image.data)]);
}

async function writeMacIcons() {
  const logs = join(root, '.logs');
  mkdirSync(logs, { recursive: true });
  const scratch = mkdtempSync(join(logs, 'icons-'));
  const iconset = join(scratch, 'icon.iconset');
  try {
    mkdirSync(iconset);
    for (const size of [16, 32, 128, 256, 512]) {
      for (const scale of [1, 2]) {
        const pixels = size * scale;
        // Allow for the Dock's safe area and the small transparent rim in the source.
        const margin = Math.round(pixels * 0.08);
        const name = `icon_${size}x${size}${scale === 2 ? '@2x' : ''}.png`;
        await artwork.clone().resize(pixels - 2 * margin).extend({
          top: margin, bottom: margin, left: margin, right: margin, background: '#00000000',
        }).png().toFile(join(iconset, name));
      }
    }
    execFileSync('/usr/bin/iconutil', ['--convert', 'icns', '--output', join(out, 'icon.icns'), iconset]);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

await writeMacIcons();
for (const size of [16, 24, 32, 48, 64, 128, 256, 512]) {
  writeFileSync(join(out, 'icons', `${size}x${size}.png`), await render(size));
}

const windows = [];
for (const size of [16, 20, 24, 32, 40, 48, 64, 128, 256]) {
  const data = size > 64 ? await render(size) : bitmap(size, await artwork.clone().resize(size).ensureAlpha().raw().toBuffer());
  windows.push({ size, data });
}
writeFileSync(join(out, 'icon.ico'), ico(windows));

// macOS tints menu bar templates, so use just the ribbon's silhouette.
const template = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="360" height="360" viewBox="0 0 18 18">
  <path fill-rule="evenodd" d="M2 3Q2 1.5 3.5 1.5H9A7.5 7.5 0 0 1 9 16.5H3.5Q2 16.5 2 15ZM6 5.3V12.7H9A3.7 3.7 0 0 0 9 5.3Z"/>
</svg>`);
await sharp(template).resize(18).toFile(join(out, 'tray/trayTemplate.png'));
await sharp(template).resize(36).toFile(join(out, 'tray/trayTemplate@2x.png'));
writeFileSync(join(out, 'tray/tray.png'), await render(32));

const badge = await render(128);
writeFileSync(join(root, 'apps/desktop/ui/public/midnight.png'), badge);
writeFileSync(join(root, 'apps/web/public/midnight.png'), badge);
writeFileSync(join(root, 'apps/web/public/apple-icon.png'), await render(180));
writeFileSync(join(root, 'apps/web/public/midnight-64.png'), await render(64));
