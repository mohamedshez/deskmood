import type { Graphics, Processor } from '@deskmood/core';
import { z } from 'zod';
import { isSoftwareName, isVirtualName, makerOf, tidyGraphics, tidyProcessor } from './names';
import type { HardwareReading, OsProcessor } from './types';

/** No computer has this many of anything here, and the output of another program is never trusted to be short. */
const MOST_ITEMS = 128;
const MAX_LINE = 256 * 1024;

const number = z.number().nonnegative().nullable().catch(null);
const text = z.string().max(4096).nullable().catch(null);

/** A list where a broken item is left out. Windows PowerShell can write a list of one as the item, or as {value, Count}. */
const list = <T extends z.ZodType>(item: T) =>
  z.unknown().default(null).transform((given): z.output<T>[] => {
    const inside = given !== null && typeof given === 'object' && 'value' in given && 'Count' in given ? given.value : given;
    const items = Array.isArray(inside) ? inside : inside === null || inside === undefined ? [] : [inside];
    return items.slice(0, MOST_ITEMS).flatMap((one) => {
      const checked = item.safeParse(one);
      return checked.success ? [checked.data] : [];
    });
  });

const Line = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('facts'),
    /** Whether the script could ask the graphics system itself, and if not, why. */
    direct: z.boolean().catch(false),
    note: text,
    processors: list(z.object({ name: text, maker: text, cores: number, threads: number, mhz: number, cacheKb: number })),
    /** Real cores per class, from the least to the most powerful. */
    coreClasses: list(z.number().int().positive()),
    adapters: list(z.object({ id: z.number().int().nonnegative(), name: text, flags: number, integrated: z.boolean().nullable().catch(null), memory: number })),
    controllers: list(z.object({ name: text, maker: text, driver: text, memory: number, error: number })),
    registry: list(z.object({ name: text, driver: text, memory: number })),
  }),
  z.object({
    kind: z.literal('live'),
    mhz: number,
    performance: number,
    cards: list(
      z.object({ id: z.number().int().nonnegative(), percent: number, memoryUsed: number, temperature: number, fan: number, maxFan: number }),
    ),
  }),
]);

type AnyLine = z.output<typeof Line>;
export type Facts = Extract<AnyLine, { kind: 'facts' }>;
export type Live = Extract<AnyLine, { kind: 'live' }>;
type Adapter = Facts['adapters'][number];
type Controller = Facts['controllers'][number];

/** One line from the script, or null for anything else. */
export function parseLine(line: string): Facts | Live | null {
  try {
    return Line.safeParse(JSON.parse(line.replace(/^\uFEFF/, ''))).data ?? null;
  } catch {
    return null;
  }
}

/** Cuts text that arrives in pieces into whole lines. A line that never ends is dropped instead of filling the memory. */
export class Lines {
  private rest = '';
  private dropping = false;

  constructor(private readonly longest = MAX_LINE) {}

  push(piece: string): string[] {
    const parts = (this.rest + piece).split('\n');
    this.rest = parts.pop() ?? '';
    const whole = parts.map((part) => part.trim());
    if (this.dropping && whole.length > 0) {
      whole.shift();
      this.dropping = false;
    }
    if (this.dropping || this.rest.length > this.longest) {
      this.rest = '';
      this.dropping = true;
    }
    return whole.filter((line) => line !== '' && line.length <= this.longest);
  }
}

const orNull = (value: number | null | undefined): number | null => value || null;
const sum = (values: (number | null)[]): number => values.reduce<number>((total, value) => total + (value ?? 0), 0);

/** The highest class is for speed. Processors with three classes have two that save power. */
export function coreKinds(classes: readonly number[]): Processor['coreKinds'] {
  if (classes.length < 2) return null;
  return { performance: classes.at(-1) as number, efficiency: sum(classes.slice(0, -1)) };
}

/** Speeds outside this range are a counter that did not work. */
const speed = (mhz: number | null): number | null => (mhz !== null && mhz >= 100 && mhz <= 10_000 ? Math.round(mhz) : null);

/** Windows lists one processor per socket. */
export function windowsProcessor(facts: Facts, live: Live | null, node: OsProcessor): HardwareReading['cpu'] {
  const [first] = facts.processors;
  const name = first?.name?.trim() || node.model;
  const threads = Math.max(node.threads, sum(facts.processors.map((one) => one.threads)));
  const everyCore = facts.processors.every((one) => one.cores) ? sum(facts.processors.map((one) => one.cores)) : 0;
  const cores = everyCore || sum(facts.coreClasses);
  return {
    model: tidyProcessor(name) || 'Processor',
    vendor: makerOf(first?.maker, name),
    cores: cores > 0 && cores <= threads ? cores : null,
    threads,
    coreKinds: coreKinds(facts.coreClasses),
    baseMhz: speed(node.mhz) ?? speed(first?.mhz ?? null),
    mhz: speed(live?.mhz && live.performance ? (live.mhz * live.performance) / 100 : null),
    cacheBytes: orNull(Math.max(0, ...facts.processors.map((one) => one.cacheKb ?? 0)) * 1024),
    // Windows does not share it without a driver of its own. Its "thermal zone" is another part of the computer.
    temperature: null,
  };
}

const FLAG = { software: 0x4, separate: 0x10, builtIn: 0x20, indirect: 0x40, paravirtual: 0x80, computeOnly: 0x800 } as const;
const has = (adapter: Adapter | null, flag: keyof typeof FLAG): boolean => ((adapter?.flags ?? 0) & FLAG[flag]) !== 0;

function kindOf(adapter: Adapter | null, name: string): Graphics['kind'] {
  if (has(adapter, 'software') || has(adapter, 'indirect') || has(adapter, 'paravirtual') || isVirtualName(name) || isSoftwareName(name)) return 'virtual';
  // Windows draws with this when a real card has no driver, so nothing is known about the card.
  if (/^microsoft basic display\b/i.test(name)) return null;
  if (adapter?.integrated) return 'built-in';
  if (has(adapter, 'builtIn') !== has(adapter, 'separate')) return has(adapter, 'builtIn') ? 'built-in' : 'separate';
  return adapter?.integrated === false ? 'separate' : null;
}

/** This old figure has 32 bits. Cards with 4 GB or more, and some with 2, all show the same highest values. */
const oldMemory = (bytes: number | null): number | null => (bytes === null || bytes >= 0xfff00000 || bytes === 0x7ffff000 ? null : orNull(bytes));

const sameName = (a: string | null, b: string | null): boolean => !!a && !!b && tidyGraphics(a).toLowerCase() === tidyGraphics(b).toLowerCase();

type Pair = { adapter: Adapter | null; controller: Controller | null };

/**
 * Windows keeps two lists: the graphics system's own, with live figures, and the devices, with maker and driver.
 * They share only the name. Two identical cards are in both lists twice, so they stay two.
 */
export function pairUp(adapters: readonly Adapter[], controllers: readonly Controller[]): Pair[] {
  const left = [...controllers];
  const pairs: Pair[] = [];
  const unmatched: Adapter[] = [];
  for (const adapter of adapters) {
    const at = left.findIndex((controller) => sameName(controller.name, adapter.name));
    if (at >= 0) pairs.push({ adapter, controller: left.splice(at, 1)[0] as Controller });
    // The device list has this name fewer times: the graphics system lists one card twice.
    else if (!controllers.some((controller) => sameName(controller.name, adapter.name))) unmatched.push(adapter);
  }
  const [lastAdapter, lastController] = [unmatched.filter((adapter) => !has(adapter, 'software') && !isSoftwareName(adapter.name ?? '')), left];
  if (lastAdapter.length === 1 && lastController.length === 1) {
    pairs.push({ adapter: lastAdapter[0] as Adapter, controller: lastController[0] as Controller });
    return [...pairs, ...unmatched.filter((adapter) => adapter !== lastAdapter[0]).map((adapter) => ({ adapter, controller: null }))];
  }
  return [...pairs, ...unmatched.map((adapter) => ({ adapter, controller: null })), ...left.map((controller) => ({ adapter: null, controller }))];
}

const ORDER: Record<string, number> = { separate: 0, unknown: 1, 'built-in': 2, virtual: 3 };
const TURNED_OFF = 22;

export function windowsGraphics(facts: Facts, live: Live | null): Graphics[] {
  const adapters = facts.adapters.filter(
    // The graphics system also lists processors for AI, which draw nothing.
    (adapter, at) => !has(adapter, 'computeOnly') && facts.adapters.findIndex((other) => other.id === adapter.id) === at,
  );
  const controllers = facts.controllers.filter((controller) => controller.error !== TURNED_OFF);
  const cards = pairUp(adapters, controllers).map(({ adapter, controller }) => {
    const name = controller?.name?.trim() || adapter?.name?.trim() || '';
    const kind = kindOf(adapter, name);
    const now = live?.cards.find((card) => card.id === adapter?.id);
    const entry = facts.registry.find((one) => sameName(one.name, name) && !!one.driver && one.driver === controller?.driver);
    // Built-in graphics report a part of the computer's memory here, so the figure is only the card's own on a separate card.
    const own = kind === 'separate';
    const heat = now?.temperature ? now.temperature / 10 : 0;
    const graphics: Graphics = {
      model: tidyGraphics(name) || 'Graphics',
      vendor: makerOf(controller?.maker, name),
      kind,
      driver: controller?.driver?.trim() || null,
      memoryBytes: own ? (orNull(adapter?.memory) ?? orNull(entry?.memory) ?? oldMemory(controller?.memory ?? null)) : null,
      memoryUsedBytes: own ? (now?.memoryUsed ?? null) : null,
      percent: now?.percent == null ? null : Math.min(100, now.percent),
      // Drivers that do not report these write 0.
      temperature: heat >= 1 && heat <= 150 ? heat : null,
      fanRpm: now?.fan ? (now.fan <= 20_000 ? now.fan : null) : now?.fan === 0 && now.maxFan ? 0 : null,
    };
    return { graphics, software: has(adapter, 'software') || isSoftwareName(name) };
  });
  const shown = cards.some((card) => !card.software) ? cards.filter((card) => !card.software) : cards.slice(0, 1);
  const place = ({ kind }: Graphics) => ORDER[kind ?? 'unknown'] as number;
  return shown.map((card) => card.graphics).sort((a, b) => place(a) - place(b));
}
