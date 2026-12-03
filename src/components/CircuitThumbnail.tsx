import { useMemo } from 'react';
import type { CircuitDocument, ThemeMode } from '../types/circuit';
import { getPortWorldPosition } from '../utils/circuitOps';
import { getNodeDefinition } from '../utils/gates';
import { computeMinimapLayout, worldToMinimap } from '../utils/minimap';
import { CANVAS_THEMES } from '../utils/theme';

interface CircuitThumbnailProps {
  circuit: CircuitDocument;
  theme: ThemeMode;
  width?: number;
  height?: number;
  className?: string;
}

export function CircuitThumbnail({
  circuit,
  theme,
  width = 240,
  height = 128,
  className = 'w-full h-full block',
}: CircuitThumbnailProps) {
  const palette = CANVAS_THEMES[theme];
  const mini = palette.minimap;
  const groups = circuit.groups ?? [];
  const isEmpty = circuit.nodes.length === 0 && groups.length === 0;

  const layout = useMemo(
    () => computeMinimapLayout(circuit.nodes, groups, width, height),
    [circuit.nodes, groups, width, height],
  );

  const wireSegments = useMemo(() => {
    if (isEmpty) return [];
    const nodeById = new Map(circuit.nodes.map((n) => [n.id, n]));
    const segs: Array<{ id: string; x1: number; y1: number; x2: number; y2: number }> = [];
    for (const wire of circuit.wires) {
      const fromNode = nodeById.get(wire.fromNodeId);
      const toNode = nodeById.get(wire.toNodeId);
      if (!fromNode || !toNode) continue;
      const s = getPortWorldPosition(fromNode, wire.fromPortId);
      const e = getPortWorldPosition(toNode, wire.toPortId);
      if (!s || !e) continue;
      const p1 = worldToMinimap(s.x, s.y, layout);
      const p2 = worldToMinimap(e.x, e.y, layout);
      segs.push({ id: wire.id, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y });
    }
    return segs;
  }, [circuit.nodes, circuit.wires, isEmpty, layout]);

  if (isEmpty) {
    return (
      <div
        className={`flex items-center justify-center text-[11px] text-[var(--text-muted)] ${className}`}
        style={{
          backgroundColor: palette.canvasBg,
          backgroundImage: `radial-gradient(circle, ${palette.gridDot} 0.85px, transparent 0.85px)`,
          backgroundSize: '14px 14px',
        }}
      >
        <span>空のキャンバス</span>
      </div>
    );
  }

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={className}
      style={{ backgroundColor: palette.canvasBg }}
      aria-hidden="true"
    >
      {/* Subtle architectural grid lines inside thumbnail */}
      {groups.map((group) => {
        const p = worldToMinimap(group.x, group.y, layout);
        const tint = mini.groupTints[group.color] ?? mini.groupTints.violet;
        return (
          <rect
            key={group.id}
            x={p.x}
            y={p.y}
            width={Math.max(8, group.width * layout.scale)}
            height={Math.max(6, group.height * layout.scale)}
            rx={3}
            fill={tint.fill}
            stroke={tint.stroke}
            strokeWidth={0.9}
          />
        );
      })}

      {wireSegments.map((seg) => (
        <line
          key={seg.id}
          x1={seg.x1}
          y1={seg.y1}
          x2={seg.x2}
          y2={seg.y2}
          stroke={mini.wireLow}
          strokeOpacity={0.78}
          strokeWidth={1.35}
          strokeLinecap="round"
        />
      ))}

      {circuit.nodes.map((node) => {
        const def = getNodeDefinition(node);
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
              r={2.1}
              fill={mini.nodeIo}
            />
          );
        }
        const p = worldToMinimap(node.x, node.y, layout);
        const nw = Math.max(5.5, def.width * layout.scale);
        const nh = Math.max(4, def.height * layout.scale);
        const isIo =
          node.type === 'INPUT' ||
          node.type === 'OUTPUT' ||
          node.type === 'CLOCK' ||
          node.type === 'HEX7SEG';
        const isHigh = node.type === 'INPUT' && node.value === 1;
        const fill = isHigh
          ? mini.nodeHigh
          : isIo
            ? mini.nodeIo
            : mini.nodeIdle;
        return (
          <rect
            key={node.id}
            x={p.x}
            y={p.y}
            width={nw}
            height={nh}
            rx={1.8}
            fill={fill}
          />
        );
      })}
    </svg>
  );
}
