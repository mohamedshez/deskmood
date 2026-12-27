import { describe, expect, it } from 'vitest';
import { isSoftwareName, isVirtualName, makerOf, statedMhz, tidyGraphics, tidyProcessor } from './names';

describe('processor names', () => {
  it.each([
    ['Intel(R) Core(TM) i7-8700K CPU @ 3.70GHz', 'Intel Core i7-8700K'],
    ['Intel(R) Core(TM) i7-2600 CPU @ 3.40GHz', 'Intel Core i7-2600'],
    ['11th Gen Intel(R) Core(TM) i5-1135G7 @ 2.40GHz', 'Intel Core i5-1135G7'],
    ['12th Gen Intel(R) Core(TM) i5-12490F', 'Intel Core i5-12490F'],
    ['Intel(R) Core(TM) i9-14900K', 'Intel Core i9-14900K'],
    ['Intel(R) Core(TM) Ultra 7 155H', 'Intel Core Ultra 7 155H'],
    ['Intel(R) Core(TM) Ultra X7 358H', 'Intel Core Ultra X7 358H'],
    ['Intel(R) Celeron(R) N4020 CPU @ 1.10GHz', 'Intel Celeron N4020'],
    ['Intel(R) Pentium(R) CPU G4560 @ 3.50GHz', 'Intel Pentium G4560'],
    ['Intel(R) Atom(TM) CPU  C2750  @ 2.40GHz', 'Intel Atom C2750'],
    ['Intel(R) N100', 'Intel N100'],
    ['Intel(R) Xeon(R) CPU E5-2667 v4 @ 3.20GHz', 'Intel Xeon E5-2667 v4'],
    ['       Intel(R) Xeon(R) CPU E5-2670 0 @ 2.60GHz', 'Intel Xeon E5-2670 0'],
    ['Intel(R) Xeon(R) Gold 6148 CPU @ 2.40GHz', 'Intel Xeon Gold 6148'],
    ['Intel(R) Xeon(R) w5-2455X', 'Intel Xeon w5-2455X'],
    ['AMD Ryzen 7 5800H with Radeon Graphics', 'AMD Ryzen 7 5800H'],
    ['AMD Ryzen 5 3500U with Radeon Vega Mobile Gfx', 'AMD Ryzen 5 3500U'],
    ['AMD Ryzen 7 PRO 6850U with Radeon Graphics', 'AMD Ryzen 7 PRO 6850U'],
    ['AMD Ryzen 9 7940HS w/ Radeon 780M Graphics', 'AMD Ryzen 9 7940HS'],
    ['AMD Ryzen AI 9 HX 370 w/ Radeon 890M', 'AMD Ryzen AI 9 HX 370'],
    ['AMD Ryzen 5 7600X 6-Core Processor             ', 'AMD Ryzen 5 7600X'],
    ['AMD Ryzen 7 7800X3D 8-Core Processor', 'AMD Ryzen 7 7800X3D'],
    ['AMD Ryzen Threadripper PRO 5995WX 64-Cores', 'AMD Ryzen Threadripper PRO 5995WX'],
    ['AMD EPYC 7H12 64-Core Processor', 'AMD EPYC 7H12'],
    ['AMD FX(tm)-8320 Eight-Core Processor', 'AMD FX-8320'],
    ['AMD FX-7500 Radeon R7, 10 Compute Cores 4C+6G', 'AMD FX-7500'],
    ['AMD Athlon(tm) II X4 640 Processor', 'AMD Athlon II X4 640'],
    ['AMD Athlon Silver 3050U with Radeon Graphics', 'AMD Athlon Silver 3050U'],
  ])('%s', (name, tidy) => {
    expect(tidyProcessor(name)).toBe(tidy);
  });

  it.each(['Common KVM processor', 'QEMU Virtual CPU version 2.5+', 'Apple M3 Pro', 'Some Future Chip 9000', 'AMD Processor', ''])(
    'shows an unknown name as it came: %s',
    (name) => {
      expect(tidyProcessor(name)).toBe(name);
    },
  );

  it('reads the speed only when the name states it', () => {
    expect(statedMhz('Intel(R) Core(TM) i7-8700K CPU @ 3.70GHz')).toBe(3700);
    expect(statedMhz('Old Processor @ 800MHz')).toBe(800);
    expect(statedMhz('AMD Ryzen 9 7950X 16-Core Processor')).toBeNull();
  });
});

describe('graphics names', () => {
  it.each([
    ['Intel(R) UHD Graphics 770', 'Intel UHD Graphics 770'],
    ['Intel(R) Arc(TM) 140V GPU (16GB)', 'Intel Arc 140V GPU (16GB)'],
    ['AMD Radeon(TM) Graphics', 'AMD Radeon Graphics'],
    ['AMD Radeon RX 9070', 'AMD Radeon RX 9070'],
    ['NVIDIA GeForce RTX 4070 Laptop GPU', 'NVIDIA GeForce RTX 4070 Laptop GPU'],
  ])('%s', (name, tidy) => {
    expect(tidyGraphics(name)).toBe(tidy);
  });

  it.each([
    'Microsoft Remote Display Adapter',
    'Microsoft Hyper-V Video',
    'VirtualBox Graphics Adapter (WDDM)',
    'VMware SVGA 3D',
    'Parsec Virtual Display Adapter',
    'Citrix Indirect Display Adapter',
    'Red Hat QXL controller',
  ])('knows %s is not a card', (name) => {
    expect(isVirtualName(name)).toBe(true);
  });

  it('does not take a real card for a virtual one', () => {
    for (const name of ['AMD Radeon RX 7900 XTX', 'Intel(R) Arc(TM) A380 Graphics', 'NVIDIA Quadro K4000']) expect(isVirtualName(name)).toBe(false);
    expect(isSoftwareName('Microsoft Basic Render Driver')).toBe(true);
    expect(isSoftwareName('Microsoft Basic Display Adapter')).toBe(false);
  });
});

it.each([
  ['GenuineIntel', '', 'Intel'],
  ['AuthenticAMD', '', 'AMD'],
  ['Advanced Micro Devices, Inc.', '', 'AMD'],
  ['Intel Corporation', '', 'Intel'],
  ['NVIDIA', '', 'NVIDIA'],
  ['(Standard display types)', 'Microsoft Basic Display Adapter', 'Microsoft'],
  ['(Standard display types)', 'Something', null],
  [null, 'Intel(R) N100', 'Intel'],
  ['Matrox Graphics Inc.', '', 'Matrox Graphics Inc.'],
  ['', '', null],
])('maker of %s, %s is %s', (stated, name, maker) => {
  expect(makerOf(stated, name)).toBe(maker);
});
