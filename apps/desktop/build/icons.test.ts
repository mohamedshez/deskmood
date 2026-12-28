import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const asset = (file: string) => readFileSync(new URL(file, import.meta.url));

it('uses the same Midnight artwork in both interfaces, the tray and Ubuntu', () => {
  const badge = asset('icons/128x128.png');
  expect(asset('../ui/public/midnight.png').equals(badge)).toBe(true);
  expect(asset('../../web/public/midnight.png').equals(badge)).toBe(true);
  expect(asset('../../web/public/midnight-64.png').equals(asset('icons/64x64.png'))).toBe(true);
  expect(asset('tray/tray.png').equals(asset('icons/32x32.png'))).toBe(true);
});

it('includes the Ubuntu artwork at both PNG sizes inside the Windows icon', () => {
  const ico = asset('icon.ico');
  expect(ico.readUInt16LE(4)).toBe(9);
  for (const [index, size] of [[7, 128], [8, 256]] as const) {
    const entry = 6 + index * 16;
    const offset = ico.readUInt32LE(entry + 12);
    const length = ico.readUInt32LE(entry + 8);
    expect(ico.subarray(offset, offset + length).equals(asset(`icons/${size}x${size}.png`))).toBe(true);
  }
});

it('includes a 1024px Retina representation in the Mac icon', () => {
  const icns = asset('icon.icns');
  expect(icns.toString('ascii', 0, 4)).toBe('icns');
  expect(icns.readUInt32BE(4)).toBe(icns.length);
  const sizes = new Map<string, number>();
  for (let offset = 8; offset < icns.length;) {
    const length = icns.readUInt32BE(offset + 4);
    expect(length).toBeGreaterThan(8);
    const type = icns.toString('ascii', offset, offset + 4);
    if (type === 'ic10') sizes.set(type, icns.readUInt32BE(offset + 24));
    offset += length;
  }
  expect(sizes.get('ic10')).toBe(1024);
});
