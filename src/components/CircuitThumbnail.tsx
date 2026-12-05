import { useId, useMemo } from 'react';
import type { CircuitDocument, ThemeMode } from '../types/circuit';
import { getPortWorldPosition } from '../utils/circuitOps';
import { getNodeDefinition } from '../utils/gates';
import { computeMinimapLayout, worldToMinimap } from '../utils/minimap';
import { CANVAS_THEMES, getGateVisualCategory } from '../utils/theme';

interface CircuitThumbnailProps {
  circuit: CircuitDocument;
  theme: ThemeMode;
  width?: number;
  height?: number;
  compact?: boolean;
  className?: string;
}

function buildMiniBezier(x1: number, y1: number, x2: number, y2: number): string {
  const dx = Math.abs(x2 - x1);
  const cp = Math.max(10, Math.min(42, dx * 0.46));
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + cp).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - cp).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

export function CircuitThumbnail({
  circuit,
  theme,
  width = 360,
  height = 225,
  compact = false,
  className = 'w-full h-full block',
}: CircuitThumbnailProps) {
  const patternId = useId().replace(/:/g, '');
  const palette = CANVAS_THEMES[theme];
  const mini = palette.minimap;
  const groups = circuit.groups ?? [];
  const isEmpty = circuit.nodes.length === 0 && groups.length === 0;

  const layout = useMemo(
    () => computeMinimapLayout(circuit.nodes, groups, width, height),
    [circuit.nodes, groups, width, height],
  );

  const wirePaths = useMemo(() => {
    if (isEmpty) return [];
    const nodeById = new Map(circuit.nodes.map((n) => [n.id, n]));
    const paths: Array<{ id: string; d: string; isHigh: boolean }> = [];
    for (const wire of circuit.wires) {
      const fromNode = nodeById.get(wire.fromNodeId);
      const toNode = nodeById.get(wire.toNodeId);
      if (!fromNode || !toNode) continue;
      const s = getPortWorldPosition(fromNode, wire.fromPortId);
      const e = getPortWorldPosition(toNode, wire.toPortId);
      if (!s || !e) continue;
      const p1 = worldToMinimap(s.x, s.y, layout);
      const p2 = worldToMinimap(e.x, e.y, layout);
      const isHigh = fromNode.type === 'INPUT' && fromNode.value === 1;
      paths.push({
        id: wire.id,
        d: buildMiniBezier(p1.x, p1.y, p2.x, p2.y),
        isHigh,
      });
    }
    return paths;
  }, [circuit.nodes, circuit.wires, isEmpty, layout]);

  if (isEmpty) {
    return (
      <div
        className={`flex items-center justify-center text-[11px] tracking-wide text-[var(--text-muted)] ${className}`}
        style={{
          backgroundImage: 'radial-gradient(circle, var(--grid-dot) 0.85px, transparent 0.85px)',
          backgroundSize: compact ? '10px 10px' : '18px 18px',
        }}
      >
        {!compact && <span className="opacity-70">空のキャンバス</span>}
      </div>
    );
  }

  const wireStrokeWidth = compact ? 1.2 : 1.75;
  const gridStep = compact ? 12 : 20;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="xMidYMid meet"
      className={className}
      aria-hidden="true"
    >
      {!compact && (
        <defs>
          <pattern
            id={`thumb-grid-${patternId}`}
            width={gridStep}
            height={gridStep}
            patternUnits="userSpaceOnUse"
          >
            <circle cx={gridStep / 2} cy={gridStep / 2} r={0.85} fill="var(--grid-dot)" opacity={0.62} />
          </pattern>
        </defs>
      )}

      {!compact && (
        <rect
          x={0}
          y={0}
          width={width}
          height={height}
          fill={`url(#thumb-grid-${patternId})`}
        />
      )}

      {/* Subtle architectural group frames */}
      {groups.map((group) => {
        const p = worldToMinimap(group.x, group.y, layout);
        const tint = mini.groupTints[group.color] ?? mini.groupTints.violet;
        return (
          <rect
            key={group.id}
            x={p.x}
            y={p.y}
            width={Math.max(10, group.width * layout.scale)}
            height={Math.max(8, group.height * layout.scale)}
            rx={compact ? 2.5 : 5}
            fill={tint.fill}
            stroke={tint.stroke}
            strokeOpacity={0.7}
            strokeWidth={compact ? 0.8 : 1.1}
          />
        );
      })}

      {/* Smooth cubic Bezier wires mirroring the live editor aesthetic */}
      {wirePaths.map((seg) => (
        <path
          key={seg.id}
          d={seg.d}
          fill="none"
          stroke={seg.isHigh ? palette.signalHigh : mini.wireLow}
          strokeOpacity={seg.isHigh ? 0.88 : 0.72}
          strokeWidth={seg.isHigh ? wireStrokeWidth + 0.3 : wireStrokeWidth}
          strokeLinecap="round"
        />
      ))}

      {/* Crisp schematic blocks */}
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
              r={compact ? 1.8 : 2.6}
              fill={mini.nodeIo}
            />
          );
        }
        const inset = 4;
        const p = worldToMinimap(node.x + inset, node.y + inset, layout);
        const nw = Math.max(compact ? 4 : 6.5, (def.width - inset * 2) * layout.scale);
        const nh = Math.max(compact ? 3 : 5, (def.height - inset * 2) * layout.scale);
        const isHigh = node.type === 'INPUT' && node.value === 1;
        const catColor = palette.categoryColors[getGateVisualCategory(node.type)].minimapNode;
        const fill = isHigh ? mini.nodeHigh : catColor;
        const rx = Math.min(compact ? 2 : 4.5, Math.max(1.6, Math.min(nw, nh) * 0.22));
        return (
          <rect
            key={node.id}
            x={p.x}
            y={p.y}
            width={nw}
            height={nh}
            rx={rx}
            fill={fill}
          />
        );
      })}
    </svg>
  );
}
