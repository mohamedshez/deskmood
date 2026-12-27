/**
 * Draws every icon of the desktop app from the same code that draws the wallpapers.
 * Run it on a Mac after changing the default look: npx electron tools/make-icons.mjs
 * Electron supplies the canvas. It needs macOS because iconutil, which packs the .icns file, only exists there.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { app, BrowserWindow } from 'electron';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, 'apps/desktop/build');
const logs = join(root, '.logs');
mkdirSync(logs, { recursive: true });
const scratch = mkdtempSync(join(logs, 'icons-'));

/** Runs in the page. `margin` and `radius` are fractions of the icon's width. */
async function draw({ size, margin, radius, template }) {
  const { DEFAULT_LOOK, drawLook } = globalThis.core;
  // Small icons are drawn large and reduced, so thin stripes fade instead of breaking up.
  const big = Math.max(size * 2, 512);
  const inset = big * margin;
  const side = big - inset * 2;
  const canvas = new OffscreenCanvas(big, big);
  const g = canvas.getContext('2d');
  g.beginPath();
  g.roundRect(inset, inset, side, side, big * radius);
  g.clip();
  g.translate(inset, inset);
  if (template) {
    // macOS tints template images itself and only reads their transparency,
    // so the stripes are cut out of a solid tile.
    const sheet = new OffscreenCanvas(big, big);
    const s = sheet.getContext('2d');
    drawLook(s, { ...DEFAULT_LOOK, base: '#000000', stripes: ['#FFFFFF', '#FFFFFF'], position: 0.5, scale: 1.7 }, side, side);
    const pixels = s.getImageData(0, 0, big, big);
    for (let i = 0; i < pixels.data.length; i += 4) {
      pixels.data[i + 3] = 255 - pixels.data[i];
      pixels.data.fill(0, i, i + 3);
    }
    s.putImageData(pixels, 0, 0);
    g.drawImage(sheet, 0, 0);
  } else {
    // Centred and a little wider than the wallpaper, so the stripes still read at 16 pixels.
    drawLook(g, { ...DEFAULT_LOOK, position: 0.5, scale: 1.5 }, side, side);
  }
  let from = canvas;
  while (from.width / 2 >= size) {
    const half = new OffscreenCanvas(from.width / 2, from.width / 2);
    half.getContext('2d').drawImage(from, 0, 0, half.width, half.width);
    from = half;
  }
  const last = new OffscreenCanvas(size, size);
  const l = last.getContext('2d');
  l.imageSmoothingQuality = 'high';
  l.drawImage(from, 0, 0, size, size);
  const blob = await last.convertToBlob({ type: 'image/png' });
  return {
    png: [...new Uint8Array(await blob.arrayBuffer())],
    rgba: [...l.getImageData(0, 0, size, size).data],
  };
}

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

async function main() {
  app.dock?.hide();
  const bundle = await build({
    entryPoints: [join(root, 'packages/core/src/index.ts')],
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'core',
  });
  const window = new BrowserWindow({ show: false });
  await window.loadURL('about:blank');
  // The trailing 0 keeps Electron from trying to copy the whole module back.
  await window.webContents.executeJavaScript(`${bundle.outputFiles[0].text}; globalThis.core = core; 0`);
  const render = async (options) => {
    const { png, rgba } = await window.webContents.executeJavaScript(`(${draw})(${JSON.stringify(options)})`);
    return { size: options.size, png: Buffer.from(png), rgba };
  };

  // Apple's template: an 824-point tile with 185-point corners on a 1024-point canvas.
  const mac = { margin: 100 / 1024, radius: 185 / 1024, template: false };
  const full = { margin: 0, radius: 0.16, template: false };

  const iconset = join(scratch, 'icon.iconset');
  mkdirSync(iconset);
  for (const size of [16, 32, 128, 256, 512]) {
    writeFileSync(join(iconset, `icon_${size}x${size}.png`), (await render({ ...mac, size })).png);
    writeFileSync(join(iconset, `icon_${size}x${size}@2x.png`), (await render({ ...mac, size: size * 2 })).png);
  }
  mkdirSync(out, { recursive: true });
  execFileSync('/usr/bin/iconutil', ['--convert', 'icns', '--output', join(out, 'icon.icns'), iconset]);

  mkdirSync(join(out, 'icons'), { recursive: true });
  for (const size of [16, 24, 32, 48, 64, 128, 256, 512]) {
    writeFileSync(join(out, 'icons', `${size}x${size}.png`), (await render({ ...full, size })).png);
  }

  const windows = [];
  for (const size of [16, 20, 24, 32, 40, 48, 64, 128, 256]) {
    const image = await render({ ...full, size });
    windows.push({ size, data: size > 64 ? image.png : bitmap(size, image.rgba) });
  }
  writeFileSync(join(out, 'icon.ico'), ico(windows));

  mkdirSync(join(out, 'tray'), { recursive: true });
  const template = { margin: 1 / 18, radius: 0.2, template: true };
  writeFileSync(join(out, 'tray/trayTemplate.png'), (await render({ ...template, size: 18 })).png);
  writeFileSync(join(out, 'tray/trayTemplate@2x.png'), (await render({ ...template, size: 36 })).png);
  writeFileSync(join(out, 'tray/tray.png'), (await render({ ...full, size: 32 })).png);
  console.log(`Icons written to ${out}`);
}

app
  .whenReady()
  .then(main)
  .then(
    () => 0,
    (error) => {
      console.error(error);
      return 1;
    },
  )
  .then((code) => {
    rmSync(scratch, { recursive: true, force: true });
    app.exit(code);
  });
