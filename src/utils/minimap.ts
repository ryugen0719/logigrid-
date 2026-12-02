import type { CircuitGroup, CircuitNode, ViewportState } from '../types/circuit';
import { getNodeDefinition } from './gates';

export interface MinimapBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface MinimapLayout {
  contentBounds: MinimapBounds;
  bounds: MinimapBounds;
  scale: number;
  offsetX: number;
  offsetY: number;
  mapWidth: number;
  mapHeight: number;
}

export interface MinimapViewportProjection {
  /** Raw projected viewport rectangle in minimap coordinates (may extend outside map). */
  rawRect: { x: number; y: number; width: number; height: number };
  /** Clamped viewfinder rectangle inside minimap coordinates for clean rendering. */
  clampedRect: { x: number; y: number; width: number; height: number };
  /** True when the current viewport no longer shows the circuit content. */
  isOffScreen: boolean;
  /** Clamped directional indicator on the minimap edge pointing toward the current camera. */
  edgeIndicator: { x: number; y: number; angleDeg: number } | null;
}

const DEFAULT_CONTENT_BOUNDS: MinimapBounds = {
  minX: 0,
  maxX: 720,
  minY: 0,
  maxY: 440,
};

const MIN_MAP_SPAN_X = 640;
const MIN_MAP_SPAN_Y = 400;
const MAP_INSET = 10;

/**
 * Computes a stable, strictly content-derived minimap coordinate transform.
 * Because it never depends on the live camera viewport, dragging on the minimap
 * remains rock-steady and can never cause runaway panning even on an infinite canvas.
 */
export function computeMinimapLayout(
  nodes: CircuitNode[],
  groups: CircuitGroup[],
  mapWidth: number,
  mapHeight: number,
): MinimapLayout {
  let contentMinX = Infinity;
  let contentMinY = Infinity;
  let contentMaxX = -Infinity;
  let contentMaxY = -Infinity;

  for (const node of nodes) {
    const def = getNodeDefinition(node);
    contentMinX = Math.min(contentMinX, node.x);
    contentMinY = Math.min(contentMinY, node.y);
    contentMaxX = Math.max(contentMaxX, node.x + def.width);
    contentMaxY = Math.max(contentMaxY, node.y + def.height);
  }

  for (const group of groups) {
    contentMinX = Math.min(contentMinX, group.x);
    contentMinY = Math.min(contentMinY, group.y);
    contentMaxX = Math.max(contentMaxX, group.x + group.width);
    contentMaxY = Math.max(contentMaxY, group.y + group.height);
  }

  const contentBounds: MinimapBounds = Number.isFinite(contentMinX)
    ? {
        minX: contentMinX,
        maxX: contentMaxX,
        minY: contentMinY,
        maxY: contentMaxY,
      }
    : { ...DEFAULT_CONTENT_BOUNDS };

  const rawSpanX = Math.max(1, contentBounds.maxX - contentBounds.minX);
  const rawSpanY = Math.max(1, contentBounds.maxY - contentBounds.minY);
  const padX = Math.max(160, rawSpanX * 0.22);
  const padY = Math.max(130, rawSpanY * 0.22);

  let minX = contentBounds.minX - padX;
  let maxX = contentBounds.maxX + padX;
  let minY = contentBounds.minY - padY;
  let maxY = contentBounds.maxY + padY;

  if (maxX - minX < MIN_MAP_SPAN_X) {
    const cx = (minX + maxX) / 2;
    minX = cx - MIN_MAP_SPAN_X / 2;
    maxX = cx + MIN_MAP_SPAN_X / 2;
  }
  if (maxY - minY < MIN_MAP_SPAN_Y) {
    const cy = (minY + maxY) / 2;
    minY = cy - MIN_MAP_SPAN_Y / 2;
    maxY = cy + MIN_MAP_SPAN_Y / 2;
  }

  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const innerW = Math.max(1, mapWidth - MAP_INSET * 2);
  const innerH = Math.max(1, mapHeight - MAP_INSET * 2);
  const scale = Math.min(innerW / spanX, innerH / spanY);
  const offsetX = (mapWidth - spanX * scale) / 2;
  const offsetY = (mapHeight - spanY * scale) / 2;

  return {
    contentBounds,
    bounds: { minX, maxX, minY, maxY },
    scale,
    offsetX,
    offsetY,
    mapWidth,
    mapHeight,
  };
}

export function worldToMinimap(
  worldX: number,
  worldY: number,
  layout: MinimapLayout,
): { x: number; y: number } {
  return {
    x: layout.offsetX + (worldX - layout.bounds.minX) * layout.scale,
    y: layout.offsetY + (worldY - layout.bounds.minY) * layout.scale,
  };
}

/**
 * Converts a pointer coordinate inside the minimap back to world coordinates,
 * clamped to the minimap's content-derived bounds so minimap scrubbing stays controlled.
 */
export function minimapPointToWorld(
  mapX: number,
  mapY: number,
  layout: MinimapLayout,
): { x: number; y: number } {
  const rawX = layout.bounds.minX + (mapX - layout.offsetX) / layout.scale;
  const rawY = layout.bounds.minY + (mapY - layout.offsetY) / layout.scale;
  return {
    x: Math.max(layout.bounds.minX, Math.min(layout.bounds.maxX, rawX)),
    y: Math.max(layout.bounds.minY, Math.min(layout.bounds.maxY, rawY)),
  };
}

export function projectViewportToMinimap(
  viewport: ViewportState,
  canvasSize: { width: number; height: number },
  layout: MinimapLayout,
): MinimapViewportProjection {
  const zoom = Math.max(0.05, viewport.zoom);
  const cw = Math.max(1, canvasSize.width);
  const ch = Math.max(1, canvasSize.height);

  const worldLeft = -viewport.x / zoom;
  const worldTop = -viewport.y / zoom;
  const worldRight = worldLeft + cw / zoom;
  const worldBottom = worldTop + ch / zoom;

  const topLeft = worldToMinimap(worldLeft, worldTop, layout);
  const rawWidth = (worldRight - worldLeft) * layout.scale;
  const rawHeight = (worldBottom - worldTop) * layout.scale;

  const rawRect = {
    x: topLeft.x,
    y: topLeft.y,
    width: Math.max(10, rawWidth),
    height: Math.max(8, rawHeight),
  };

  const margin = 2;
  const x1 = Math.max(margin, Math.min(layout.mapWidth - margin, rawRect.x));
  const y1 = Math.max(margin, Math.min(layout.mapHeight - margin, rawRect.y));
  const x2 = Math.max(
    margin,
    Math.min(layout.mapWidth - margin, rawRect.x + rawRect.width),
  );
  const y2 = Math.max(
    margin,
    Math.min(layout.mapHeight - margin, rawRect.y + rawRect.height),
  );

  const clampedRect = {
    x: x1,
    y: y1,
    width: Math.max(0, x2 - x1),
    height: Math.max(0, y2 - y1),
  };

  // Detect whether the circuit content is effectively out of the user's current view
  const overlapX =
    Math.min(worldRight, layout.contentBounds.maxX) -
    Math.max(worldLeft, layout.contentBounds.minX);
  const overlapY =
    Math.min(worldBottom, layout.contentBounds.maxY) -
    Math.max(worldTop, layout.contentBounds.minY);
  const isOffScreen = overlapX <= 4 || overlapY <= 4;

  let edgeIndicator: { x: number; y: number; angleDeg: number } | null = null;
  if (isOffScreen) {
    const mapCenterX = layout.mapWidth / 2;
    const mapCenterY = layout.mapHeight / 2;
    const camCenterX = rawRect.x + rawRect.width / 2;
    const camCenterY = rawRect.y + rawRect.height / 2;
    const dx = camCenterX - mapCenterX;
    const dy = camCenterY - mapCenterY;
    const angleRad = Math.atan2(dy, dx);
    const padEdge = 9;
    const halfW = layout.mapWidth / 2 - padEdge;
    const halfH = layout.mapHeight / 2 - padEdge;
    const tx = Math.abs(dx) > 0.001 ? halfW / Math.abs(dx) : Infinity;
    const ty = Math.abs(dy) > 0.001 ? halfH / Math.abs(dy) : Infinity;
    const t = Math.min(tx, ty, 1);
    edgeIndicator = {
      x: mapCenterX + dx * t,
      y: mapCenterY + dy * t,
      angleDeg: (angleRad * 180) / Math.PI,
    };
  }

  return {
    rawRect,
    clampedRect,
    isOffScreen,
    edgeIndicator,
  };
}
