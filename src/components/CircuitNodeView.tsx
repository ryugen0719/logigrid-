import type React from 'react';
import SquishSwitch from '@/components/SquishSwitch';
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
      ? Math.max(10.5, Math.min(13, 11.5 / zoom))
      : Math.max(18, Math.min(30, 22 / zoom));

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
    ? '#60A5FA'
    : isOscillating
      ? '#EF4444'
      : isCompatibleTargetNode
        ? 'rgba(96, 165, 250, 0.65)'
        : isHigh
          ? '#D97706'
          : isIcStyle
            ? '#38383E'
            : '#2E2E34';

  const cardFill =
    node.type === 'INPUT' || node.type === 'OUTPUT' || node.type === 'CLOCK'
      ? isHigh
        ? '#201A12'
        : '#1A1A1E'
      : isIcStyle
        ? '#18181C'
        : '#1A1A1E';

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
      {/* Selection outer ring */}
      {isSelected && (
        <rect
          x={-4}
          y={-4}
          width={def.width + 8}
          height={def.height + 8}
          rx={12}
          fill="rgba(59, 130, 246, 0.06)"
          stroke="#60A5FA"
          strokeWidth={1.5}
          strokeDasharray="4 3"
          opacity={0.95}
          pointerEvents="none"
        />
      )}

      {/* Main matte hardware body */}
      <rect
        x={0}
        y={0}
        width={def.width}
        height={def.height}
        rx={10}
        fill={cardFill}
        stroke={borderStroke}
        strokeWidth={isSelected ? 1.8 : 1.3}
      />

      {/* INPUT: Precision tactile SquishSwitch toggle (120x80) */}
      {node.type === 'INPUT' && (
        <g pointerEvents="none">
          <text
            x={14}
            y={21}
            fill="#A1A1AA"
            fontSize="10.5"
            fontWeight="600"
            letterSpacing="0.02em"
          >
            {(node.label || '入力 IN').slice(0, 10)}
          </text>
          <foreignObject
            x={12}
            y={32}
            width={66}
            height={34}
            style={{ pointerEvents: 'none', overflow: 'visible' }}
          >
            <div className="w-full h-full flex items-center pointer-events-none">
              <SquishSwitch
                checked={isHigh}
                width={60}
                height={30}
                radius={15}
                trackColor="#121215"
                trackOnColor="#F59E0B"
                thumbColor="#71717A"
                thumbOnColor="#FFFBEB"
                speed={62}
                stretch={42}
                hoverScale={1.03}
                colorDuration={200}
                ariaLabel={node.label || '入力スイッチ'}
              />
            </div>
          </foreignObject>
          <text
            x={94}
            y={53}
            textAnchor="middle"
            fill={isHigh ? '#FBBF24' : '#A1A1AA'}
            fontSize="16"
            fontWeight="700"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {value}
          </text>
        </g>
      )}

      {/* CLOCK: Square-wave oscillator (120x80) */}
      {node.type === 'CLOCK' && (
        <g pointerEvents="none">
          <text
            x={14}
            y={21}
            fill={isHigh ? '#FBBF24' : '#A1A1AA'}
            fontSize="10.5"
            fontWeight="600"
            letterSpacing="0.04em"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {(node.label || 'CLK').slice(0, 10)}
          </text>
          <rect
            x={14}
            y={31}
            width={88}
            height={34}
            rx={6}
            fill="#121215"
            stroke={isHigh ? '#D97706' : '#2E2E34'}
            strokeWidth={1.1}
          />
          <path
            d="M22 55 H30 V41 H42 V55 H54 V41 H66 V55 H73"
            fill="none"
            stroke={isHigh ? '#FBBF24' : '#71717A'}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <text
            x={87}
            y={53}
            textAnchor="middle"
            fill={isHigh ? '#FBBF24' : '#A1A1AA'}
            fontSize="13"
            fontWeight="700"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {value}
          </text>
        </g>
      )}

      {/* OUTPUT: Clean matte instrument LED indicator (120x80) */}
      {node.type === 'OUTPUT' && (
        <g pointerEvents="none">
          <text
            x={def.width - 14}
            y={21}
            textAnchor="end"
            fill="#A1A1AA"
            fontSize="10.5"
            fontWeight="600"
            letterSpacing="0.02em"
          >
            {(node.label || '出力 OUT').slice(0, 10)}
          </text>
          {isHigh && (
            <circle cx={40} cy={48} r={17} fill="rgba(245, 158, 11, 0.16)" />
          )}
          <circle
            cx={40}
            cy={48}
            r={12}
            fill={isHigh ? '#F59E0B' : '#121215'}
            stroke={isHigh ? '#FDE68A' : '#323238'}
            strokeWidth={1.6}
          />
          <text
            x={84}
            y={53.5}
            textAnchor="middle"
            fill={isHigh ? '#FBBF24' : '#A1A1AA'}
            fontSize="17"
            fontWeight="700"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {value}
          </text>
        </g>
      )}

      {/* HEX7SEG: 4-bit 7-segment display (120x120) */}
      {node.type === 'HEX7SEG' && (() => {
        const segState = computeSevenSeg(
          portValues['in3'] ?? 0,
          portValues['in2'] ?? 0,
          portValues['in1'] ?? 0,
          portValues['in0'] ?? 0,
        );
        const onColor = '#F59E0B';
        const offColor = '#222227';
        const s = segState.segments;
        return (
          <g pointerEvents="none">
            <text
              x={def.width - 12}
              y={18}
              textAnchor="end"
              fill="#A1A1AA"
              fontSize="10"
              fontWeight="600"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {node.label || `DEC ${segState.value}`}
            </text>
            <rect
              x={32}
              y={28}
              width={74}
              height={80}
              rx={6}
              fill="#111113"
              stroke="#27272A"
              strokeWidth={1.2}
            />
            <g transform="translate(47, 34)">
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

      {/* DFF: Rising-edge D Flip-Flop IC (140x100) */}
      {node.type === 'DFF' && (() => {
        const qVal = portValues['out0'] ?? value;
        const clkVal = portValues['in1'] ?? 0;
        const rstVal = portValues['in2'] ?? 0;
        return (
          <g pointerEvents="none">
            <path
              d={`M 0 10 Q 0 0 10 0 H ${def.width - 10} Q ${def.width} 0 ${def.width} 10 V 22 H 0 Z`}
              fill="#222227"
            />
            <line x1={0} y1={22} x2={def.width} y2={22} stroke="#2E2E34" strokeWidth={1} />
            <text
              x={10}
              y={14.5}
              fill="#F4F4F5"
              fontSize="9.5"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {(node.label || 'D-FF').slice(0, 10)}
            </text>
            <text
              x={def.width - 10}
              y={14.5}
              textAnchor="end"
              fill={rstVal === 1 ? '#EF4444' : '#71717A'}
              fontSize="8.5"
              fontWeight="600"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {rstVal === 1 ? 'RST' : 'REG'}
            </text>
            <path
              d="M 1 54 L 8 60 L 1 66"
              fill="none"
              stroke={clkVal === 1 ? '#FBBF24' : '#71717A'}
              strokeWidth={1.6}
              strokeLinejoin="round"
            />
            <rect
              x={48}
              y={36}
              width={44}
              height={46}
              rx={6}
              fill="#121215"
              stroke={qVal === 1 ? '#D97706' : '#2E2E34'}
              strokeWidth={1.2}
            />
            <text
              x={70}
              y={49}
              textAnchor="middle"
              fill="#71717A"
              fontSize="8.5"
              fontWeight="600"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              Q
            </text>
            <text
              x={70}
              y={72}
              textAnchor="middle"
              fill={qVal === 1 ? '#FBBF24' : '#D4D4D8'}
              fontSize="18"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {qVal}
            </text>
          </g>
        );
      })()}

      {/* MUX2: 2:1 Multiplexer IC (140x100) */}
      {node.type === 'MUX2' && (() => {
        const sel = portValues['in2'] ?? 0;
        return (
          <g pointerEvents="none">
            <path
              d={`M 0 10 Q 0 0 10 0 H ${def.width - 10} Q ${def.width} 0 ${def.width} 10 V 22 H 0 Z`}
              fill="#222227"
            />
            <line x1={0} y1={22} x2={def.width} y2={22} stroke="#2E2E34" strokeWidth={1} />
            <text
              x={10}
              y={14.5}
              fill="#F4F4F5"
              fontSize="9.5"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {(node.label || 'MUX 2:1').slice(0, 10)}
            </text>
            <path
              d={sel === 0 ? 'M 32 40 C 58 40, 68 60, 104 60' : 'M 32 60 L 104 60'}
              fill="none"
              stroke={isHigh ? '#F59E0B' : '#A1A1AA'}
              strokeWidth={2}
              strokeLinecap="round"
            />
            <rect
              x={48}
              y={70}
              width={44}
              height={20}
              rx={5}
              fill="#121215"
              stroke="#2E2E34"
              strokeWidth={1}
            />
            <text
              x={70}
              y={83.5}
              textAnchor="middle"
              fill="#D4D4D8"
              fontSize="10"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {sel === 0 ? 'CH:A' : 'CH:B'}
            </text>
          </g>
        );
      })()}

      {/* ADDER: 1-bit Full Adder IC (140x100) */}
      {node.type === 'ADDER' && (() => {
        const sumVal = portValues['out0'] ?? 0;
        const coutVal = portValues['out1'] ?? 0;
        return (
          <g pointerEvents="none">
            <path
              d={`M 0 10 Q 0 0 10 0 H ${def.width - 10} Q ${def.width} 0 ${def.width} 10 V 22 H 0 Z`}
              fill="#222227"
            />
            <line x1={0} y1={22} x2={def.width} y2={22} stroke="#2E2E34" strokeWidth={1} />
            <text
              x={10}
              y={14.5}
              fill="#F4F4F5"
              fontSize="9.5"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {(node.label || 'FULL ADD').slice(0, 10)}
            </text>
            <text
              x={def.width - 10}
              y={14.5}
              textAnchor="end"
              fill="#71717A"
              fontSize="8.5"
              fontWeight="600"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              ALU
            </text>
            <rect
              x={46}
              y={36}
              width={48}
              height={46}
              rx={6}
              fill="#121215"
              stroke={sumVal === 1 || coutVal === 1 ? '#D97706' : '#2E2E34'}
              strokeWidth={1.1}
            />
            <text
              x={70}
              y={57}
              textAnchor="middle"
              fill={sumVal === 1 || coutVal === 1 ? '#FBBF24' : '#A1A1AA'}
              fontSize="16"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              +
            </text>
            <text
              x={70}
              y={73}
              textAnchor="middle"
              fill="#A1A1AA"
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
              d={`M 0 10 Q 0 0 10 0 H ${def.width - 10} Q ${def.width} 0 ${def.width} 10 V 22 H 0 Z`}
              fill="#222227"
            />
            <line
              x1={0}
              y1={22}
              x2={def.width}
              y2={22}
              stroke="#2E2E34"
              strokeWidth={1}
            />
            <text x={10} y={14.5} fill="#F4F4F5" fontSize="10" fontWeight="700">
              {shortTitle}
            </text>
            <text
              x={def.width - 10}
              y={14.5}
              textAnchor="end"
              fill="#71717A"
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
                strokeColor={isHigh ? '#FBBF24' : '#A1A1AA'}
              />
            </g>
            {isOscillating && (
              <text
                x={def.width - 10}
                y={def.height - 8}
                textAnchor="end"
                fill="#EF4444"
                fontSize="11"
                fontWeight="700"
              >
                !
              </text>
            )}
          </g>
        );
      })()}

      {/* Standard Logic gates (120x80) */}
      {node.type !== 'INPUT' &&
        node.type !== 'CLOCK' &&
        node.type !== 'OUTPUT' &&
        node.type !== 'HEX7SEG' &&
        node.type !== 'DFF' &&
        node.type !== 'MUX2' &&
        node.type !== 'ADDER' &&
        node.type !== 'CUSTOM' && (
          <g pointerEvents="none">
            <g transform={`translate(${(def.width - 56) / 2}, 15)`}>
              <GateSymbol
                type={node.type}
                width={56}
                height={34}
                className="w-[56px] h-[34px]"
                strokeColor={isHigh ? '#FBBF24' : '#D4D4D8'}
              />
            </g>
            <text
              x={def.width / 2}
              y={def.height - 11}
              textAnchor="middle"
              fill={isHigh ? '#FBBF24' : '#A1A1AA'}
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
                fill="#EF4444"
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
          ? '#60A5FA'
          : pVal === 1
            ? '#F59E0B'
            : port.direction === 'in'
              ? '#111113'
              : '#3F3F46';

        const portStroke =
          isPendingSource || isHovered
            ? '#60A5FA'
            : isValidCandidate
              ? '#60A5FA'
              : pVal === 1
                ? '#FDE68A'
                : '#A1A1AA';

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
                    ? 'rgba(96, 165, 250, 0.25)'
                    : 'rgba(96, 165, 250, 0.14)'
                }
                stroke="#60A5FA"
                strokeWidth={1.5}
                pointerEvents="none"
              />
            )}

            <circle
              r={6}
              fill={portFill}
              stroke={portStroke}
              strokeWidth={1.8}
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
                  fill="#71717A"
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
