import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ThemeMode, ViewportState } from '../types/circuit';
import { GRID_SIZE } from '../utils/gates';
import { computeGridMetrics } from '../utils/gridRender';
import { CANVAS_THEMES } from '../utils/theme';

interface InfiniteGridCanvasProps {
  viewport: ViewportState;
  theme: ThemeMode;
}

/**
 * Hardware-friendly HiDPI 2D canvas background for the infinite drafting grid.
 * Draws dots and major lines directly from world coordinates (`wx * zoom + x`)
 * using sub-pixel anti-aliasing, completely eliminating CSS `background-size`
 * integer tile-rounding jitter during mobile/tablet pinch-zooming.
 */
export function InfiniteGridCanvas({ viewport, theme }: InfiniteGridCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (!parent) return;

    const measure = () => {
      const rect = parent.getBoundingClientRect();
      const nextW = Math.max(1, Math.round(rect.width));
      const nextH = Math.max(1, Math.round(rect.height));
      setSize((prev) =>
        prev.width === nextW && prev.height === nextH
          ? prev
          : { width: nextW, height: nextH },
      );
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(parent);
    window.addEventListener('resize', measure, { passive: true });
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  // Draw synchronously in layout phase so the grid stays frame-locked to SVG transforms
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || size.width <= 0 || size.height <= 0) return;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const pixelW = Math.round(size.width * dpr);
    const pixelH = Math.round(size.height * dpr);
    if (canvas.width !== pixelW || canvas.height !== pixelH) {
      canvas.width = pixelW;
      canvas.height = pixelH;
    }

    const palette = CANVAS_THEMES[theme];
    const metrics = computeGridMetrics(viewport, size.width, size.height, GRID_SIZE);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = palette.canvasBg;
    ctx.fillRect(0, 0, size.width, size.height);

    // 1. Major drafting grid lines (sub-pixel smooth, exact world-space alignment)
    ctx.beginPath();
    ctx.strokeStyle = palette.gridMajor;
    ctx.lineWidth = 1;
    for (
      let wx = metrics.majorStartX;
      wx <= metrics.majorEndX;
      wx += metrics.majorWorldStep
    ) {
      const sx = wx * viewport.zoom + viewport.x;
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, size.height);
    }
    for (
      let wy = metrics.majorStartY;
      wy <= metrics.majorEndY;
      wy += metrics.majorWorldStep
    ) {
      const sy = wy * viewport.zoom + viewport.y;
      ctx.moveTo(0, sy);
      ctx.lineTo(size.width, sy);
    }
    ctx.stroke();

    // 2. Minor grid dots (smoothly anti-aliased sub-pixel circles at exact world multiples of 20)
    if (metrics.minorDotAlpha > 0.01) {
      const r = metrics.dotRadius;
      const step = metrics.minorWorldStep;
      ctx.save();
      ctx.globalAlpha = metrics.minorDotAlpha;
      ctx.fillStyle = palette.gridDot;
      ctx.beginPath();
      for (let wy = metrics.minorStartY; wy <= metrics.minorEndY; wy += step) {
        const sy = wy * viewport.zoom + viewport.y;
        if (sy < -r || sy > size.height + r) continue;
        for (let wx = metrics.minorStartX; wx <= metrics.minorEndX; wx += step) {
          const sx = wx * viewport.zoom + viewport.x;
          if (sx < -r || sx > size.width + r) continue;
          ctx.moveTo(sx + r, sy);
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
        }
      }
      ctx.fill();
      ctx.restore();
    }
  }, [size.width, size.height, viewport.x, viewport.y, viewport.zoom, theme]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="infinite-grid-canvas"
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none block"
    />
  );
}
