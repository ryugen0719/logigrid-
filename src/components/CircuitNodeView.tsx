import type React from 'react';
import type { CircuitNode, PortRef, ThemeMode } from '../types/circuit';
import { computeSevenSeg, getNodeDefinition } from '../utils/gates';
import {
  CANVAS_THEMES,
  getGateVisualCategory,
  type CanvasThemePalette,
} from '../utils/theme';
import { computePortHighlight } from '../utils/wiringProximity';
import { GateSymbol } from './GateSymbol';

interface InputToggleSwitchProps {
  checked: boolean;
  tokens: CanvasThemePalette['inputSwitch'];
  testId?: string;
}

/**
 * Minimal pure-SVG toggle switch built directly inside the INPUT card.
 * Guarantees exact card z-order/occlusion, accurate initial state, and silky-smooth CSS glide animation.
 */
function InputToggleSwitch({ checked, tokens, testId }: InputToggleSwitchProps) {
  return (
    <g
      transform="translate(13, 35)"
      data-testid={testId}
      data-checked={checked ? 'true' : 'false'}
      pointerEvents="none"
    >
      {/* Pure flat capsule track (56x28, rx=14) */}
      <rect
        x={0}
        y={0}
        width={56}
        height={28}
        rx={14}
        fill={checked ? tokens.trackOn : tokens.trackOff}
        stroke={checked ? tokens.trackOn : tokens.trackOffStroke}
        strokeWidth={1.25}
        className="input-switch-surface"
      />

      {/* Flat circular thumb (20x20, 4px inset, 28px smooth glide travel) */}
      <g
        data-testid={testId ? `${testId}-knob` : undefined}
        className="input-switch-knob"
        style={{ transform: checked ? 'translateX(28px)' : 'translateX(0px)' }}
      >
        <circle
          cx={14}
          cy={14}
          r={10}
          fill={checked ? tokens.knobOn : tokens.knobOff}
          className="input-switch-surface"
        />
      </g>
    </g>
  );
}

interface CircuitNodeViewProps {
  node: CircuitNode;
  value: 0 | 1;
  portValues: Record<string, 0 | 1>;
  isSelected: boolean;
  isOscillating: boolean;
  zoom: number;
  pendingPort: PortRef | null;
  hoveredPort: PortRef | null;
  wireTipWorld: { x: number; y: number } | null;
  showPortLabels: boolean;
  theme: ThemeMode;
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
  wireTipWorld,
  showPortLabels,
  theme,
  onNodePointerDown,
  onNodeContextMenu,
  onPortPointerDown,
}: CircuitNodeViewProps) {
  const def = getNodeDefinition(node);
  const palette = CANVAS_THEMES[theme];
  const isHigh = value === 1;
  const portHitRadius =
    def.ports.length >= 4
      ? Math.max(10.5, Math.min(13, 11.5 / zoom))
      : Math.max(18, Math.min(30, 22 / zoom));

  const isCompatibleTargetNode =
    pendingPort !== null &&
    pendingPort.nodeId !== node.id &&
    def.ports.some((p) => p.direction !== pendingPort.direction);

  const catToken = palette.categoryColors[getGateVisualCategory(node.type)];

  // Pure flat single-color block: no dark border when idle, crisp flat Amber border when HIGH
  const borderStroke = isSelected
    ? palette.cardBorderSelected
    : isOscillating
      ? palette.cardBorderOscillating
      : isHigh
        ? palette.signalHigh
        : catToken.blockFill;

  // Blender-style compact circular wire waypoint / fanout node (40x40 bounding box, centered at 20,20)
  if (node.type === 'REROUTE') {
    const targetPortId =
      pendingPort && pendingPort.direction === 'out' ? 'in0' : 'out0';
    const isPendingSource = pendingPort?.nodeId === node.id;
    const isValidCandidate =
      pendingPort !== null && pendingPort.nodeId !== node.id;
    const isHovered = hoveredPort?.nodeId === node.id;
    const highlight = computePortHighlight({
      isPendingSource,
      isValidCandidate,
      isHovered,
      portWorldPos: { x: node.x + 20, y: node.y + 20 },
      wireTipWorld,
    });

    const dotFill =
      highlight.level === 'source'
        ? palette.portSnapStroke
        : isHigh
          ? palette.signalHigh
          : palette.cardFill;
    const dotStroke =
      highlight.level === 'source' || highlight.level === 'snap'
        ? palette.portSnapStroke
        : highlight.level === 'near'
          ? palette.portProximityStroke
          : isSelected
            ? palette.cardBorderSelected
            : isHigh
              ? palette.signalHighStroke
              : palette.wireLow;
    const dotRadius =
      highlight.level === 'snap'
        ? 9
        : highlight.level === 'near'
          ? 8.2
          : 7.5;

    return (
      <g
        transform={`translate(${node.x}, ${node.y})`}
        data-testid={`node-${node.id}`}
        data-node-type="REROUTE"
        data-node-value={value}
        className={`group ${
          isValidCandidate
            ? 'cursor-crosshair'
            : 'cursor-grab active:cursor-grabbing'
        }`}
        onPointerDown={(e) => onNodePointerDown(e, node)}
        onContextMenu={(e) => onNodeContextMenu(e, node)}
      >
        {/* Invisible port anchor marker for hit testing & automated checks */}
        <g
          transform="translate(20, 20)"
          data-testid={`port-${node.id}-${targetPortId}`}
          data-port-highlight={highlight.level}
        >
          {/* Generous hit target */}
          <circle r={17} fill="transparent" />

          {/* Selection dashed ring */}
          {isSelected && (
            <circle
              r={13}
              fill={palette.selectionRingFill}
              stroke={palette.selectionRingStroke}
              strokeWidth={1.5}
              strokeDasharray="3.5 2.5"
              opacity={0.95}
              pointerEvents="none"
            />
          )}

          {/* Proximity / snap cue during wiring */}
          {highlight.level === 'source' && (
            <circle
              r={12.5}
              fill={palette.portSnapFill}
              stroke={palette.portSnapStroke}
              strokeWidth={1.4}
              opacity={0.85}
              pointerEvents="none"
            />
          )}
          {highlight.level === 'snap' && (
            <circle
              r={13.5}
              fill={palette.portSnapFill}
              stroke={palette.portSnapStroke}
              strokeWidth={1.6}
              opacity={0.95}
              pointerEvents="none"
            />
          )}
          {highlight.level === 'near' && (
            <circle
              r={12}
              fill={palette.portProximityFill}
              stroke={palette.portProximityStroke}
              strokeWidth={1.25}
              opacity={Number((highlight.intensity * 0.72).toFixed(2))}
              pointerEvents="none"
            />
          )}

          {/* Main circular junction dot (flat, no radial glow) */}
          <circle
            r={dotRadius}
            fill={dotFill}
            stroke={dotStroke}
            strokeWidth={isSelected || highlight.level === 'snap' ? 2.1 : 1.8}
            pointerEvents="none"
          />

          {/* Crisp inner core */}
          <circle
            r={2.6}
            fill={
              isHigh
                ? palette.cardFill
                : isSelected
                  ? palette.cardBorderSelected
                  : palette.textSecondary
            }
            pointerEvents="none"
          />
        </g>

        {/* Right-side Blender-like branch-out (+) handle: drag or tap to fan out a new wire */}
        {pendingPort === null && (
          <g
            transform="translate(39, 20)"
            role="button"
            data-testid={`reroute-branch-${node.id}`}
            aria-label="この中継点から新しい配線を分岐"
            className={`cursor-crosshair transition-opacity duration-150 ${
              isSelected
                ? 'opacity-100'
                : 'opacity-0 group-hover:opacity-100'
            }`}
            onPointerDown={(e) => {
              e.stopPropagation();
              onPortPointerDown(e, {
                nodeId: node.id,
                portId: 'out0',
                direction: 'out',
              });
            }}
          >
            <circle r={13} fill="transparent" />
            <line
              x1={-11.5}
              y1={0}
              x2={-7.5}
              y2={0}
              stroke={isHigh ? palette.signalHigh : palette.wireSelected}
              strokeWidth={1.5}
              strokeLinecap="round"
              pointerEvents="none"
            />
            <circle
              r={7.5}
              fill={palette.wireHandleFill}
              stroke={isHigh ? palette.signalHigh : palette.wireSelected}
              strokeWidth={1.6}
            />
            <path
              d="M -3 0 H 3 M 0 -3 V 3"
              stroke={isHigh ? palette.signalHighText : palette.wireSelected}
              strokeWidth={1.7}
              strokeLinecap="round"
              pointerEvents="none"
            />
          </g>
        )}

        {/* Optional compact bus/waypoint label below dot */}
        {node.label && (
          <text
            x={20}
            y={41}
            textAnchor="middle"
            fill={isHigh ? palette.signalHighText : palette.textSecondary}
            fontSize="10"
            fontWeight="600"
            style={{ fontFamily: 'var(--font-mono)' }}
            pointerEvents="none"
          >
            {node.label.slice(0, 12)}
          </text>
        )}
      </g>
    );
  }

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
      {/* Selection outer dashed ring */}
      {isSelected && (
        <rect
          x={-4.5}
          y={-4.5}
          width={def.width + 9}
          height={def.height + 9}
          rx={13.5}
          fill={palette.selectionRingFill}
          stroke={palette.selectionRingStroke}
          strokeWidth={1.75}
          strokeDasharray="4 3"
          opacity={0.95}
          pointerEvents="none"
        />
      )}

      {/* Pure Flat Single-Color Block body (zero 3D lip, zero gloss, zero inner boxes) */}
      <rect
        x={0}
        y={0}
        width={def.width}
        height={def.height}
        rx={10}
        fill={catToken.blockFill}
        stroke={borderStroke}
        strokeWidth={isSelected || isHigh || isOscillating ? 2 : 1}
      />

      {/* INPUT: Pure flat Sky-Cyan block with direct flat toggle & 0/1 readout (120x80) */}
      {node.type === 'INPUT' && (
        <g pointerEvents="none">
          <text
            x={13}
            y={22}
            fill="#FFFFFF"
            fontSize="11.5"
            fontWeight="700"
            letterSpacing="0.01em"
          >
            {(node.label || '入力 IN').slice(0, 10)}
          </text>
          <InputToggleSwitch
            checked={isHigh}
            tokens={palette.inputSwitch}
            testId={`input-switch-${node.id}`}
          />
          <text
            x={93}
            y={56}
            textAnchor="middle"
            fill={isHigh ? palette.signalOnBlock : '#FFFFFF'}
            fontSize="19"
            fontWeight="700"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {value}
          </text>
        </g>
      )}

      {/* CLOCK: Pure flat Sky-Cyan block with direct square wave & 0/1 readout (120x80) */}
      {node.type === 'CLOCK' && (
        <g pointerEvents="none">
          <text
            x={13}
            y={22}
            fill="#FFFFFF"
            fontSize="10.5"
            fontWeight="700"
            letterSpacing="0.04em"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {(node.label || 'CLK').slice(0, 10)}
          </text>
          <path
            d="M16 57 H25 V41 H39 V57 H53 V41 H67 V57 H75"
            fill="none"
            stroke={isHigh ? palette.signalOnBlock : '#FFFFFF'}
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <text
            x={94}
            y={55.5}
            textAnchor="middle"
            fill={isHigh ? palette.signalOnBlock : '#FFFFFF'}
            fontSize="16"
            fontWeight="700"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {value}
          </text>
        </g>
      )}

      {/* OUTPUT: Pure flat Emerald block with direct flat LED circle & 0/1 readout (120x80) */}
      {node.type === 'OUTPUT' && (() => {
        const outLabel = (node.label || '出力 OUT').slice(0, 10);
        const outFontSize =
          outLabel.length <= 5 ? 14 : outLabel.length <= 8 ? 12.5 : 11;
        return (
          <g pointerEvents="none">
            <text
              data-testid={`output-legend-${node.id}`}
              x={def.width / 2}
              y={22.5}
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize={outFontSize}
              fontWeight="700"
              letterSpacing="0.01em"
            >
              {outLabel}
            </text>
            <line
              x1={12}
              y1={30}
              x2={def.width - 12}
              y2={30}
              stroke="rgba(255, 255, 255, 0.26)"
              strokeWidth={1}
            />
            <circle
              cx={39}
              cy={54.5}
              r={11}
              fill={isHigh ? palette.signalOnBlock : 'rgba(255, 255, 255, 0.16)'}
              stroke={isHigh ? palette.signalOnBlock : 'rgba(255, 255, 255, 0.80)'}
              strokeWidth={1.7}
            />
            <text
              x={82}
              y={62}
              textAnchor="middle"
              fill={isHigh ? palette.signalOnBlock : '#FFFFFF'}
              fontSize="21"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {value}
            </text>
          </g>
        );
      })()}

      {/* HEX7SEG: Pure flat Emerald block with direct flat 7-segment display (120x120) */}
      {node.type === 'HEX7SEG' && (() => {
        const segState = computeSevenSeg(
          portValues['in3'] ?? 0,
          portValues['in2'] ?? 0,
          portValues['in1'] ?? 0,
          portValues['in0'] ?? 0,
        );
        const onColor = palette.signalOnBlock;
        const offColor = 'rgba(255, 255, 255, 0.20)';
        const s = segState.segments;
        return (
          <g pointerEvents="none">
            <text
              data-testid={`hex7seg-legend-${node.id}`}
              x={def.width / 2}
              y={20}
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="12"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {(node.label || `DEC ${segState.value}`).slice(0, 10)}
            </text>
            <line
              x1={12}
              y1={26.5}
              x2={def.width - 12}
              y2={26.5}
              stroke="rgba(255, 255, 255, 0.24)"
              strokeWidth={1}
            />
            <g transform="translate(46, 36)">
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

      {/* DFF: Pure flat Violet D Flip-Flop IC (140x100) */}
      {node.type === 'DFF' && (() => {
        const qVal = portValues['out0'] ?? value;
        const clkVal = portValues['in1'] ?? 0;
        const rstVal = portValues['in2'] ?? 0;
        return (
          <g pointerEvents="none">
            <line
              x1={10}
              y1={24}
              x2={def.width - 10}
              y2={24}
              stroke="rgba(255, 255, 255, 0.26)"
              strokeWidth={1}
            />
            <text
              x={12}
              y={16}
              fill="#FFFFFF"
              fontSize="10"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {(node.label || 'D-FF').slice(0, 10)}
            </text>
            <text
              x={def.width - 12}
              y={16}
              textAnchor="end"
              fill={rstVal === 1 ? palette.signalOnBlock : 'rgba(255, 255, 255, 0.78)'}
              fontSize="8.5"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {rstVal === 1 ? 'RST' : 'REG'}
            </text>
            <path
              d="M 1 54 L 8 60 L 1 66"
              fill="none"
              stroke={clkVal === 1 ? palette.signalOnBlock : 'rgba(255, 255, 255, 0.85)'}
              strokeWidth={1.7}
              strokeLinejoin="round"
            />
            <text
              x={70}
              y={47}
              textAnchor="middle"
              fill="rgba(255, 255, 255, 0.75)"
              fontSize="9"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              Q
            </text>
            <text
              x={70}
              y={74}
              textAnchor="middle"
              fill={qVal === 1 ? palette.signalOnBlock : '#FFFFFF'}
              fontSize="22"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {qVal}
            </text>
          </g>
        );
      })()}

      {/* MUX2: Pure flat Violet 2:1 Multiplexer IC (140x100) */}
      {node.type === 'MUX2' && (() => {
        const sel = portValues['in2'] ?? 0;
        return (
          <g pointerEvents="none">
            <line
              x1={10}
              y1={24}
              x2={def.width - 10}
              y2={24}
              stroke="rgba(255, 255, 255, 0.26)"
              strokeWidth={1}
            />
            <text
              x={12}
              y={16}
              fill="#FFFFFF"
              fontSize="10"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {(node.label || 'MUX 2:1').slice(0, 10)}
            </text>
            <path
              d={sel === 0 ? 'M 36 42 C 58 42, 68 60, 104 60' : 'M 36 60 L 104 60'}
              fill="none"
              stroke={isHigh ? palette.signalOnBlock : '#FFFFFF'}
              strokeWidth={2.2}
              strokeLinecap="round"
            />
            <text
              x={70}
              y={84}
              textAnchor="middle"
              fill={isHigh ? palette.signalOnBlock : 'rgba(255, 255, 255, 0.90)'}
              fontSize="10.5"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {sel === 0 ? 'CH:A' : 'CH:B'}
            </text>
          </g>
        );
      })()}

      {/* ADDER: Pure flat Violet 1-bit Full Adder IC (140x100) */}
      {node.type === 'ADDER' && (() => {
        const sumVal = portValues['out0'] ?? 0;
        const coutVal = portValues['out1'] ?? 0;
        const hasOut = sumVal === 1 || coutVal === 1;
        return (
          <g pointerEvents="none">
            <line
              x1={10}
              y1={24}
              x2={def.width - 10}
              y2={24}
              stroke="rgba(255, 255, 255, 0.26)"
              strokeWidth={1}
            />
            <text
              x={12}
              y={16}
              fill="#FFFFFF"
              fontSize="10"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {(node.label || 'FULL ADD').slice(0, 10)}
            </text>
            <text
              x={def.width - 12}
              y={16}
              textAnchor="end"
              fill="rgba(255, 255, 255, 0.78)"
              fontSize="8.5"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              ALU
            </text>
            <text
              x={70}
              y={57}
              textAnchor="middle"
              fill={hasOut ? palette.signalOnBlock : '#FFFFFF'}
              fontSize="20"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              +
            </text>
            <text
              x={70}
              y={77}
              textAnchor="middle"
              fill={hasOut ? palette.signalOnBlock : 'rgba(255, 255, 255, 0.88)'}
              fontSize="11.5"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {coutVal}
              {sumVal}
            </text>
          </g>
        );
      })()}

      {/* CUSTOM: Pure flat Coral Rose Functional IC Block */}
      {node.type === 'CUSTOM' && node.custom && (() => {
        const title = node.custom.title || '機能ブロック';
        const shortTitle = title.length > 10 ? `${title.slice(0, 10)}…` : title;
        const innerCount = node.custom.nodes.length;
        return (
          <g pointerEvents="none">
            <line
              x1={10}
              y1={24}
              x2={def.width - 10}
              y2={24}
              stroke="rgba(255, 255, 255, 0.26)"
              strokeWidth={1}
            />
            <text x={12} y={16} fill="#FFFFFF" fontSize="10" fontWeight="700">
              {shortTitle}
            </text>
            <text
              x={def.width - 12}
              y={16}
              textAnchor="end"
              fill="rgba(255, 255, 255, 0.78)"
              fontSize="8.5"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {innerCount}IC
            </text>
            <g
              transform={`translate(${(def.width - 30) / 2}, ${Math.max(34, (def.height + 24 - 18) / 2)})`}
            >
              <GateSymbol
                type="CUSTOM"
                width={30}
                height={18}
                className="w-[30px] h-[18px]"
                strokeColor={isHigh ? palette.signalOnBlock : '#FFFFFF'}
              />
            </g>
            {isOscillating && (
              <text
                x={def.width - 10}
                y={def.height - 8}
                textAnchor="end"
                fill={palette.signalOnBlock}
                fontSize="11"
                fontWeight="700"
              >
                !
              </text>
            )}
          </g>
        );
      })()}

      {/* Standard Logic Gates (120x80): Pure flat Cobalt single-color block + crisp white/amber MIL symbol */}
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
                strokeColor={isHigh ? palette.signalOnBlock : '#FFFFFF'}
              />
            </g>
            <text
              x={def.width / 2}
              y={def.height - 11}
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="11"
              fontWeight="700"
              letterSpacing="0.06em"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {node.label ? node.label.slice(0, 10) : def.label}
            </text>
            {isOscillating && (
              <text
                x={12}
                y={16}
                textAnchor="start"
                fill={palette.signalOnBlock}
                fontSize="11"
                fontWeight="700"
              >
                !
              </text>
            )}
          </g>
        )}

      {/* Flat crisp ports with subtle proximity-based highlighting */}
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

        const highlight = computePortHighlight({
          isPendingSource,
          isValidCandidate,
          isHovered,
          portWorldPos: { x: node.x + port.dx, y: node.y + port.dy },
          wireTipWorld,
        });

        const portFill =
          highlight.level === 'source'
            ? palette.portSnapStroke
            : pVal === 1
              ? palette.signalHigh
              : port.direction === 'in'
                ? palette.canvasBg
                : '#FFFFFF';

        const portStroke =
          highlight.level === 'source' || highlight.level === 'snap'
            ? palette.portSnapStroke
            : highlight.level === 'near'
              ? palette.portProximityStroke
              : pVal === 1
                ? '#FFFFFF'
                : catToken.blockFill;

        const portRadius =
          highlight.level === 'snap'
            ? 6.6
            : highlight.level === 'near'
              ? 6.1
              : 5.8;

        return (
          <g
            key={port.id}
            transform={`translate(${port.dx}, ${port.dy})`}
            data-testid={`port-${node.id}-${port.id}`}
            data-port-highlight={highlight.level}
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
            {/* Subtle proximity or snap cue — never lit on distant ports */}
            {highlight.level === 'source' && (
              <circle
                r={9.5}
                fill={palette.portSnapFill}
                stroke={palette.portSnapStroke}
                strokeWidth={1.3}
                opacity={0.85}
                pointerEvents="none"
              />
            )}
            {highlight.level === 'snap' && (
              <circle
                r={10.5}
                fill={palette.portSnapFill}
                stroke={palette.portSnapStroke}
                strokeWidth={1.5}
                opacity={0.92}
                pointerEvents="none"
              />
            )}
            {highlight.level === 'near' && (
              <circle
                r={9}
                fill={palette.portProximityFill}
                stroke={palette.portProximityStroke}
                strokeWidth={1.2}
                opacity={Number((highlight.intensity * 0.68).toFixed(2))}
                pointerEvents="none"
              />
            )}

            <circle
              r={portRadius}
              fill={portFill}
              stroke={portStroke}
              strokeWidth={highlight.level === 'snap' || pVal === 1 ? 2 : 1.8}
              pointerEvents="none"
            />

            {showPortLabels &&
              node.type !== 'INPUT' &&
              node.type !== 'CLOCK' &&
              node.type !== 'OUTPUT' && (
                <text
                  x={port.direction === 'in' ? 10.5 : -10.5}
                  y={3.8}
                  textAnchor={port.direction === 'in' ? 'start' : 'end'}
                  fill={catToken.blockPortLabel}
                  fontSize="9.5"
                  fontWeight="700"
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
