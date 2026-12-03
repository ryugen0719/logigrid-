export interface GridMetrics {
  /** World-space step between minor dots (e.g. 20) */
  minorWorldStep: number;
  /** World-space step between major grid lines (e.g. 100 or 500 when zoomed far out) */
  majorWorldStep: number;
  /** Smooth 0..1 opacity for minor dots so they fade cleanly instead of popping */
  minorDotAlpha: number;
  /** Smooth sub-pixel dot radius in CSS pixels */
  dotRadius: number;
  /** First/last world coordinates for visible minor grid dots */
  minorStartX: number;
  minorEndX: number;
  minorStartY: number;
  minorEndY: number;
  /** First/last world coordinates for visible major grid lines */
  majorStartX: number;
  majorEndX: number;
  majorStartY: number;
  majorEndY: number;
}

/**
 * Computes exact, drift-free visible world-space grid bounds and smooth zoom fade
 * parameters matching SVG `translate(viewport.x, viewport.y) scale(viewport.zoom)`.
 */
export function computeGridMetrics(
  viewport: { x: number; y: number; zoom: number },
  width: number,
  height: number,
  baseGridSize: number,
): GridMetrics {
  const safeZoom = Math.max(0.05, viewport.zoom);
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);

  const minorWorldStep = baseGridSize;
  const minorScreenStep = minorWorldStep * safeZoom;

  // Step up major lines cleanly when zoomed very far out so grid lines never crowd
  const baseMajor = baseGridSize * 5;
  const majorWorldStep =
    baseMajor * safeZoom < 28 ? baseMajor * 5 : baseMajor;

  // Smooth fade between 7px and 15px screen spacing (eliminates abrupt pop-in/out while pinching)
  const minorDotAlpha = Math.max(
    0,
    Math.min(1, (minorScreenStep - 7) / 8),
  );

  // Gently scale dot radius with zoom for consistent visual weight across HiDPI screens
  const dotRadius = Math.max(0.85, Math.min(1.5, 0.95 * Math.sqrt(safeZoom)));

  const worldMinX = -viewport.x / safeZoom;
  const worldMaxX = (safeW - viewport.x) / safeZoom;
  const worldMinY = -viewport.y / safeZoom;
  const worldMaxY = (safeH - viewport.y) / safeZoom;

  const minorStartX = Math.floor(worldMinX / minorWorldStep) * minorWorldStep;
  const minorEndX = Math.ceil(worldMaxX / minorWorldStep) * minorWorldStep;
  const minorStartY = Math.floor(worldMinY / minorWorldStep) * minorWorldStep;
  const minorEndY = Math.ceil(worldMaxY / minorWorldStep) * minorWorldStep;

  const majorStartX = Math.floor(worldMinX / majorWorldStep) * majorWorldStep;
  const majorEndX = Math.ceil(worldMaxX / majorWorldStep) * majorWorldStep;
  const majorStartY = Math.floor(worldMinY / majorWorldStep) * majorWorldStep;
  const majorEndY = Math.ceil(worldMaxY / majorWorldStep) * majorWorldStep;

  return {
    minorWorldStep,
    majorWorldStep,
    minorDotAlpha,
    dotRadius,
    minorStartX,
    minorEndX,
    minorStartY,
    minorEndY,
    majorStartX,
    majorEndX,
    majorStartY,
    majorEndY,
  };
}
