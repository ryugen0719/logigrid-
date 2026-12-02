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
  const portHitRadius =
    def.ports.length >= 4
      ? Math.max(11.5, Math.min(14, 12 / zoom))
      : Math.max(20, Math.min(34, 24 / zoom));

  const isCompatibleTargetNode =
    pendingPort !== null &&
    pendingPort.nodeId !== node.id &&
    def.ports.some((p) => p.direction !== pendingPort.direction);

  const isIcStyle =
    node.type === 'DFF' ||
    node.type === 'MUX2' ||
    node.type === 'ADDER' ||
    node.type === 'CUSTOM';

  const borderStroke = isSelected
    ? '#38BDF8'
    : isOscillating
      ? '#F59E0B'
      : isCompatibleTargetNode
        ? 'rgba(56, 189, 248, 0.6)'
        : isHigh
          ? '#10B981'
          : isIcStyle
            ? '#33425B'
            : '#283447';

  const cardFill =
    node.type === 'INPUT' || node.type === 'OUTPUT'
      ? isHigh
        ? '#0C241E'
        : '#131A26'
      : node.type === 'CLOCK'
        ? isHigh
          ? '#102620'
          : '#141B29'
        : isIcStyle
          ? '#121926'
          : '#141B27';

  return (
    <g
      transform={`translate(${node.x}, ${node.y})`}
      data-testid={`node-${node.id}`}
      data-node-type={node.type}
      data-node-value={value}
      className={
        isCompatibleTargetNode
          ? 'cursor-crosshair'
          : node.type === 'INPUT' || node.type === 'CLOCK'
            ? 'cursor-pointer'
            : 'cursor-grab active:cursor-grabbing'
      }
      onPointerDown={(e) => onNodePointerDown(e, node)}
      onContextMenu={(e) => onNodeContextMenu(e, node)}
    >
      {/* Subtle ambient glow when HIGH or selected */}
      {(isSelected || (isHigh && (node.type === 'OUTPUT' || node.type === 'CLOCK' || node.type === 'INPUT'))) && (
        <rect
          x={-3}
          y={-3}
          width={def.width + 6}
          height={def.height + 6}
          rx={14}
          fill={isSelected ? 'rgba(56, 189, 248, 0.08)' : 'rgba(16, 185, 129, 0.09)'}
          pointerEvents="none"
        />
      )}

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
          opacity={0.95}
          pointerEvents="none"
        />
      )}

      {/* Main machined component body */}
      <rect
        x={0}
        y={0}
        width={def.width}
        height={def.height}
        rx={12}
        fill={cardFill}
        stroke={borderStroke}
        strokeWidth={isSelected ? 2 : 1.4}
      />

      {/* Crisp top specular highlight line */}
      <line
        x1={10}
        y1={1.2}
        x2={def.width - 10}
        y2={1.2}
        stroke={isHigh ? 'rgba(110, 231, 183, 0.25)' : 'rgba(255, 255, 255, 0.08)'}
        strokeWidth={1}
        pointerEvents="none"
      />

      {/* INPUT: Precision tactile toggle switch */}
      {node.type === 'INPUT' && (
        <g pointerEvents="none">
          <text
            x={12}
            y={18}
            fill="#94A3B8"
            fontSize="10"
            fontWeight="600"
            letterSpacing="0.03em"
          >
            {(node.label || '入力 IN').slice(0, 10)}
          </text>
          <rect
            x={12}
            y={26}
            width={68}
            height={28}
            rx={14}
            fill={isHigh ? '#10B981' : '#1A2333'}
            stroke={isHigh ? '#34D399' : '#313F56'}
            strokeWidth={1.1}
          />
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

      {/* CLOCK: Square-wave oscillator */}
      {node.type === 'CLOCK' && (
        <g pointerEvents="none">
          <text
            x={12}
            y={18}
            fill={isHigh ? '#6EE7B7' : '#94A3B8'}
            fontSize="10"
            fontWeight="600"
            letterSpacing="0.05em"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {(node.label || 'CLK').slice(0, 10)}
          </text>
          <rect
            x={12}
            y={25}
            width={74}
            height={29}
            rx={7}
            fill="#0A0F17"
            stroke={isHigh ? '#10B981' : '#263347'}
            strokeWidth={1.1}
          />
          <path
            d="M19 46 H26 V32 H37 V46 H48 V32 H59 V46 H65"
            fill="none"
            stroke={isHigh ? '#34D399' : '#64748B'}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <text
            x={75}
            y={44}
            textAnchor="middle"
            fill={isHigh ? '#34D399' : '#94A3B8'}
            fontSize="12"
            fontWeight="700"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {value}
          </text>
        </g>
      )}

      {/* OUTPUT: Illuminated LED bezel */}
      {node.type === 'OUTPUT' && (
        <g pointerEvents="none">
          <text
            x={def.width - 12}
            y={18}
            textAnchor="end"
            fill="#94A3B8"
            fontSize="10"
            fontWeight="600"
            letterSpacing="0.03em"
          >
            {(node.label || '出力 OUT').slice(0, 10)}
          </text>
          {isHigh && (
            <circle cx={30} cy={40} r={17} fill="rgba(16, 185, 129, 0.2)" />
          )}
          <circle
            cx={30}
            cy={40}
            r={12}
            fill={isHigh ? '#10B981' : '#192232'}
            stroke={isHigh ? '#6EE7B7' : '#314056'}
            strokeWidth={1.75}
          />
          <circle
            cx={26.5}
            cy={36.5}
            r={3.2}
            fill={isHigh ? 'rgba(236, 253, 245, 0.65)' : 'rgba(255, 255, 255, 0.08)'}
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

      {/* HEX7SEG: 4-bit 7-segment display */}
      {node.type === 'HEX7SEG' && (() => {
        const segState = computeSevenSeg(
          portValues['in3'] ?? 0,
          portValues['in2'] ?? 0,
          portValues['in1'] ?? 0,
          portValues['in0'] ?? 0,
        );
        const onColor = '#10B981';
        const offColor = '#1A2333';
        const s = segState.segments;
        return (
          <g pointerEvents="none">
            <text
              x={def.width - 10}
              y={16.5}
              textAnchor="end"
              fill="#94A3B8"
              fontSize="9.5"
              fontWeight="600"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {node.label || `DEC ${segState.value}`}
            </text>
            <rect
              x={30}
              y={24}
              width={68}
              height={84}
              rx={8}
              fill="#070A10"
              stroke="#243043"
              strokeWidth={1.2}
            />
            <g transform="translate(42, 33)">
              <polygon points="5,0 39,0 35,6 9,6" fill={s[0] ? onColor : offColor} />
              <polygon points="40,2 44,6 44,29 40,33 36,29 36,6" fill={s[1] ? onColor : offColor} />
              <polygon points="40,35 44,39 44,62 40,66 36,62 36,39" fill={s[2] ? onColor : offColor} />
              <polygon points="9,62 35,62 39,68 5,68" fill={s[3] ? onColor : offColor} />
              <polygon points="4,35 8,39 8,62 4,66 0,62 0,39" fill={s[4] ? onColor : offColor} />
              <polygon points="4,2 8,6 8,29 4,33 0,29 0,6" fill={s[5] ? onColor : offColor} />
              <polygon points="6,31 38,31 41,34 38,37 6,37 3,34" fill={s[6] ? onColor : offColor} />
            </g>
          </g>
        );
      })()}

      {/* DFF: Rising-edge D Flip-Flop IC */}
      {node.type === 'DFF' && (() => {
        const qVal = portValues['out0'] ?? value;
        const clkVal = portValues['in1'] ?? 0;
        const rstVal = portValues['in2'] ?? 0;
        return (
          <g pointerEvents="none">
            <path
              d={`M 0 12 Q 0 0 12 0 H ${def.width - 12} Q ${def.width} 0 ${def.width} 12 V 20 H 0 Z`}
              fill="#192334"
            />
            <line x1={0} y1={20} x2={def.width} y2={20} stroke="#263348" strokeWidth={1} />
            <text
              x={10}
              y={13.5}
              fill="#E2E8F0"
              fontSize="9.5"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {(node.label || 'D-FF').slice(0, 10)}
            </text>
            <text
              x={def.width - 9}
              y={13.5}
              textAnchor="end"
              fill={rstVal === 1 ? '#F59E0B' : '#64748B'}
              fontSize="8.5"
              fontWeight="600"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {rstVal === 1 ? 'RST' : 'REG'}
            </text>
            {/* Clock edge chevron */}
            <path
              d="M 1 46 L 8 52 L 1 58"
              fill="none"
              stroke={clkVal === 1 ? '#34D399' : '#64748B'}
              strokeWidth={1.6}
              strokeLinejoin="round"
            />
            {/* Central latched state display */}
            <rect
              x={44}
              y={34}
              width={44}
              height={42}
              rx={8}
              fill="#0A0F18"
              stroke={qVal === 1 ? '#10B981' : '#263348'}
              strokeWidth={1.2}
            />
            <text
              x={66}
              y={47}
              textAnchor="middle"
              fill="#64748B"
              fontSize="8.5"
              fontWeight="600"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              Q
            </text>
            <text
              x={66}
              y={68}
              textAnchor="middle"
              fill={qVal === 1 ? '#34D399' : '#CBD5E1'}
              fontSize="18"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {qVal}
            </text>
          </g>
        );
      })()}

      {/* MUX2: 2:1 Multiplexer IC */}
      {node.type === 'MUX2' && (() => {
        const sel = portValues['in2'] ?? 0;
        return (
          <g pointerEvents="none">
            <path
              d={`M 0 12 Q 0 0 12 0 H ${def.width - 12} Q ${def.width} 0 ${def.width} 12 V 19 H 0 Z`}
              fill="#192334"
            />
            <line x1={0} y1={19} x2={def.width} y2={19} stroke="#263348" strokeWidth={1} />
            <text
              x={10}
              y={13}
              fill="#E2E8F0"
              fontSize="9.5"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {(node.label || 'MUX 2:1').slice(0, 10)}
            </text>
            {/* Active channel routing line */}
            <path
              d={sel === 0 ? 'M 32 28 C 56 28, 64 48, 92 48' : 'M 32 48 L 92 48'}
              fill="none"
              stroke={isHigh ? '#34D399' : '#38BDF8'}
              strokeWidth={2}
              strokeLinecap="round"
            />
            <rect
              x={42}
              y={60}
              width={44}
              height={20}
              rx={5}
              fill="#0A0F18"
              stroke="#263348"
              strokeWidth={1}
            />
            <text
              x={64}
              y={73.5}
              textAnchor="middle"
              fill="#38BDF8"
              fontSize="10"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {sel === 0 ? 'CH:A' : 'CH:B'}
            </text>
          </g>
        );
      })()}

      {/* ADDER: 1-bit Full Adder IC */}
      {node.type === 'ADDER' && (() => {
        const sumVal = portValues['out0'] ?? 0;
        const coutVal = portValues['out1'] ?? 0;
        return (
          <g pointerEvents="none">
            <path
              d={`M 0 12 Q 0 0 12 0 H ${def.width - 12} Q ${def.width} 0 ${def.width} 12 V 20 H 0 Z`}
              fill="#192334"
            />
            <line x1={0} y1={20} x2={def.width} y2={20} stroke="#263348" strokeWidth={1} />
            <text
              x={10}
              y={13.5}
              fill="#E2E8F0"
              fontSize="9.5"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {(node.label || 'FULL ADD').slice(0, 10)}
            </text>
            <text
              x={def.width - 9}
              y={13.5}
              textAnchor="end"
              fill="#64748B"
              fontSize="8.5"
              fontWeight="600"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              ALU
            </text>
            <rect
              x={44}
              y={34}
              width={48}
              height={42}
              rx={8}
              fill="#0A0F18"
              stroke={sumVal === 1 || coutVal === 1 ? '#10B981' : '#263348'}
              strokeWidth={1.1}
            />
            <text
              x={68}
              y={54}
              textAnchor="middle"
              fill={sumVal === 1 || coutVal === 1 ? '#34D399' : '#94A3B8'}
              fontSize="16"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              +
            </text>
            <text
              x={68}
              y={69}
              textAnchor="middle"
              fill="#94A3B8"
              fontSize="9.5"
              fontWeight="600"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {coutVal}
              {sumVal}
            </text>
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
              fill="#1B2538"
            />
            <line
              x1={0}
              y1={22}
              x2={def.width}
              y2={22}
              stroke="#2C3B55"
              strokeWidth={1}
            />
            <text x={10} y={14.5} fill="#E2E8F0" fontSize="10" fontWeight="700">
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
              {innerCount}IC
            </text>
            <g
              transform={`translate(${(def.width - 26) / 2}, ${Math.max(30, (def.height + 22 - 16) / 2 - 8)})`}
              opacity={0.22}
            >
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

      {/* Standard Logic gates */}
      {node.type !== 'INPUT' &&
        node.type !== 'CLOCK' &&
        node.type !== 'OUTPUT' &&
        node.type !== 'HEX7SEG' &&
        node.type !== 'DFF' &&
        node.type !== 'MUX2' &&
        node.type !== 'ADDER' &&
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
              fontSize="10.5"
              fontWeight="600"
              letterSpacing="0.06em"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {node.label ? node.label.slice(0, 10) : def.label}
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
              ? '#090C12'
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

            <circle
              r={6.2}
              fill={portFill}
              stroke={portStroke}
              strokeWidth={1.9}
              pointerEvents="none"
            />

            {showPortLabels &&
              node.type !== 'INPUT' &&
              node.type !== 'CLOCK' &&
              node.type !== 'OUTPUT' && (
                <text
                  x={port.direction === 'in' ? 11 : -11}
                  y={3.5}
                  textAnchor={port.direction === 'in' ? 'start' : 'end'}
                  fill="#64748B"
                  fontSize="8.8"
                  fontWeight="600"
                  style={{ fontFamily: 'var(--font-mono)' }}
                  pointerEvents="none"
                >
                  {port.label}
                </text>
              )}

            <circle r={portHitRadius} fill="transparent" />
          </g>
        );
      })}
    </g>
  );
}
