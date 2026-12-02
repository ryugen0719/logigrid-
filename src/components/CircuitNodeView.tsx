import type React from 'react';
import type { CircuitNode, PortRef } from '../types/circuit';
import { computeSevenSeg, getNodeDefinition } from '../utils/gates';
import { GateSymbol } from './GateSymbol';

interface CircuitNodeViewProps {
  node: CircuitNode;
  value: 0 | 1;
  portValues: Record<string, 0 | 1>;
  isSelected: boolean;
  isOscillating: boolean;
  zoom: number;
  pendingPort: PortRef | null;
  hoveredPort: PortRef | null;
  showPortLabels: boolean;
  onNodePointerDown: (e: React.PointerEvent, node: CircuitNode) => void;
  onNodeContextMenu: (e: React.MouseEvent, node: CircuitNode) => void;
  onPortPointerDown: (e: React.PointerEvent, port: PortRef) => void;
}

export function CircuitNodeView({
  node,
  value,
  portValues,
  isSelected,
  isOscillating,
  zoom,
  pendingPort,
  hoveredPort,
  showPortLabels,
  onNodePointerDown,
  onNodeContextMenu,
  onPortPointerDown,
}: CircuitNodeViewProps) {
  const def = getNodeDefinition(node);
  const isHigh = value === 1;
  // Ensure generous touch target without overlapping adjacent pins on multi-pin nodes
  const portHitRadius =
    def.ports.length >= 4
      ? Math.max(11.5, Math.min(14, 12 / zoom))
      : Math.max(22, Math.min(36, 25 / zoom));

  const isCompatibleTargetNode =
    pendingPort !== null &&
    pendingPort.nodeId !== node.id &&
    def.ports.some((p) => p.direction !== pendingPort.direction);

  const borderStroke = isSelected
    ? '#38BDF8'
    : isOscillating
      ? '#F59E0B'
      : isCompatibleTargetNode
        ? 'rgba(56, 189, 248, 0.55)'
        : isHigh
          ? '#10B981'
          : node.type === 'CUSTOM'
            ? '#3B4861'
            : '#2D3748';

  const cardFill =
    node.type === 'INPUT'
      ? isHigh
        ? '#0D261F'
        : '#151B26'
      : node.type === 'OUTPUT'
        ? isHigh
          ? '#0D2921'
          : '#151B26'
        : node.type === 'CUSTOM'
          ? '#141B27'
          : '#151B26';

  return (
    <g
      transform={`translate(${node.x}, ${node.y})`}
      data-testid={`node-${node.id}`}
      data-node-type={node.type}
      data-node-value={value}
      className={
        isCompatibleTargetNode
          ? 'cursor-crosshair'
          : node.type === 'INPUT'
            ? 'cursor-pointer'
            : 'cursor-grab active:cursor-grabbing'
      }
      onPointerDown={(e) => onNodePointerDown(e, node)}
      onContextMenu={(e) => onNodeContextMenu(e, node)}
    >
      {/* Selection outer ring */}
      {isSelected && (
        <rect
          x={-4}
          y={-4}
          width={def.width + 8}
          height={def.height + 8}
          rx={14}
          fill="none"
          stroke="#38BDF8"
          strokeWidth={1.5}
          strokeDasharray="4 3"
          opacity={0.9}
          pointerEvents="none"
        />
      )}

      {/* Main component body */}
      <rect
        x={0}
        y={0}
        width={def.width}
        height={def.height}
        rx={12}
        fill={cardFill}
        stroke={borderStroke}
        strokeWidth={isSelected ? 2 : 1.5}
      />

      {/* INPUT: Clear tactile toggle switch */}
      {node.type === 'INPUT' && (
        <g pointerEvents="none">
          <text
            x={12}
            y={19}
            fill="#94A3B8"
            fontSize="10"
            fontWeight="600"
            letterSpacing="0.04em"
          >
            {node.label || '入力 IN'}
          </text>
          {/* Switch track */}
          <rect
            x={12}
            y={26}
            width={68}
            height={28}
            rx={14}
            fill={isHigh ? '#10B981' : '#1E293B'}
            stroke={isHigh ? '#34D399' : '#334155'}
            strokeWidth={1}
          />
          {/* Switch thumb knob */}
          <circle
            cx={isHigh ? 66 : 26}
            cy={40}
            r={10}
            fill={isHigh ? '#ECFDF5' : '#64748B'}
          />
          <text
            x={isHigh ? 36 : 56}
            y={44.5}
            textAnchor="middle"
            fill={isHigh ? '#022C22' : '#CBD5E1'}
            fontSize="13"
            fontWeight="700"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {value}
          </text>
        </g>
      )}

      {/* OUTPUT: Clear illuminated lamp indicator */}
      {node.type === 'OUTPUT' && (
        <g pointerEvents="none">
          <text
            x={def.width - 12}
            y={19}
            textAnchor="end"
            fill="#94A3B8"
            fontSize="10"
            fontWeight="600"
            letterSpacing="0.04em"
          >
            {node.label || '出力 OUT'}
          </text>
          {isHigh && (
            <circle
              cx={30}
              cy={40}
              r={16}
              fill="rgba(16, 185, 129, 0.18)"
            />
          )}
          <circle
            cx={30}
            cy={40}
            r={11.5}
            fill={isHigh ? '#10B981' : '#1E293B'}
            stroke={isHigh ? '#6EE7B7' : '#334155'}
            strokeWidth={1.75}
          />
          <text
            x={70}
            y={45.5}
            textAnchor="middle"
            fill={isHigh ? '#34D399' : '#94A3B8'}
            fontSize="16"
            fontWeight="700"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {value}
          </text>
        </g>
      )}

      {/* HEX7SEG: 4-bit 7-segment hexadecimal display */}
      {node.type === 'HEX7SEG' && (() => {
        const segState = computeSevenSeg(
          portValues['in3'] ?? 0,
          portValues['in2'] ?? 0,
          portValues['in1'] ?? 0,
          portValues['in0'] ?? 0,
        );
        const onColor = '#10B981';
        const offColor = '#1E293B';
        const s = segState.segments;
        return (
          <g pointerEvents="none">
            <text
              x={def.width - 10}
              y={17}
              textAnchor="end"
              fill="#94A3B8"
              fontSize="9.5"
              fontWeight="600"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {node.label || `DEC ${segState.value}`}
            </text>
            {/* Dark LED housing */}
            <rect
              x={30}
              y={24}
              width={66}
              height={84}
              rx={8}
              fill="#0B0E14"
              stroke="#283244"
              strokeWidth={1.2}
            />
            {/* 7 chamfered segments [a, b, c, d, e, f, g] */}
            <g transform="translate(41, 33)">
              {/* a (top) */}
              <polygon points="5,0 39,0 35,6 9,6" fill={s[0] ? onColor : offColor} />
              {/* b (top-right) */}
              <polygon points="40,2 44,6 44,29 40,33 36,29 36,6" fill={s[1] ? onColor : offColor} />
              {/* c (bottom-right) */}
              <polygon points="40,35 44,39 44,62 40,66 36,62 36,39" fill={s[2] ? onColor : offColor} />
              {/* d (bottom) */}
              <polygon points="9,62 35,62 39,68 5,68" fill={s[3] ? onColor : offColor} />
              {/* e (bottom-left) */}
              <polygon points="4,35 8,39 8,62 4,66 0,62 0,39" fill={s[4] ? onColor : offColor} />
              {/* f (top-left) */}
              <polygon points="4,2 8,6 8,29 4,33 0,29 0,6" fill={s[5] ? onColor : offColor} />
              {/* g (middle) */}
              <polygon points="6,31 38,31 41,34 38,37 6,37 3,34" fill={s[6] ? onColor : offColor} />
            </g>
          </g>
        );
      })()}

      {/* CUSTOM: Bundled functional IC block */}
      {node.type === 'CUSTOM' && node.custom && (() => {
        const title = node.custom.title || '機能ブロック';
        const shortTitle = title.length > 10 ? `${title.slice(0, 10)}…` : title;
        const innerCount = node.custom.nodes.length;
        return (
          <g pointerEvents="none">
            <path
              d={`M 0 12 Q 0 0 12 0 H ${def.width - 12} Q ${def.width} 0 ${def.width} 12 V 22 H 0 Z`}
              fill="#1C2536"
            />
            <line
              x1={0}
              y1={22}
              x2={def.width}
              y2={22}
              stroke="#2A364B"
              strokeWidth={1}
            />
            <text
              x={10}
              y={14.5}
              fill="#E2E8F0"
              fontSize="10"
              fontWeight="700"
            >
              {shortTitle}
            </text>
            <text
              x={def.width - 10}
              y={14.5}
              textAnchor="end"
              fill="#64748B"
              fontSize="8.5"
              fontWeight="600"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {innerCount}個
            </text>
            <g transform={`translate(${(def.width - 26) / 2}, ${Math.max(30, (def.height + 22 - 16) / 2 - 8)})`} opacity={0.2}>
              <GateSymbol
                type="CUSTOM"
                width={26}
                height={16}
                className="w-[26px] h-[16px]"
                strokeColor={isHigh ? '#34D399' : '#94A3B8'}
              />
            </g>
            {isOscillating && (
              <text
                x={def.width - 10}
                y={def.height - 8}
                textAnchor="end"
                fill="#F59E0B"
                fontSize="11"
                fontWeight="700"
              >
                !
              </text>
            )}
          </g>
        );
      })()}

      {/* Logic gates */}
      {node.type !== 'INPUT' &&
        node.type !== 'OUTPUT' &&
        node.type !== 'HEX7SEG' &&
        node.type !== 'CUSTOM' && (
          <g pointerEvents="none">
            <g transform={`translate(${(def.width - 56) / 2}, 9)`}>
              <GateSymbol
                type={node.type}
                width={56}
                height={34}
                className="w-[56px] h-[34px]"
                strokeColor={isHigh ? '#34D399' : '#CBD5E1'}
              />
            </g>
            <text
              x={def.width / 2}
              y={def.height - 9}
              textAnchor="middle"
              fill={isHigh ? '#34D399' : '#94A3B8'}
              fontSize="11"
              fontWeight="600"
              letterSpacing="0.06em"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {def.label}
            </text>
            {isOscillating && (
              <text
                x={def.width - 10}
                y={16}
                textAnchor="end"
                fill="#F59E0B"
                fontSize="11"
                fontWeight="700"
              >
                !
              </text>
            )}
          </g>
        )}

      {/* Ports */}
      {def.ports.map((port) => {
        const pVal = portValues[port.id] ?? 0;
        const isPendingSource =
          pendingPort?.nodeId === node.id && pendingPort?.portId === port.id;
        const isValidCandidate =
          pendingPort !== null &&
          pendingPort.nodeId !== node.id &&
          pendingPort.direction !== port.direction;
        const isHovered =
          hoveredPort?.nodeId === node.id && hoveredPort?.portId === port.id;

        const portFill = isPendingSource
          ? '#38BDF8'
          : pVal === 1
            ? '#10B981'
            : port.direction === 'in'
              ? '#0B0E14'
              : '#334155';

        const portStroke =
          isPendingSource || isHovered
            ? '#38BDF8'
            : isValidCandidate
              ? '#38BDF8'
              : pVal === 1
                ? '#6EE7B7'
                : '#94A3B8';

        return (
          <g
            key={port.id}
            transform={`translate(${port.dx}, ${port.dy})`}
            data-testid={`port-${node.id}-${port.id}`}
            className="cursor-crosshair"
            onPointerDown={(e) => {
              e.stopPropagation();
              onPortPointerDown(e, {
                nodeId: node.id,
                portId: port.id,
                direction: port.direction,
              });
            }}
          >
            {/* Candidate ring highlight while wiring */}
            {(isValidCandidate || isPendingSource || isHovered) && (
              <circle
                r={13}
                fill={
                  isPendingSource
                    ? 'rgba(56, 189, 248, 0.25)'
                    : 'rgba(56, 189, 248, 0.14)'
                }
                stroke="#38BDF8"
                strokeWidth={1.5}
                pointerEvents="none"
              />
            )}

            {/* Visible port dot (hollow socket for IN=0, filled for OUT or HIGH=1) */}
            <circle
              r={6.5}
              fill={portFill}
              stroke={portStroke}
              strokeWidth={2}
              pointerEvents="none"
            />

            {/* Port label (hidden for single-port INPUT/OUTPUT to keep card tidy) */}
            {showPortLabels && node.type !== 'INPUT' && node.type !== 'OUTPUT' && (
              <text
                x={port.direction === 'in' ? 11 : -11}
                y={3.5}
                textAnchor={port.direction === 'in' ? 'start' : 'end'}
                fill="#64748B"
                fontSize="9"
                fontWeight="600"
                style={{ fontFamily: 'var(--font-mono)' }}
                pointerEvents="none"
              >
                {port.label}
              </text>
            )}

            {/* Generous invisible touch hitbox */}
            <circle r={portHitRadius} fill="transparent" />
          </g>
        );
      })}
    </g>
  );
}
