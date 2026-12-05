import type { CircuitGroup, CircuitNode, CircuitWire, ViewportState } from '../types/circuit';
import { getNodeDefinition } from './gates';

export const MIN_CANVAS_ZOOM = 0.15;
export const MAX_CANVAS_ZOOM = 2.4;
/**
 * Below 35% zoom, fine-grained port wiring and 1-tap switch flips are high-risk
 * misoperation vectors (a 120x80 gate is smaller than 42x28px on screen).
 * Entering Overview Guard disables accidental port/wire-handle hits and raises
 * drag deadzones so users can pan, select, and reorganize safely.
 */
export const OVERVIEW_GUARD_ZOOM = 0.35;

export interface ZoomInteractionPolicy {
  isOverviewGuard: boolean;
  allowPortHit: boolean;
  showWireHandles: boolean;
  allowWireDoubleClickReroute: boolean;
  allowNodeToggleOnTap: boolean;
  allowCustomNodeDoubleClickOpen: boolean;
  showRerouteBranchHandle: boolean;
  nodeDragDeadzonePx: number;
  wirePanDeadzonePx: number;
}

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1;
  return Math.min(MAX_CANVAS_ZOOM, Math.max(MIN_CANVAS_ZOOM, zoom));
}

export function getZoomInteractionPolicy(
  zoom: number,
  options: {
    readOnly?: boolean;
    hasPendingConnection?: boolean;
  } = {},
): ZoomInteractionPolicy {
  const safeZoom = clampZoom(zoom);
  const isOverviewGuard = safeZoom < OVERVIEW_GUARD_ZOOM;
  const readOnly = Boolean(options.readOnly);
  const hasPendingConnection = Boolean(options.hasPendingConnection);

  return {
    isOverviewGuard,
    allowPortHit: !isOverviewGuard || hasPendingConnection,
    showWireHandles: !isOverviewGuard,
    allowWireDoubleClickReroute: !isOverviewGuard,
    allowNodeToggleOnTap: readOnly || !isOverviewGuard,
    allowCustomNodeDoubleClickOpen: !isOverviewGuard,
    showRerouteBranchHandle: !isOverviewGuard,
    nodeDragDeadzonePx: isOverviewGuard ? 11 : 6,
    wirePanDeadzonePx: 6,
  };
}

/**
 * Computes a zoom-appropriate port hit radius in world coordinates that stays
 * easy to grab at normal zoom without swallowing the entire gate body as zoom decreases.
 */
export function getPortHitRadiusWorld(zoom: number, portCount: number): number {
  const safeZoom = Math.max(0.35, clampZoom(zoom));
  if (portCount >= 4) {
    return Math.max(9.5, Math.min(12, 10.5 / safeZoom));
  }
  return Math.max(14, Math.min(20, 16 / safeZoom));
}

export interface WheelEventLike {
  deltaX: number;
  deltaY: number;
  deltaMode: number;
  ctrlKey: boolean;
  metaKey: boolean;
}

/**
 * Cross-device wheel/trackpad handler:
 * - Trackpad pinch (`ctrlKey` / `metaKey`): smooth proportional zoom toward cursor.
 * - Trackpad 2D pan (`!ctrlKey && !metaKey && deltaMode === 0 && Math.abs(deltaX) >= 1`):
 *   pans smoothly without accidentally zooming.
 * - Vertical mouse wheel / vertical scroll: smooth delta-proportional zoom toward cursor
 *   with per-event clamping so sensitive trackpads never jump 15% <-> 240% in one flick.
 */
export function computeWheelViewportUpdate(
  viewport: ViewportState,
  wheel: WheelEventLike,
  pointerLocal: { x: number; y: number },
): ViewportState {
  const lineUnit = wheel.deltaMode === 1 ? 16 : wheel.deltaMode === 2 ? 240 : 1;
  const dx = wheel.deltaX * lineUnit;
  const dy = wheel.deltaY * lineUnit;

  const isPinchZoom = wheel.ctrlKey || wheel.metaKey;
  const isTrackpadHorizontalPan =
    !isPinchZoom && wheel.deltaMode === 0 && Math.abs(dx) >= 1;

  if (isTrackpadHorizontalPan) {
    return {
      ...viewport,
      x: viewport.x - dx,
      y: viewport.y - dy,
    };
  }

  // Clamp single wheel tick so fast trackpad inertia stays controllable
  const clampedDy = Math.max(-140, Math.min(140, dy));
  const sensitivity = isPinchZoom ? 0.0042 : 0.00145;
  const factor = Math.exp(-clampedDy * sensitivity);
  const nextZoom = clampZoom(viewport.zoom * factor);

  const worldX = (pointerLocal.x - viewport.x) / viewport.zoom;
  const worldY = (pointerLocal.y - viewport.y) / viewport.zoom;

  return {
    zoom: nextZoom,
    x: pointerLocal.x - worldX * nextZoom,
    y: pointerLocal.y - worldY * nextZoom,
  };
}

export interface WorldBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export function computeSelectionWorldBounds(
  nodes: CircuitNode[],
  wires: CircuitWire[],
  groups: CircuitGroup[],
  selectedNodeIds: Set<string>,
  selectedWireIds: Set<string>,
  selectedGroupId: string | null,
): WorldBounds | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const includeNode = (n: CircuitNode) => {
    const def = getNodeDefinition(n);
    if (n.x < minX) minX = n.x;
    if (n.y < minY) minY = n.y;
    if (n.x + def.width > maxX) maxX = n.x + def.width;
    if (n.y + def.height > maxY) maxY = n.y + def.height;
  };

  if (selectedNodeIds.size > 0) {
    for (const n of nodes) {
      if (selectedNodeIds.has(n.id)) includeNode(n);
    }
  }

  if (selectedWireIds.size > 0) {
    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    for (const w of wires) {
      if (!selectedWireIds.has(w.id)) continue;
      const from = nodeMap.get(w.fromNodeId);
      const to = nodeMap.get(w.toNodeId);
      if (from) includeNode(from);
      if (to) includeNode(to);
    }
  }

  if (selectedGroupId && !Number.isFinite(minX)) {
    const group = groups.find((g) => g.id === selectedGroupId);
    if (group) {
      minX = group.x;
      minY = group.y;
      maxX = group.x + group.width;
      maxY = group.y + group.height;
    }
  }

  if (!Number.isFinite(minX)) return null;
  return { minX, minY, maxX, maxY };
}

export function computeFocusViewportForBounds(
  bounds: WorldBounds,
  canvasSize: { width: number; height: number },
  options: {
    paddingPx?: number;
    maxFocusZoom?: number;
    minFocusZoom?: number;
    leftInsetPx?: number;
    topInsetPx?: number;
  } = {},
): ViewportState {
  const paddingPx = options.paddingPx ?? 96;
  const maxFocusZoom = options.maxFocusZoom ?? 1.05;
  const minFocusZoom = options.minFocusZoom ?? 0.45;
  const leftInsetPx = options.leftInsetPx ?? 0;
  const topInsetPx = options.topInsetPx ?? 56;

  const usableW = Math.max(220, canvasSize.width - leftInsetPx - paddingPx * 2);
  const usableH = Math.max(180, canvasSize.height - topInsetPx - paddingPx * 2);

  const boundsW = Math.max(80, bounds.maxX - bounds.minX);
  const boundsH = Math.max(60, bounds.maxY - bounds.minY);

  const fitZoom = Math.min(usableW / boundsW, usableH / boundsH);
  const zoom = clampZoom(Math.min(maxFocusZoom, Math.max(minFocusZoom, fitZoom)));

  const centerWorldX = (bounds.minX + bounds.maxX) / 2;
  const centerWorldY = (bounds.minY + bounds.maxY) / 2;

  const targetCenterScreenX = leftInsetPx + (canvasSize.width - leftInsetPx) / 2;
  const targetCenterScreenY = topInsetPx + (canvasSize.height - topInsetPx) / 2;

  return {
    zoom,
    x: targetCenterScreenX - centerWorldX * zoom,
    y: targetCenterScreenY - centerWorldY * zoom,
  };
}
