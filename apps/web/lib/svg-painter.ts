import { drawLook, type Look, type Painter } from '@deskmood/core';

export type Shape = { d: string; fill?: string; stroke?: string; strokeWidth?: number; transform?: string };

const round = (n: number) => Math.round(n * 10) / 10;

/** Records what drawLook paints as SVG paths, so pages are painted before any script runs. */
class SvgPainter implements Painter {
  readonly shapes: Shape[] = [];
  fillStyle: unknown = '';
  strokeStyle: unknown = '';
  lineWidth = 1;
  lineJoin = 'miter';
  private path = '';
  private transform = '';
  private readonly saved: string[] = [];

  save() {
    this.saved.push(this.transform);
  }
  restore() {
    this.transform = this.saved.pop() ?? '';
  }
  translate(x: number, y: number) {
    this.transform += `translate(${round(x)} ${round(y)})`;
  }
  rotate(radians: number) {
    this.transform += `rotate(${round((radians * 180) / Math.PI)})`;
  }
  beginPath() {
    this.path = '';
  }
  moveTo(x: number, y: number) {
    this.path += `M${round(x)} ${round(y)}`;
  }
  lineTo(x: number, y: number) {
    this.path += `L${round(x)} ${round(y)}`;
  }
  closePath() {
    this.path += 'Z';
  }
  arc(x: number, y: number, r: number, start: number, end: number) {
    // SVG has no full-circle arc, so a circle is two halves. Looks only use full circles.
    if (Math.abs(end - start) < Math.PI * 2) throw new Error('Partial arcs are not supported');
    // It must end exactly where it began: any gap is closed by a tiny line, which a thick stroke shows as a notch.
    const [left, right, middle, radius] = [x - r, x + r, y, r].map(round);
    this.path += `M${left} ${middle}A${radius} ${radius} 0 0 0 ${right} ${middle}A${radius} ${radius} 0 0 0 ${left} ${middle}Z`;
  }
  fill() {
    this.add({ d: this.path, fill: String(this.fillStyle) });
  }
  stroke() {
    this.add({ d: this.path, fill: 'none', stroke: String(this.strokeStyle), strokeWidth: round(this.lineWidth) });
  }
  fillRect(x: number, y: number, w: number, h: number) {
    this.add({ d: `M${round(x)} ${round(y)}h${round(w)}v${round(h)}h${round(-w)}Z`, fill: String(this.fillStyle) });
  }
  private add(shape: Shape) {
    this.shapes.push(this.transform ? { ...shape, transform: this.transform } : shape);
  }
}

export function lookShapes(look: Look, width: number, height: number): Shape[] {
  const painter = new SvgPainter();
  drawLook(painter, look, width, height);
  return painter.shapes;
}

/** A complete SVG file, for the site icon. */
export function lookSvg(look: Look, size: number): string {
  const paths = lookShapes(look, size, size).map(({ strokeWidth, ...rest }) => {
    const attributes = Object.entries({ ...rest, 'stroke-width': strokeWidth }).filter(([, v]) => v !== undefined);
    return `<path ${attributes.map(([k, v]) => `${k}="${v}"`).join(' ')}/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">${paths.join('')}</svg>`;
}
