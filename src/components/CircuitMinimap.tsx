import type React from 'react';
import { useMemo, useRef, useState } from 'react';
import { Crosshair } from 'lucide-react';
import type {
  CircuitGroup,
  CircuitNode,
  CircuitWire,
  ThemeMode,
  ViewportState,
} from '../types/circuit';
import { getPortWorldPosition } from '../utils/circuitOps';
import { getNodeDefinition } from '../utils/gates';
import {
  computeMinimapLayout,
  minimapPointToWorld,
  projectViewportToMinimap,
  worldToMinimap,
  type MinimapLayout,
} from '../utils/minimap';
import { CANVAS_THEMES } from '../utils/theme';

interface CircuitMinimapProps {
  nodes: CircuitNode[];
  wires: CircuitWire[];
  groups: CircuitGroup[];
  nodeValues: Record<string, 0 | 1>;
  wireValues: Record<string, 0 | 1>;
  selectedNodeIds: Set<string>;
  viewport: ViewportState;
  canvasSize: { width: number; height: number };
  theme: ThemeMode;
  onPanToWorld: (worldX: number, worldY: number) => void;
  onFitView: () => void;
  onZoomStep?: (factor: number) => void;
}

const MAP_W = 216;
const MAP_H = 132;

interface ActiveDragState {
  layout: MinimapLayout;
  mode: 'grab-frame' | 'jump';
  grabOffsetX: number;
  grabOffsetY: number;
}

export function CircuitMinimap({
  nodes,
  wires,
  groups,
  nodeValues,
  wireValues,
  selectedNodeIds,
  viewport,
  canvasSize,
  theme,
  onPanToWorld,
  onFitView,
  onZoomStep,
}: CircuitMinimapProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<ActiveDragState | null>(null);
  const [hoverInsideFrame, setHoverInsideFrame] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const tokens = CANVAS_THEMES[theme].minimap;

  const layout = useMemo(
    () => computeMinimapLayout(nodes, groups, MAP_W, MAP_H),
    [nodes, groups],
  );

  const projection = useMemo(
    () => projectViewportToMinimap(viewport, canvasSize, layout),
    [viewport, canvasSize, layout],
  );

  const nodeById = useMemo(() => {
    const map = new Map<string, CircuitNode>();
    for (const node of nodes) {
      map.set(node.id, node);
    }
    return map;
  }, [nodes]);

  const wireSegments = useMemo(() => {
    const segments: Array<{
      id: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      isHigh: boolean;
    }> = [];
    for (const wire of wires) {
      const fromNode = nodeById.get(wire.fromNodeId);
      const toNode = nodeById.get(wire.toNodeId);
      if (!fromNode || !toNode) continue;
      const start = getPortWorldPosition(fromNode, wire.fromPortId);
      const end = getPortWorldPosition(toNode, wire.toPortId);
      if (!start || !end) continue;
      const p1 = worldToMinimap(start.x, start.y, layout);
      const p2 = worldToMinimap(end.x, end.y, layout);
      segments.push({
        id: wire.id,
        x1: p1.x,
        y1: p1.y,
        x2: p2.x,
        y2: p2.y,
        isHigh: (wireValues[wire.id] ?? 0) === 1,
      });
    }
    return segments;
  }, [wires, nodeById, layout, wireValues]);

  const clientToMap = (clientX: number, clientY: number) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return { mx: 0, my: 0 };
    return {
      mx: ((clientX - rect.left) / rect.width) * MAP_W,
      my: ((clientY - rect.top) / rect.height) * MAP_H,
    };
  };

  const isPointInViewfinder = (mx: number, my: number) => {
    const r = projection.clampedRect;
    if (r.width < 4 || r.height < 4) return false;
    const pad = 4;
    return (
      mx >= r.x - pad &&
      mx <= r.x + r.width + pad &&
      my >= r.y - pad &&
      my <= r.y + r.height + pad
    );
  };

  const panWithDrag = (clientX: number, clientY: number, drag: ActiveDragState) => {
    const { mx, my } = clientToMap(clientX, clientY);
    const pointerWorld = minimapPointToWorld(mx, my, drag.layout);
    if (drag.mode === 'grab-frame') {
      const targetX = Math.max(
        drag.layout.bounds.minX,
        Math.min(drag.layout.bounds.maxX, pointerWorld.x + drag.grabOffsetX),
      );
      const targetY = Math.max(
        drag.layout.bounds.minY,
        Math.min(drag.layout.bounds.maxY, pointerWorld.y + drag.grabOffsetY),
      );
      onPanToWorld(targetX, targetY);
    } else {
      onPanToWorld(pointerWorld.x, pointerWorld.y);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.stopPropagation();
    e.preventDefault();
    const { mx, my } = clientToMap(e.clientX, e.clientY);
    const inside = !projection.isOffScreen && isPointInViewfinder(mx, my);

    const zoom = Math.max(0.05, viewport.zoom);
    const currentCenterX = (-viewport.x + canvasSize.width / 2) / zoom;
    const currentCenterY = (-viewport.y + canvasSize.height / 2) / zoom;
    const pointerWorld = minimapPointToWorld(mx, my, layout);

    const dragState: ActiveDragState = inside
      ? {
          layout,
          mode: 'grab-frame',
          grabOffsetX: currentCenterX - pointerWorld.x,
          grabOffsetY: currentCenterY - pointerWorld.y,
        }
      : {
          layout,
          mode: 'jump',
          grabOffsetX: 0,
          grabOffsetY: 0,
        };

    dragRef.current = dragState;
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer events
    }

    if (dragState.mode === 'jump') {
      panWithDrag(e.clientX, e.clientY, dragState);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (drag) {
      e.stopPropagation();
      panWithDrag(e.clientX, e.clientY, drag);
      return;
    }
    const { mx, my } = clientToMap(e.clientX, e.clientY);
    setHoverInsideFrame(!projection.isOffScreen && isPointInViewfinder(mx, my));
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current) return;
    e.stopPropagation();
    dragRef.current = null;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    if (!onZoomStep) return;
    e.stopPropagation();
    const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
    onZoomStep(factor);
  };

  const vr = projection.clampedRect;
  const showViewfinder = !projection.isOffScreen && vr.width >= 3 && vr.height >= 3;
  const cornerLen = Math.min(6, vr.width * 0.28, vr.height * 0.28);

  const cursorClass = isDragging
    ? 'cursor-grabbing'
    : hoverInsideFrame
      ? 'cursor-grab'
      : 'cursor-crosshair';

  return (
    <div
      data-testid="circuit-minimap"
      className="hidden sm:block absolute bottom-3 left-3 z-20 select-none"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div
        className={`relative rounded-xl backdrop-blur-md transition-colors overflow-hidden ${tokens.bgClass}`}
      >
        <svg
          ref={svgRef}
          width={MAP_W}
          height={MAP_H}
          viewBox={`0 0 ${MAP_W} ${MAP_H}`}
          className={`block ${cursorClass}`}
          aria-label="回路ナビゲーションマップ（ドラッグで移動、ダブルクリックで全体表示）"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={() => {
            if (!dragRef.current) setHoverInsideFrame(false);
          }}
          onDoubleClick={(e) => {
            e.stopPropagation();
            onFitView();
          }}
          onWheel={handleWheel}
        >
          {groups.map((group) => {
            const p = worldToMinimap(group.x, group.y, layout);
            const tint = tokens.groupTints[group.color] ?? tokens.groupTints.violet;
            return (
              <rect
                key={group.id}
                x={p.x}
                y={p.y}
                width={Math.max(6, group.width * layout.scale)}
                height={Math.max(5, group.height * layout.scale)}
                rx={2.5}
                fill={tint.fill}
                stroke={tint.stroke}
                strokeWidth={0.85}
              />
            );
          })}

          {wireSegments
            .filter((seg) => !seg.isHigh)
            .map((seg) => (
              <line
                key={seg.id}
                x1={seg.x1}
                y1={seg.y1}
                x2={seg.x2}
                y2={seg.y2}
                stroke={tokens.wireLow}
                strokeOpacity={0.72}
                strokeWidth={1.1}
                strokeLinecap="round"
              />
            ))}
          {wireSegments
            .filter((seg) => seg.isHigh)
            .map((seg) => (
              <line
                key={seg.id}
                x1={seg.x1}
                y1={seg.y1}
                x2={seg.x2}
                y2={seg.y2}
                stroke={tokens.wireHigh}
                strokeOpacity={0.92}
                strokeWidth={1.35}
                strokeLinecap="round"
              />
            ))}

          {nodes.map((node) => {
            const def = getNodeDefinition(node);
            const isSelected = selectedNodeIds.has(node.id);
            const isHigh = (nodeValues[node.id] ?? 0) === 1;
            const isIo =
              node.type === 'INPUT' ||
              node.type === 'OUTPUT' ||
              node.type === 'CLOCK' ||
              node.type === 'HEX7SEG';

            const fill = isSelected
              ? tokens.nodeSelected
              : isHigh
                ? tokens.nodeHigh
                : isIo
                  ? tokens.nodeIo
                  : tokens.nodeIdle;

            if (node.type === 'REROUTE') {
              const center = worldToMinimap(
                node.x + def.width / 2,
                node.y + def.height / 2,
                layout,
              );
              return (
                <circle
                  key={node.id}
                  cx={center.x}
                  cy={center.y}
                  r={isSelected ? 2.6 : 2}
                  fill={fill}
                />
              );
            }

            const p = worldToMinimap(node.x, node.y, layout);
            const nw = Math.max(4.5, def.width * layout.scale);
            const nh = Math.max(3.5, def.height * layout.scale);

            return (
              <rect
                key={node.id}
                x={p.x}
                y={p.y}
                width={nw}
                height={nh}
                rx={1.4}
                fill={fill}
              />
            );
          })}

          {showViewfinder && (
            <g pointerEvents="none">
              <rect
                data-testid="minimap-viewfinder"
                x={vr.x}
                y={vr.y}
                width={vr.width}
                height={vr.height}
                rx={3}
                fill={tokens.viewfinderFill}
                stroke={tokens.viewfinderStroke}
                strokeWidth={1}
              />
              {cornerLen >= 2.5 && (
                <path
                  d={[
                    `M ${vr.x} ${vr.y + cornerLen} V ${vr.y} H ${vr.x + cornerLen}`,
                    `M ${vr.x + vr.width - cornerLen} ${vr.y} H ${vr.x + vr.width} V ${vr.y + cornerLen}`,
                    `M ${vr.x + vr.width} ${vr.y + vr.height - cornerLen} V ${vr.y + vr.height} H ${vr.x + vr.width - cornerLen}`,
                    `M ${vr.x + cornerLen} ${vr.y + vr.height} H ${vr.x} V ${vr.y + vr.height - cornerLen}`,
                  ].join(' ')}
                  fill="none"
                  stroke={tokens.viewfinderCorners}
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
            </g>
          )}

          {projection.isOffScreen && projection.edgeIndicator && (
            <g
              pointerEvents="none"
              transform={`translate(${projection.edgeIndicator.x}, ${projection.edgeIndicator.y}) rotate(${projection.edgeIndicator.angleDeg})`}
            >
              <polygon points="5,0 -3,-3.5 -3,3.5" fill={tokens.nodeHigh} />
            </g>
          )}
        </svg>

        {projection.isOffScreen && (
          <div
            className={`absolute inset-0 flex items-center justify-center ${tokens.offscreenScrim} backdrop-blur-[2px]`}
          >
            <button
              type="button"
              data-testid="minimap-return-btn"
              onClick={(e) => {
                e.stopPropagation();
                onFitView();
              }}
              className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-text)] text-[11px] font-semibold shadow-md transition-colors cursor-pointer"
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>回路へ戻る</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
