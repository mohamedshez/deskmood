import { BRAND, type Capability, type Platform, type Snapshot } from '@deskmood/core';
import type { Support } from './os/types';

type Known = {
  platform: Platform;
  limits: { wallpaper: Support; appearance: Support };
  snapshot: Snapshot | null;
  packaged: boolean;
};

const ready = (detail: string): Support => ({ state: 'ready', detail });
const limited = (detail: string): Support => ({ state: 'limited', detail });
const unavailable = (detail: string): Support => ({ state: 'unavailable', detail });
const NOT_READ = unavailable('This has not been read yet.');

function temperatures(snapshot: Snapshot, platform: Platform): Support {
  const processor = snapshot.cpu.temperature !== null;
  const graphics = snapshot.gpus.some((gpu) => gpu.temperature !== null);
  if (processor && graphics) return ready('This computer reports the temperature of the processor and the graphics.');
  if (processor) return limited('This computer reports the temperature of the processor only.');
  // Reading it on Windows needs a driver with full access to the computer, which this app does not install.
  const without = platform === 'windows' ? ' Windows does not share the temperature of the processor with apps.' : '';
  if (graphics) return limited(`This computer reports the temperature of the graphics only.${without}`);
  if (without) return unavailable(`The graphics report no temperature.${without}`);
  return unavailable('This computer does not share its temperatures with apps.');
}

function graphics(snapshot: Snapshot): Support {
  if (snapshot.gpus.some((gpu) => gpu.percent !== null)) return ready('This computer reports how busy its graphics are.');
  if (snapshot.gpus.length > 0) return limited('The name of the graphics is known, but not how busy they are.');
  return unavailable('No graphics hardware was reported.');
}

export function describeCapabilities({ platform, limits, snapshot, packaged }: Known): Capability[] {
  return [
    { id: 'wallpaper', label: 'Wallpaper', ...limits.wallpaper },
    { id: 'appearance', label: 'Light and dark mode', ...limits.appearance },
    {
      id: 'widgets',
      label: 'Widgets',
      ...(platform === 'linux'
        ? limited('Widgets run through X11, so on some desktops they may not stay exactly where you put them.')
        : ready('Widgets can sit anywhere on any screen.')),
    },
    { id: 'click-through', label: 'Click-through widgets', ...ready('Clicks can pass through a widget to what is behind it.') },
    { id: 'temperatures', label: 'Temperatures', ...(snapshot ? temperatures(snapshot, platform) : NOT_READ) },
    { id: 'gpu', label: 'Graphics use', ...(snapshot ? graphics(snapshot) : NOT_READ) },
    {
      id: 'battery',
      label: 'Battery',
      ...(!snapshot ? NOT_READ : snapshot.battery ? ready('Battery level and charging are reported.') : unavailable('This computer has no battery.')),
    },
    {
      id: 'launch-at-login',
      label: 'Open at login',
      ...(packaged ? ready(`${BRAND.name} can open quietly when you log in.`) : unavailable('Only the installed app can open at login.')),
    },
  ];
}
