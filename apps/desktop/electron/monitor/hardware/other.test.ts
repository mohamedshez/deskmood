import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { otherGraphics, OtherHardware, type GpuFacts } from './other';

const read = vi.hoisted(() => ({ gpu: vi.fn() }));
vi.mock('systeminformation', () => ({ gpu: read.gpu, cpu: () => Promise.reject(new Error('not here')) }));

const MB = 1024 ** 2;
/** As systeminformation gives them on Windows, where the bus is never more exact than "PCI". */
const card = (more: Partial<GpuFacts>): GpuFacts => ({ vendor: '', model: '', bus: 'PCI', vram: null, vramDynamic: false, ...more });
const nvidia = (percent: number) =>
  card({ vendor: 'NVIDIA', model: 'NVIDIA GeForce RTX 4070', memoryTotal: 12282, memoryUsed: 900, utilizationGpu: percent, temperatureGpu: 50 });

beforeEach(() => {
  vi.useFakeTimers();
  read.gpu.mockReset();
});
afterEach(() => {
  vi.useRealTimers();
});

it('does not guess on Windows whether a card is built-in or separate', () => {
  const amd = card({ vendor: 'Advanced Micro Devices, Inc.', model: 'AMD Radeon RX 7800 XT', vram: 16368, vramDynamic: true });
  expect(otherGraphics('windows', [amd, { ...nvidia(3), vramDynamic: true }])).toMatchObject([
    { kind: null, vendor: 'AMD', memoryBytes: null },
    { kind: null, vendor: 'NVIDIA', memoryBytes: 12282 * MB, memoryUsedBytes: 900 * MB },
  ]);
  expect(otherGraphics('linux', [amd])).toMatchObject([{ kind: 'built-in' }]);
});

it.each(['windows', 'linux'] as const)('reads live graphics figures again on %s, also after a reading that failed', async (platform) => {
  const hardware = new OtherHardware(platform);
  const percents = async () => {
    await hardware.read();
    // A later reading runs beside the others, so its figures are there the next time.
    await vi.advanceTimersByTimeAsync(0);
    const found = (await hardware.read()).gpus.map((gpu) => gpu.percent);
    await vi.advanceTimersByTimeAsync(16_000);
    return found;
  };
  read.gpu.mockResolvedValueOnce([nvidia(30)]).mockRejectedValueOnce(new Error('busy')).mockResolvedValueOnce([nvidia(70)]);
  expect([await percents(), await percents(), await percents()]).toEqual([[30], [], [70]]);
  expect(read.gpu).toHaveBeenCalledTimes(3);
});

it('reads names only once when a card gives no live figures', async () => {
  read.gpu.mockResolvedValue([card({ vendor: 'Intel Corporation', model: 'Intel(R) UHD Graphics 770' })]);
  const hardware = new OtherHardware('windows');
  await hardware.read();
  await vi.advanceTimersByTimeAsync(60_000);
  await hardware.read();
  expect(read.gpu).toHaveBeenCalledTimes(1);
});
