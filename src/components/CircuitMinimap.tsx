import { useMemo, useRef } from 'react';
import type React from 'react';
import type {
  CircuitGroup,
  CircuitNode,
  ViewportState,
} from '../types/circuit';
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

const MAP_W = 156;
const MAP_H = 92;
const PAD = 80;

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
  const svgRef = useRef<SVGSVGElement>(null);

  const bounds = useMemo(() => {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const n of nodes) {
      const def = getNodeDefinition(n);
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + def.width);
      maxY = Math.max(maxY, n.y + def.height);
    }
    for (const g of groups) {
      minX = Math.min(minX, g.x);
      minY = Math.min(minY, g.y);
      maxX = Math.max(maxX, g.x + g.width);
      maxY = Math.max(maxY, g.y + g.height);
    }

    // Include current viewport rect so the camera frame never clips outside
    if (canvasSize.width > 0 && canvasSize.height > 0) {
      const vx1 = -viewport.x / viewport.zoom;
      const vy1 = -viewport.y / viewport.zoom;
      const vx2 = (canvasSize.width - viewport.x) / viewport.zoom;
      const vy2 = (canvasSize.height - viewport.y) / viewport.zoom;
      minX = Math.min(minX, vx1);
      minY = Math.min(minY, vy1);
      maxX = Math.max(maxX, vx2);
      maxY = Math.max(maxY, vy2);
    }

    if (!Number.isFinite(minX)) {
      return { minX: -200, minY: -150, width: 1000, height: 650 };
    }

    const bx = minX - PAD;
    const by = minY - PAD;
    const bw = Math.max(480, maxX - minX + PAD * 2);
    const bh = Math.max(320, maxY - minY + PAD * 2);
    return { minX: bx, minY: by, width: bw, height: bh };
  }, [nodes, groups, viewport, canvasSize]);

  const scale = Math.min((MAP_W - 12) / bounds.width, (MAP_H - 12) / bounds.height);
  const offsetX = (MAP_W - bounds.width * scale) / 2;
  const offsetY = (MAP_H - bounds.height * scale) / 2;

  const toMapX = (wx: number) => offsetX + (wx - bounds.minX) * scale;
  const toMapY = (wy: number) => offsetY + (wy - bounds.minY) * scale;

  const panFromClientPoint = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const wx = (mx - offsetX) / scale + bounds.minX;
    const wy = (my - offsetY) / scale + bounds.minY;
    onPanToWorld(wx, wy);
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    panFromClientPoint(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current) return;
    e.stopPropagation();
    panFromClientPoint(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current) return;
    e.stopPropagation();
    draggingRef.current = false;
  };

  const vpWorldX = -viewport.x / viewport.zoom;
  const vpWorldY = -viewport.y / viewport.zoom;
  const vpWorldW = canvasSize.width > 0 ? canvasSize.width / viewport.zoom : 800;
  const vpWorldH = canvasSize.height > 0 ? canvasSize.height / viewport.zoom : 500;

  return (
    <div
      className="hidden sm:block absolute bottom-3 left-3 z-20 rounded-xl panel-glass border border-[#233044] p-1.5 select-none"
      data-testid="circuit-minimap"
    >
      <div className="flex items-center justify-between px-1 pb-1">
        <span className="text-[10px] font-medium tracking-wider text-slate-400">
          ミニマップ
        </span>
        <span className="text-[10px] font-mono-tabular text-slate-500">
          {nodes.length}部品
        </span>
      </div>
      <svg
        ref={svgRef}
        width={MAP_W}
        height={MAP_H}
        className="block rounded-lg bg-[#070A10] border border-[#1A2436] cursor-crosshair touch-none"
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
            rx={2}
            fill="rgba(56, 189, 248, 0.08)"
            stroke="rgba(56, 189, 248, 0.28)"
            strokeWidth={0.8}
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
              width={Math.max(4, def.width * scale)}
              height={Math.max(3, def.height * scale)}
              rx={1.2}
              fill={isSel ? '#38BDF8' : isHigh ? '#10B981' : '#475569'}
              opacity={isSel || isHigh ? 0.95 : 0.72}
            />
          );
        })}

        {/* Active viewport frame */}
        <rect
          x={toMapX(vpWorldX)}
          y={toMapY(vpWorldY)}
          width={Math.max(10, vpWorldW * scale)}
          height={Math.max(8, vpWorldH * scale)}
          rx={2}
          fill="rgba(56, 189, 248, 0.08)"
          stroke="#38BDF8"
          strokeWidth={1.2}
        />
      </svg>
    </div>
  );
}
