'use client';

import { useEffect, useRef } from 'react';
import { drawLook, type Look } from '@deskmood/core';

const WIPE_MS = 400;

type Props = {
  look: Look;
  className?: string;
  /** Wipes from the old look to the new one, like a squeegee. Off when the person prefers less motion. */
  wipe?: boolean;
};

/** A look painted by the same code that draws the wallpaper. Decorative: the name is always beside it. */
export function LookCanvas({ look, className = '', wipe = false }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const painted = useRef<Look | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    const g = canvas?.getContext('2d', { alpha: false });
    if (!canvas || !g) return;
    let frame = 0;

    const paint = (part: number) => {
      const { width, height } = canvas;
      if (!width || !height) return;
      if (part < 1 && painted.current) drawLook(g, painted.current, width, height);
      g.save();
      g.beginPath();
      g.rect(0, 0, width * part, height);
      g.clip();
      drawLook(g, look, width, height);
      g.restore();
      if (part === 1) painted.current = look;
    };
    const resize = () => {
      const width = Math.round(canvas.clientWidth * devicePixelRatio);
      const height = Math.round(canvas.clientHeight * devicePixelRatio);
      if (canvas.width === width && canvas.height === height) return;
      canvas.width = width;
      canvas.height = height;
      cancelAnimationFrame(frame);
      paint(1);
    };

    resize();
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (wipe && painted.current && painted.current !== look && !still) {
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, Math.max(0, (now - start) / WIPE_MS));
        paint(t === 1 ? 1 : 1 - (1 - t) ** 3);
        if (t < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    } else {
      paint(1);
    }

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [look, wipe]);

  return <canvas ref={ref} aria-hidden className={`block ${className}`} />;
}

/** The shape of this computer's main screen, so previews are not cropped differently from the real thing. */
export const screenShape = (): string => `${window.screen.width} / ${window.screen.height}`;
