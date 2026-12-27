import type { Look } from './schema';

/** The parts of a 2D canvas this file uses, so it works with a page canvas, an offscreen canvas or a test double. */
export type Painter = Pick<
  CanvasRenderingContext2D,
  'save' | 'restore' | 'beginPath' | 'moveTo' | 'lineTo' | 'arc' | 'closePath' | 'fill' | 'stroke' | 'fillRect' | 'translate' | 'rotate'
> & { fillStyle: unknown; strokeStyle: unknown; lineWidth: number; lineJoin: string };

/** Stripe widths relative to each other. Uneven on purpose: even stripes read as a flag. */
const WEIGHTS = [1, 0.62, 0.34, 0.2];
const GAP = 0.16;

type Band = { colour: string; from: number; to: number };

/** Lays the stripes side by side, starting at 0, in units of `unit`. */
export function bands(look: Look, unit: number): Band[] {
  let at = 0;
  return look.stripes.map((colour, i) => {
    const size = (WEIGHTS[i] ?? 0.2) * unit;
    const band = { colour, from: at, to: at + size };
    at += size + GAP * unit;
    return band;
  });
}

/** Draws a look, filling a width by height area. Same input, same picture, at any size. */
export function drawLook(g: Painter, look: Look, width: number, height: number): void {
  const short = Math.min(width, height);
  const reach = Math.hypot(width, height);
  const set = bands(look, short * 0.17 * look.scale);
  const total = set.at(-1)?.to ?? 0;
  const cx = width * look.position;
  const cy = height / 2;

  g.save();
  g.fillStyle = look.base;
  g.fillRect(0, 0, width, height);

  switch (look.pattern) {
    case 'sash': {
      g.translate(cx, cy);
      g.rotate(Math.PI * 0.18);
      for (const b of set) {
        g.fillStyle = b.colour;
        g.fillRect(b.from - total / 2, -reach, b.to - b.from, reach * 2);
      }
      break;
    }
    case 'pinstripe': {
      const top = height * look.position;
      for (const b of set) {
        // Horizontal bands, each doubled by a hairline above it, like coach lining.
        const y = top + (b.from - total / 2) * 0.8;
        const size = (b.to - b.from) * 0.55;
        g.fillStyle = b.colour;
        g.fillRect(0, y, width, size);
        g.fillRect(0, y - short * 0.012, width, Math.max(1, short * 0.004));
      }
      break;
    }
    case 'split': {
      // A solid hull below, with the remaining stripes riding on the waterline.
      const line = height * look.position;
      const slope = height * 0.16;
      const slab = (offset: number, size: number, colour: string) => {
        g.fillStyle = colour;
        g.beginPath();
        g.moveTo(0, line + slope / 2 + offset);
        g.lineTo(width, line - slope / 2 + offset);
        g.lineTo(width, line - slope / 2 + offset + size);
        g.lineTo(0, line + slope / 2 + offset + size);
        g.closePath();
        g.fill();
      };
      const [hull, ...rest] = set;
      if (hull) slab(0, height * 2, hull.colour);
      let up = 0;
      for (const b of rest) {
        const size = (b.to - b.from) * 0.7;
        up += size + short * 0.022;
        slab(-up, size, b.colour);
      }
      break;
    }
    case 'chevron': {
      g.lineJoin = 'miter';
      const arm = reach;
      for (const b of set) {
        const x = cx + total / 2 - b.from;
        const w = b.to - b.from;
        g.fillStyle = b.colour;
        g.beginPath();
        g.moveTo(x, cy);
        g.lineTo(x - arm * 0.62, cy - arm);
        g.lineTo(x - arm * 0.62 - w, cy - arm);
        g.lineTo(x - w, cy);
        g.lineTo(x - arm * 0.62 - w, cy + arm);
        g.lineTo(x - arm * 0.62, cy + arm);
        g.closePath();
        g.fill();
      }
      break;
    }
    case 'hoops': {
      const inner = short * 0.42;
      for (const b of set) {
        g.strokeStyle = b.colour;
        g.lineWidth = b.to - b.from;
        g.beginPath();
        g.arc(cx, height * 1.02, inner + (b.from + b.to) / 2, 0, Math.PI * 2);
        g.stroke();
      }
      break;
    }
    case 'roundel': {
      // Stripes run behind a painted disc, as on a race number.
      for (const b of set) {
        g.fillStyle = b.colour;
        g.fillRect(0, cy + b.from - total / 2, width, b.to - b.from);
      }
      const r = short * 0.3 * Math.sqrt(look.scale);
      g.fillStyle = look.base;
      g.beginPath();
      g.arc(cx, cy, r * 1.14, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = look.stripes[0]!;
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.fill();
      break;
    }
  }
  g.restore();
}
