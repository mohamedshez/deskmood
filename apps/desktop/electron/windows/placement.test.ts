import { defaultSettings } from '@deskmood/core';
import { describe, expect, it } from 'vitest';
import { keepOnScreen, placeWidgets } from './placement';

const main = { x: 0, y: 25, width: 1440, height: 875 };
const left = { x: -1920, y: 0, width: 1920, height: 1080 };

describe('placeWidgets', () => {
  it('stacks widgets on the right without overlap and centres the strip', () => {
    const places = placeWidgets(defaultSettings().widgets, [main], main);
    expect(places.clock).toEqual({ x: 1164, y: 41, width: 260, height: 120 });
    expect(places.system.y).toBe(places.clock.y + places.clock.height + 16);
    expect(places.hud).toEqual({ x: 510, y: 41, width: 420, height: 40 });
  });

  it('uses a chosen place on any screen, and the usual one when that screen is gone', () => {
    const { widgets } = defaultSettings();
    Object.assign(widgets.clock, { x: -500, y: 300, scale: 1.5 });
    expect(placeWidgets(widgets, [main, left], main).clock).toEqual({ x: -500, y: 300, width: 390, height: 180 });
    expect(placeWidgets(widgets, [main], main).clock).toEqual({ x: 1034, y: 41, width: 390, height: 180 });
  });
});

it('pulls a widget back onto the screen it is mostly on', () => {
  expect(keepOnScreen({ x: 1400, y: 890, width: 260, height: 120 }, [left, main])).toEqual({ x: 1180, y: 780, width: 260, height: 120 });
  expect(keepOnScreen({ x: -200, y: 5, width: 260, height: 120 }, [main, left])).toEqual({ x: -260, y: 5, width: 260, height: 120 });
  expect(keepOnScreen({ x: 5000, y: 5000, width: 10, height: 10 }, [main, left])).toBeNull();
});
