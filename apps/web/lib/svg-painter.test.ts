import { describe, expect, it } from 'vitest';
import { BUILT_IN_LOOKS, DEFAULT_LOOK } from '@deskmood/core';
import { lookShapes, lookSvg } from './svg-painter';

describe('lookShapes', () => {
  it.each(BUILT_IN_LOOKS)('draws $name with its own colours only', (look) => {
    const shapes = lookShapes(look, 1600, 1000);
    const allowed = new Set([look.base, ...look.stripes, 'none']);
    expect(shapes[0]).toEqual({ d: 'M0 0h1600v1000h-1600Z', fill: look.base });
    for (const { d, fill, stroke } of shapes) {
      expect(d).not.toMatch(/NaN|Infinity/);
      expect(allowed).toContain(fill);
      if (stroke) expect(allowed).toContain(stroke);
    }
    for (const stripe of look.stripes) {
      expect(shapes.some(({ fill, stroke }) => fill === stripe || stroke === stripe)).toBe(true);
    }
  });

  it('gives the same shapes every time, so the server and the browser agree', () => {
    expect(lookShapes(DEFAULT_LOOK, 800, 1280)).toEqual(lookShapes(DEFAULT_LOOK, 800, 1280));
  });

  it('ends every circle exactly where it began', () => {
    const circles = BUILT_IN_LOOKS.flatMap((look) => lookShapes({ ...look, pattern: 'hoops' }, 1600, 1011)).filter(
      ({ stroke }) => stroke,
    );
    expect(circles.length).toBeGreaterThan(BUILT_IN_LOOKS.length);
    for (const { d } of circles) expect(d).toMatch(/^M(\S+ [\d.]+)A.+ \1Z$/);
  });

  it('writes a complete SVG file', () => {
    const svg = lookSvg(DEFAULT_LOOK, 64);
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 64 64">/);
    expect(svg).toContain(DEFAULT_LOOK.base);
    expect(svg).not.toContain('undefined');
  });
});
