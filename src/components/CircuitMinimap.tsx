import { useMemo, useRef } from 'react';
import type React from 'react';
import type {
  CircuitGroup,
  CircuitNode,
  ViewportState,
} from '../types/circuit';
import { WORLD_BOUNDS } from '../utils/circuitOps';
import { getNodeDefinition } from '../utils/gates';

interface CircuitMinimapProps {
  nodes: CircuitNode[];
  groups: CircuitGroup[];
  nodeValues: Record<string, 0 | 1>;
  selectedNodeIds: Set<string>;
  viewport: ViewportState;
  canvasSize: { width: number; height: number };
  onPanToWorld: (worldX: number, worldY: number) => void;
}

const MAP_W = 148;
const MAP_H = 88;
const PAD = 140;

interface MinimapTransform {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  scale: number;
  offsetX: number;
  offsetY: number;
}

export function CircuitMinimap({
  nodes,
  groups,
  nodeValues,
  selectedNodeIds,
  viewport,
  canvasSize,
  onPanToWorld,
}: CircuitMinimapProps) {
  const draggingRef = useRef(false);
  const frozenTransformRef = useRef<MinimapTransform | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  // Bounds are derived strictly from circuit content (clamped to WORLD_BOUNDS)
  // so dragging the minimap can never trigger runaway infinite expansion.
  const { bounds, contentBounds } = useMemo(() => {
    let cMinX = Infinity;
    let cMinY = Infinity;
    let cMaxX = -Infinity;
    let cMaxY = -Infinity;

    for (const n of nodes) {
      const def = getNodeDefinition(n);
      cMinX = Math.min(cMinX, n.x);
      cMinY = Math.min(cMinY, n.y);
      cMaxX = Math.max(cMaxX, n.x + def.width);
      cMaxY = Math.max(cMaxY, n.y + def.height);
    }
    for (const g of groups) {
      cMinX = Math.min(cMinX, g.x);
      cMinY = Math.min(cMinY, g.y);
      cMaxX = Math.max(cMaxX, g.x + g.width);
      cMaxY = Math.max(cMaxY, g.y + g.height);
    }

    const hasContent = Number.isFinite(cMinX);
    if (!hasContent) {
      return {
        bounds: {
          minX: WORLD_BOUNDS.minX,
          minY: WORLD_BOUNDS.minY,
          maxX: WORLD_BOUNDS.maxX,
          maxY: WORLD_BOUNDS.maxY,
          width: WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX,
          height: WORLD_BOUNDS.maxY - WORLD_BOUNDS.minY,
        },
        contentBounds: null,
      };
    }

    const minX = Math.max(WORLD_BOUNDS.minX, cMinX - PAD);
    const minY = Math.max(WORLD_BOUNDS.minY, cMinY - PAD);
    const maxX = Math.min(WORLD_BOUNDS.maxX, cMaxX + PAD);
    const maxY = Math.min(WORLD_BOUNDS.maxY, cMaxY + PAD);

    const width = Math.max(640, maxX - minX);
    const height = Math.max(400, maxY - minY);
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    const finalMinX = Math.max(WORLD_BOUNDS.minX, centerX - width / 2);
    const finalMinY = Math.max(WORLD_BOUNDS.minY, centerY - height / 2);
    const finalMaxX = Math.min(WORLD_BOUNDS.maxX, finalMinX + width);
    const finalMaxY = Math.min(WORLD_BOUNDS.maxY, finalMinY + height);

    return {
      bounds: {
        minX: finalMinX,
        minY: finalMinY,
        maxX: finalMaxX,
        maxY: finalMaxY,
        width: Math.max(1, finalMaxX - finalMinX),
        height: Math.max(1, finalMaxY - finalMinY),
      },
      contentBounds: { minX: cMinX, minY: cMinY, maxX: cMaxX, maxY: cMaxY },
    };
  }, [nodes, groups]);

  const scale = Math.min((MAP_W - 8) / bounds.width, (MAP_H - 8) / bounds.height);
  const offsetX = (MAP_W - bounds.width * scale) / 2;
  const offsetY = (MAP_H - bounds.height * scale) / 2;

  const toMapX = (wx: number) => offsetX + (wx - bounds.minX) * scale;
  const toMapY = (wy: number) => offsetY + (wy - bounds.minY) * scale;

  const panFromClientPoint = (
    clientX: number,
    clientY: number,
    tx: MinimapTransform,
  ) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const mx = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const my = Math.max(0, Math.min(rect.height, clientY - rect.top));
    const rawWx = (mx - tx.offsetX) / tx.scale + tx.minX;
    const rawWy = (my - tx.offsetY) / tx.scale + tx.minY;
    const wx = Math.max(tx.minX, Math.min(tx.maxX, rawWx));
    const wy = Math.max(tx.minY, Math.min(tx.maxY, rawWy));
    onPanToWorld(wx, wy);
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    const snapshot: MinimapTransform = {
      minX: bounds.minX,
      minY: bounds.minY,
      maxX: bounds.maxX,
      maxY: bounds.maxY,
      scale,
      offsetX,
      offsetY,
    };
    frozenTransformRef.current = snapshot;
    panFromClientPoint(e.clientX, e.clientY, snapshot);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current || !frozenTransformRef.current) return;
    e.stopPropagation();
    panFromClientPoint(e.clientX, e.clientY, frozenTransformRef.current);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current) return;
    e.stopPropagation();
    draggingRef.current = false;
    frozenTransformRef.current = null;
  };

  const vpWorldX = -viewport.x / viewport.zoom;
  const vpWorldY = -viewport.y / viewport.zoom;
  const vpWorldW = canvasSize.width > 0 ? canvasSize.width / viewport.zoom : 800;
  const vpWorldH = canvasSize.height > 0 ? canvasSize.height / viewport.zoom : 500;

  // Clamp visible viewport rectangle within minimap bounds so it stays legible
  const clampedVpX1 = Math.max(bounds.minX, Math.min(bounds.maxX, vpWorldX));
  const clampedVpY1 = Math.max(bounds.minY, Math.min(bounds.maxY, vpWorldY));
  const clampedVpX2 = Math.max(bounds.minX, Math.min(bounds.maxX, vpWorldX + vpWorldW));
  const clampedVpY2 = Math.max(bounds.minY, Math.min(bounds.maxY, vpWorldY + vpWorldH));
  const vpMapW = Math.max(8, (clampedVpX2 - clampedVpX1) * scale);
  const vpMapH = Math.max(6, (clampedVpY2 - clampedVpY1) * scale);

  const viewportCoversAllContent =
    contentBounds !== null &&
    vpWorldX <= contentBounds.minX &&
    vpWorldX + vpWorldW >= contentBounds.maxX &&
    vpWorldY <= contentBounds.minY &&
    vpWorldY + vpWorldH >= contentBounds.maxY;
  const showViewportWindow = !viewportCoversAllContent;

  return (
    <svg
      ref={svgRef}
      width={MAP_W}
      height={MAP_H}
      aria-label="回路の全体ナビゲーション"
      data-testid="circuit-minimap"
      className="hidden sm:block absolute bottom-3 left-3 z-20 bg-transparent cursor-crosshair select-none touch-none"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {/* Group regions */}
      {groups.map((g) => (
        <rect
          key={g.id}
          x={toMapX(g.x)}
          y={toMapY(g.y)}
          width={Math.max(4, g.width * scale)}
          height={Math.max(4, g.height * scale)}
          rx={1.5}
          fill="rgba(244, 244, 245, 0.05)"
          stroke="rgba(244, 244, 245, 0.14)"
          strokeWidth={0.75}
        />
      ))}

      {/* Circuit nodes */}
      {nodes.map((n) => {
        const def = getNodeDefinition(n);
        const isSel = selectedNodeIds.has(n.id);
        const isHigh = (nodeValues[n.id] ?? 0) === 1;
        return (
          <rect
            key={n.id}
            x={toMapX(n.x)}
            y={toMapY(n.y)}
            width={Math.max(3.5, def.width * scale)}
            height={Math.max(2.5, def.height * scale)}
            rx={1}
            fill={isSel ? '#60A5FA' : isHigh ? '#F59E0B' : '#71717A'}
            opacity={isSel || isHigh ? 0.95 : 0.75}
          />
        );
      })}

      {/* Viewport window indicator */}
      {showViewportWindow && (
        <rect
          x={toMapX(clampedVpX1)}
          y={toMapY(clampedVpY1)}
          width={vpMapW}
          height={vpMapH}
          rx={1.5}
          fill="rgba(244, 244, 245, 0.08)"
          stroke="rgba(244, 244, 245, 0.30)"
          strokeWidth={1}
        />
      )}
    </svg>
  );
}
