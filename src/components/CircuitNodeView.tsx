import type React from 'react';
import type { CircuitNode, PortRef, ThemeMode } from '../types/circuit';
import {
  computeSevenSeg,
  disassembleCpuInstruction,
  evaluateAlu4,
  evaluateDec24,
  getNodeDefinition,
  sanitizeRomData,
} from '../utils/gates';
import {
  CANVAS_THEMES,
  getGateVisualCategory,
  type CanvasThemePalette,
} from '../utils/theme';
import {
  getPortHitRadiusWorld,
  getZoomInteractionPolicy,
} from '../utils/canvasInteraction';
import { computePortHighlight } from '../utils/wiringProximity';
import { GateSymbol } from './GateSymbol';

interface InputToggleSwitchProps {
  checked: boolean;
  tokens: CanvasThemePalette['inputSwitch'];
  testId?: string;
}

/**
 * Pure-SVG toggle switch built directly inside the INPUT card.
 * High contrast against #F2C94C yellow in both Light and Dark themes.
 */
function InputToggleSwitch({ checked, tokens, testId }: InputToggleSwitchProps) {
  return (
    <g
      transform="translate(13, 35)"
      data-testid={testId}
      data-checked={checked ? 'true' : 'false'}
      pointerEvents="none"
    >
      {/* Flat capsule track (56x28, rx=14) */}
      <rect
        x={0}
        y={0}
        width={56}
        height={28}
        rx={14}
        fill={checked ? tokens.trackOn : tokens.trackOff}
        stroke={checked ? tokens.trackOnStroke : tokens.trackOffStroke}
        strokeWidth={1.4}
        className="input-switch-surface"
      />

      {/* Circular thumb (20x20, 4px inset, 28px smooth glide travel) */}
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
  readOnly?: boolean;
  isPanOverride?: boolean;
  onNodePointerDown: (e: React.PointerEvent, node: CircuitNode) => void;
  onNodeDoubleClick?: (e: React.MouseEvent, node: CircuitNode) => void;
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
  readOnly = false,
  isPanOverride = false,
  onNodePointerDown,
  onNodeDoubleClick,
  onNodeContextMenu,
  onPortPointerDown,
}: CircuitNodeViewProps) {
  const BODY_INSET = 4;
  const def = getNodeDefinition(node);
  const palette = CANVAS_THEMES[theme];
  const isHigh = value === 1;
  const zoomPolicy = getZoomInteractionPolicy(zoom, {
    readOnly,
    hasPendingConnection: pendingPort !== null,
  });
  const portHitRadius = getPortHitRadiusWorld(zoom, def.ports.length);

  const isCompatibleTargetNode =
    pendingPort !== null &&
    pendingPort.nodeId !== node.id &&
    def.ports.some((p) => p.direction !== pendingPort.direction);

  const roleCategory = getGateVisualCategory(node.type);
  const catToken = palette.categoryColors[roleCategory];

  // Category color stays intact even when selected; selection is shown via outer outline.
  const borderStroke = isOscillating
    ? palette.cardBorderOscillating
    : catToken.blockBorder;

  // Compact circular wire waypoint / fanout node (40x40 bounding box, centered at 20,20)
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
        data-node-role={roleCategory}
        data-node-value={value}
        className={`group ${
          isValidCandidate
            ? 'cursor-crosshair'
            : 'cursor-grab active:cursor-grabbing'
        }`}
        onPointerDown={(e) => onNodePointerDown(e, node)}
        onContextMenu={(e) => onNodeContextMenu(e, node)}
      >
        <g
          transform="translate(20, 20)"
          data-testid={`port-${node.id}-${targetPortId}`}
          data-port-highlight={highlight.level}
        >
          <circle r={17} fill="transparent" />

          {isSelected && (() => {
            const safeZoom = Math.max(0.08, zoom);
            const isLowZoom = safeZoom < 0.6;
            const ringR = Math.max(13, Math.min(44, 11 / safeZoom));
            const ringStroke = Math.max(1.8, 2.6 / safeZoom);
            return (
              <g pointerEvents="none">
                {isLowZoom && (
                  <circle
                    r={ringR + 4 / safeZoom}
                    fill="none"
                    stroke={palette.selectionRingStroke}
                    strokeWidth={6 / safeZoom}
                    opacity={0.22}
                  />
                )}
                <circle
                  r={ringR}
                  fill={palette.selectionRingFill}
                  stroke={palette.selectionRingStroke}
                  strokeWidth={ringStroke}
                  strokeDasharray={isLowZoom ? undefined : '3.5 2.5'}
                  opacity={0.98}
                />
              </g>
            );
          })()}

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

          <circle
            r={dotRadius}
            fill={dotFill}
            stroke={dotStroke}
            strokeWidth={isSelected || highlight.level === 'snap' ? 2.1 : 1.8}
            pointerEvents="none"
          />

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

        {pendingPort === null && zoomPolicy.showRerouteBranchHandle && !readOnly && !isPanOverride && (
          <g
            transform="translate(39, 20)"
            role="button"
            data-testid={`reroute-branch-${node.id}`}
            aria-label="この中継点から新しい配線を分岐"
            className={`cursor-crosshair transition-opacity duration-150 ${
              isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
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
      data-node-role={roleCategory}
      data-node-value={value}
      className={
        isPanOverride
          ? 'cursor-grab active:cursor-grabbing'
          : isCompatibleTargetNode
            ? 'cursor-crosshair'
            : (node.type === 'INPUT' || node.type === 'CLOCK') && zoomPolicy.allowNodeToggleOnTap
              ? 'cursor-pointer'
              : 'cursor-grab active:cursor-grabbing'
      }
      onPointerDown={(e) => onNodePointerDown(e, node)}
      onDoubleClick={(e) => {
        if (onNodeDoubleClick) {
          onNodeDoubleClick(e, node);
        }
      }}
      onContextMenu={(e) => onNodeContextMenu(e, node)}
    >
      {/* Zoom-compensated selection outer outline — remains unmistakable even at 15% zoom */}
      {isSelected && (() => {
        const safeZoom = Math.max(0.08, zoom);
        const isLowZoom = safeZoom < 0.6;
        const pad = Math.max(3.5, Math.min(26, 4.2 / safeZoom));
        const strokeW = Math.max(1.9, 2.6 / safeZoom);
        const rx = Math.min(22, 8.5 + pad);
        const x = BODY_INSET - pad;
        const y = BODY_INSET - pad;
        const w = def.width - (BODY_INSET - pad) * 2;
        const h = def.height - (BODY_INSET - pad) * 2;
        return (
          <g pointerEvents="none" data-testid={`node-selection-ring-${node.id}`}>
            {isLowZoom && (
              <rect
                x={x}
                y={y}
                width={w}
                height={h}
                rx={rx}
                fill={palette.selectionRingFill}
                stroke={palette.selectionRingStroke}
                strokeWidth={7.5 / safeZoom}
                opacity={0.28}
              />
            )}
            <rect
              x={x}
              y={y}
              width={w}
              height={h}
              rx={rx}
              fill={palette.selectionRingFill}
              stroke={palette.selectionRingStroke}
              strokeWidth={strokeW}
              strokeDasharray={isLowZoom ? undefined : '4.5 3'}
              opacity={0.98}
            />
          </g>
        );
      })()}

      {/* Role-colored flat block body (4px inset -> 8px crisp gap between adjacent grid blocks) */}
      <rect
        x={BODY_INSET}
        y={BODY_INSET}
        width={def.width - BODY_INSET * 2}
        height={def.height - BODY_INSET * 2}
        rx={8.5}
        fill={catToken.blockFill}
        stroke={borderStroke}
        strokeWidth={isOscillating ? 2 : 1.25}
      />

      {/* INPUT (#F2C94C): High-contrast dark ink typography + toggle + clear 0/1 readout (120x80) */}
      {node.type === 'INPUT' && (
        <g pointerEvents="none">
          <text
            x={13}
            y={21}
            fill={catToken.blockText}
            fontSize="11.5"
            fontWeight="700"
            letterSpacing="0.01em"
          >
            {(node.label || '入力 IN').slice(0, 10)}
          </text>
          <line
            x1={10}
            y1={27.5}
            x2={def.width - 10}
            y2={27.5}
            stroke={catToken.blockDivider}
            strokeWidth={1}
          />
          <InputToggleSwitch
            checked={isHigh}
            tokens={palette.inputSwitch}
            testId={`input-switch-${node.id}`}
          />
          {isHigh ? (
            <g transform="translate(80, 36)">
              <rect
                x={0}
                y={0}
                width={26}
                height={26}
                rx={6}
                fill="#253047"
              />
              <text
                x={13}
                y={19}
                textAnchor="middle"
                fill="#FDE047"
                fontSize="17"
                fontWeight="700"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                1
              </text>
            </g>
          ) : (
            <text
              x={93}
              y={55}
              textAnchor="middle"
              fill={catToken.blockText}
              fontSize="18"
              fontWeight="700"
              opacity={0.82}
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              0
            </text>
          )}
        </g>
      )}

      {/* CLOCK (#536DDB CONTROL): Crisp white icon + square wave + 0/1 readout (120x80) */}
      {node.type === 'CLOCK' && (
        <g pointerEvents="none">
          <text
            x={13}
            y={20}
            fill={catToken.blockText}
            fontSize="10.5"
            fontWeight="700"
            letterSpacing="0.04em"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {(node.label || 'CLK').slice(0, 9)}
          </text>
          <text
            x={def.width - 11}
            y={19.5}
            textAnchor="end"
            fill={catToken.blockSubText}
            fontSize="8.5"
            fontWeight="700"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            CTRL
          </text>
          <line
            x1={10}
            y1={26.5}
            x2={def.width - 10}
            y2={26.5}
            stroke={catToken.blockDivider}
            strokeWidth={1}
          />
          <path
            d="M15 58 H24 V42 H38 V58 H52 V42 H66 V58 H74"
            fill="none"
            stroke={isHigh ? palette.signalOnBlock : catToken.blockIconStroke}
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <text
            x={94}
            y={56.5}
            textAnchor="middle"
            fill={isHigh ? palette.signalOnBlock : catToken.blockText}
            fontSize="17"
            fontWeight="700"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {value}
          </text>
        </g>
      )}

      {/* OUTPUT (#35B878): Emerald block with high-contrast LED + 0/1 readout (120x80) */}
      {node.type === 'OUTPUT' && (() => {
        const outLabel = (node.label || '出力 OUT').slice(0, 10);
        const outFontSize =
          outLabel.length <= 5 ? 13.5 : outLabel.length <= 8 ? 12 : 11;
        return (
          <g pointerEvents="none">
            <text
              data-testid={`output-legend-${node.id}`}
              x={def.width / 2}
              y={21.5}
              textAnchor="middle"
              fill={catToken.blockText}
              fontSize={outFontSize}
              fontWeight="700"
              letterSpacing="0.01em"
            >
              {outLabel}
            </text>
            <line
              x1={10}
              y1={28.5}
              x2={def.width - 10}
              y2={28.5}
              stroke={catToken.blockDivider}
              strokeWidth={1}
            />
            {/* LED housing */}
            <circle
              cx={39}
              cy={54}
              r={12}
              fill={isHigh ? '#F97316' : palette.ledOffFill}
              stroke={isHigh ? '#FEF08A' : palette.ledOffStroke}
              strokeWidth={isHigh ? 2 : 1.6}
            />
            {isHigh && (
              <circle
                cx={39}
                cy={54}
                r={6.5}
                fill="#FEF08A"
              />
            )}
            <text
              x={82}
              y={61.5}
              textAnchor="middle"
              fill={isHigh ? palette.signalOnBlock : catToken.blockText}
              fontSize="21"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {value}
            </text>
          </g>
        );
      })()}

      {/* HEX7SEG (#35B878 OUTPUT): Emerald block with dark recessed 7-segment display (120x120) */}
      {node.type === 'HEX7SEG' && (() => {
        const segState = computeSevenSeg(
          portValues['in3'] ?? 0,
          portValues['in2'] ?? 0,
          portValues['in1'] ?? 0,
          portValues['in0'] ?? 0,
        );
        const onColor = '#FDE047';
        const offColor = palette.segOffFill;
        const s = segState.segments;
        return (
          <g pointerEvents="none">
            <text
              data-testid={`hex7seg-legend-${node.id}`}
              x={def.width / 2}
              y={19.5}
              textAnchor="middle"
              fill={catToken.blockText}
              fontSize="11.5"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {(node.label || `DEC ${segState.value}`).slice(0, 10)}
            </text>
            {/* Dark recessed display bezel for crisp segment legibility */}
            <rect
              x={38}
              y={28}
              width={62}
              height={80}
              rx={7}
              fill={palette.segBgFill}
              stroke={palette.segBgStroke}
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

      {/* DFF (#9871E8 MEMORY): Purple D Flip-Flop IC (140x100) */}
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
              stroke={catToken.blockDivider}
              strokeWidth={1}
            />
            <text
              x={12}
              y={16}
              fill={catToken.blockText}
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
              fill={rstVal === 1 ? palette.signalOnBlock : catToken.blockSubText}
              fontSize="8.5"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {rstVal === 1 ? 'RST' : 'MEM'}
            </text>
            <path
              d="M 5 54 L 11 60 L 5 66"
              fill="none"
              stroke={clkVal === 1 ? palette.signalOnBlock : catToken.blockIconStroke}
              strokeWidth={1.7}
              strokeLinejoin="round"
            />
            <text
              x={70}
              y={47}
              textAnchor="middle"
              fill={catToken.blockSubText}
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
              fill={qVal === 1 ? palette.signalOnBlock : catToken.blockText}
              fontSize="22"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {qVal}
            </text>
          </g>
        );
      })()}

      {/* MUX2 (#3976D8 PROCESSING): Blue 2:1 Multiplexer IC (140x100) */}
      {node.type === 'MUX2' && (() => {
        const sel = portValues['in2'] ?? 0;
        return (
          <g pointerEvents="none">
            <line
              x1={10}
              y1={24}
              x2={def.width - 10}
              y2={24}
              stroke={catToken.blockDivider}
              strokeWidth={1}
            />
            <text
              x={12}
              y={16}
              fill={catToken.blockText}
              fontSize="10"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {(node.label || 'MUX 2:1').slice(0, 10)}
            </text>
            <text
              x={def.width - 12}
              y={16}
              textAnchor="end"
              fill={catToken.blockSubText}
              fontSize="8.5"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              PROC
            </text>
            <path
              d={sel === 0 ? 'M 36 42 C 58 42, 68 60, 104 60' : 'M 36 60 L 104 60'}
              fill="none"
              stroke={isHigh ? palette.signalOnBlock : catToken.blockIconStroke}
              strokeWidth={2.2}
              strokeLinecap="round"
            />
            <text
              x={70}
              y={84}
              textAnchor="middle"
              fill={isHigh ? palette.signalOnBlock : catToken.blockSubText}
              fontSize="10.5"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {sel === 0 ? 'CH:A' : 'CH:B'}
            </text>
          </g>
        );
      })()}

      {/* ADDER (#3976D8 PROCESSING): Blue 1-bit Full Adder IC (140x100) */}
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
              stroke={catToken.blockDivider}
              strokeWidth={1}
            />
            <text
              x={12}
              y={16}
              fill={catToken.blockText}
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
              fill={catToken.blockSubText}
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
              fill={hasOut ? palette.signalOnBlock : catToken.blockText}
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
              fill={hasOut ? palette.signalOnBlock : catToken.blockSubText}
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

      {/* CUSTOM (#E45D91 CUSTOM CIRCUIT): Dedicated Pink-Magenta User IC Block */}
      {node.type === 'CUSTOM' && node.custom && (() => {
        const title = node.custom.title || 'オリジナル回路';
        const shortTitle = title.length > 11 ? `${title.slice(0, 11)}…` : title;
        const innerCount = node.custom.nodes.length;
        return (
          <g pointerEvents="none">
            <line
              x1={10}
              y1={24}
              x2={def.width - 10}
              y2={24}
              stroke={catToken.blockDivider}
              strokeWidth={1}
            />
            <text
              x={12}
              y={16}
              fill={catToken.blockText}
              fontSize="10"
              fontWeight="700"
            >
              {shortTitle}
            </text>
            <text
              x={def.width - 12}
              y={16}
              textAnchor="end"
              fill={catToken.blockSubText}
              fontSize="8.5"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              IC·{innerCount}
            </text>
            <g
              transform={`translate(${(def.width - 32) / 2}, ${Math.max(33, (def.height + 24 - 22) / 2)})`}
            >
              <GateSymbol
                type="CUSTOM"
                width={32}
                height={20}
                className="w-[32px] h-[20px]"
                strokeColor={isHigh ? palette.signalOnBlock : catToken.blockIconStroke}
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

      {/* LEDMATRIX (#35B878 OUTPUT): 4x4 Dot-Matrix LED Display (160x200) */}
      {node.type === 'LEDMATRIX' && (() => {
        const rows = [
          portValues['r0'] ?? 0,
          portValues['r1'] ?? 0,
          portValues['r2'] ?? 0,
          portValues['r3'] ?? 0,
        ];
        const cols = [
          portValues['c0'] ?? 0,
          portValues['c1'] ?? 0,
          portValues['c2'] ?? 0,
          portValues['c3'] ?? 0,
        ];
        return (
          <g pointerEvents="none">
            <text
              x={def.width / 2}
              y={19.5}
              textAnchor="middle"
              fill={catToken.blockText}
              fontSize="11"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {(node.label || '4×4 MATRIX').slice(0, 12)}
            </text>
            <rect
              x={34}
              y={28}
              width={114}
              height={158}
              rx={7.5}
              fill={palette.segBgFill}
              stroke={palette.segBgStroke}
              strokeWidth={1.2}
            />
            {[0, 1, 2, 3].map((r) =>
              [0, 1, 2, 3].map((c) => {
                const lit = rows[r] === 1 && cols[c] === 1;
                const cx = 50 + c * 27;
                const cy = 49 + r * 39;
                return (
                  <g key={`${r}-${c}`}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={lit ? 9.5 : 8.5}
                      fill={lit ? '#F97316' : palette.segOffFill}
                      stroke={lit ? '#FEF08A' : 'rgba(255,255,255,0.08)'}
                      strokeWidth={lit ? 1.6 : 1}
                    />
                    {lit && (
                      <circle cx={cx} cy={cy} r={4.5} fill="#FEF08A" />
                    )}
                  </g>
                );
              }),
            )}
          </g>
        );
      })()}

      {/* REG4 (#9871E8 MEMORY): 4-bit Register IC with live Hex & 4-bit LEDs (140x180) */}
      {node.type === 'REG4' && (() => {
        const q3 = portValues['q3'] ?? 0;
        const q2 = portValues['q2'] ?? 0;
        const q1 = portValues['q1'] ?? 0;
        const q0 = portValues['q0'] ?? 0;
        const regVal = (q3 << 3) | (q2 << 2) | (q1 << 1) | q0;
        const hexChar = regVal.toString(16).toUpperCase();
        const clkVal = portValues['clk'] ?? 0;
        const rstVal = portValues['rst'] ?? 0;
        const weVal = portValues['we'] ?? 0;
        const bits = [q3, q2, q1, q0];
        return (
          <g pointerEvents="none">
            <line
              x1={10}
              y1={24}
              x2={def.width - 10}
              y2={24}
              stroke={catToken.blockDivider}
              strokeWidth={1}
            />
            <text
              x={12}
              y={16}
              fill={catToken.blockText}
              fontSize="10.5"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {(node.label || '4bit REG').slice(0, 10)}
            </text>
            <text
              x={def.width - 12}
              y={16}
              textAnchor="end"
              fill={rstVal === 1 ? palette.signalOnBlock : catToken.blockSubText}
              fontSize="8.5"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {rstVal === 1 ? 'RST' : 'REG'}
            </text>
            {/* Clock rising-edge triangle next to CLK port (dy=140) */}
            <path
              d="M 5 135 L 11 140 L 5 145"
              fill="none"
              stroke={clkVal === 1 ? palette.signalOnBlock : catToken.blockIconStroke}
              strokeWidth={1.6}
              strokeLinejoin="round"
            />
            {/* Recessed live Hex readout */}
            <rect
              x={38}
              y={38}
              width={64}
              height={60}
              rx={7}
              fill={palette.segBgFill}
              stroke={palette.segBgStroke}
              strokeWidth={1.1}
            />
            <text
              x={70}
              y={78}
              textAnchor="middle"
              fill={regVal > 0 ? '#FDE047' : '#94A3B8'}
              fontSize="30"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {hexChar}
            </text>
            {/* 4-bit binary indicator dots */}
            {bits.map((b, idx) => (
              <circle
                key={idx}
                cx={47 + idx * 15}
                cy={114}
                r={4.5}
                fill={b === 1 ? '#F97316' : 'rgba(15,23,42,0.45)'}
                stroke={b === 1 ? '#FEF08A' : 'rgba(255,255,255,0.22)'}
                strokeWidth={1.1}
              />
            ))}
            <text
              x={70}
              y={136}
              textAnchor="middle"
              fill={catToken.blockSubText}
              fontSize="9.5"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {`0b${q3}${q2}${q1}${q0}`}
            </text>
            <text
              x={70}
              y={156}
              textAnchor="middle"
              fill={weVal === 1 ? palette.signalOnBlock : catToken.blockSubText}
              fontSize="9"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {`DEC ${regVal}`}
            </text>
          </g>
        );
      })()}

      {/* ROM16 (#9871E8 MEMORY): 16x8-bit Programmable ROM with live instruction monitor (160x200) */}
      {node.type === 'ROM16' && (() => {
        const rom = sanitizeRomData(node.romData);
        const addr =
          ((portValues['a3'] ?? 0) << 3) |
          ((portValues['a2'] ?? 0) << 2) |
          ((portValues['a1'] ?? 0) << 1) |
          (portValues['a0'] ?? 0);
        const safeAddr = addr & 0x0f;
        const byte = rom[safeAddr] ?? 0;
        const hexByte = byte.toString(16).toUpperCase().padStart(2, '0');
        const mnemonic = disassembleCpuInstruction(byte);
        const nextAddr1 = (safeAddr + 1) & 0x0f;
        const nextAddr2 = (safeAddr + 2) & 0x0f;
        return (
          <g pointerEvents="none">
            <line
              x1={10}
              y1={24}
              x2={def.width - 10}
              y2={24}
              stroke={catToken.blockDivider}
              strokeWidth={1}
            />
            <text
              x={12}
              y={16}
              fill={catToken.blockText}
              fontSize="10"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {(node.label || 'ROM 16×8').slice(0, 11)}
            </text>
            <text
              x={def.width - 12}
              y={16}
              textAnchor="end"
              fill={catToken.blockSubText}
              fontSize="8.5"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              ROM
            </text>
            <rect
              x={32}
              y={34}
              width={96}
              height={152}
              rx={7}
              fill={palette.segBgFill}
              stroke={palette.segBgStroke}
              strokeWidth={1.1}
            />
            <text
              x={80}
              y={53}
              textAnchor="middle"
              fill="#FDE047"
              fontSize="10.5"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {`PC @0x${safeAddr.toString(16).toUpperCase()}`}
            </text>
            <text
              x={80}
              y={84}
              textAnchor="middle"
              fill="#F8FAFC"
              fontSize="24"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {`0x${hexByte}`}
            </text>
            <rect
              x={38}
              y={94}
              width={84}
              height={22}
              rx={4}
              fill="rgba(249,115,22,0.22)"
              stroke="#F97316"
              strokeWidth={0.9}
            />
            <text
              x={80}
              y={109}
              textAnchor="middle"
              fill="#FDE047"
              fontSize="10"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {mnemonic.slice(0, 11)}
            </text>
            <line
              x1={40}
              y1={126}
              x2={120}
              y2={126}
              stroke="rgba(148,163,184,0.25)"
              strokeWidth={1}
            />
            <text
              x={42}
              y={143}
              fill="#94A3B8"
              fontSize="8.8"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {`${nextAddr1.toString(16).toUpperCase()}:${rom[nextAddr1].toString(16).toUpperCase().padStart(2, '0')} ${disassembleCpuInstruction(rom[nextAddr1]).slice(0, 7)}`}
            </text>
            <text
              x={42}
              y={161}
              fill="#64748B"
              fontSize="8.8"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {`${nextAddr2.toString(16).toUpperCase()}:${rom[nextAddr2].toString(16).toUpperCase().padStart(2, '0')} ${disassembleCpuInstruction(rom[nextAddr2]).slice(0, 7)}`}
            </text>
            <text
              x={80}
              y={178}
              textAnchor="middle"
              fill="#64748B"
              fontSize="8"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              16×8 PROG
            </text>
          </g>
        );
      })()}

      {/* ALU4 (#3976D8 PROCESSING): 4-bit Arithmetic & Logic Unit (160x240) */}
      {node.type === 'ALU4' && (() => {
        const aVal =
          ((portValues['a3'] ?? 0) << 3) |
          ((portValues['a2'] ?? 0) << 2) |
          ((portValues['a1'] ?? 0) << 1) |
          (portValues['a0'] ?? 0);
        const bVal =
          ((portValues['b3'] ?? 0) << 3) |
          ((portValues['b2'] ?? 0) << 2) |
          ((portValues['b1'] ?? 0) << 1) |
          (portValues['b0'] ?? 0);
        const res = evaluateAlu4(
          portValues['a3'] ?? 0,
          portValues['a2'] ?? 0,
          portValues['a1'] ?? 0,
          portValues['a0'] ?? 0,
          portValues['b3'] ?? 0,
          portValues['b2'] ?? 0,
          portValues['b1'] ?? 0,
          portValues['b0'] ?? 0,
          portValues['op1'] ?? 0,
          portValues['op0'] ?? 0,
        );
        const opSym =
          res.opName === 'ADD'
            ? '+'
            : res.opName === 'SUB'
              ? '−'
              : res.opName === 'XOR'
                ? '⊕'
                : '&';
        return (
          <g pointerEvents="none">
            <line
              x1={10}
              y1={24}
              x2={def.width - 10}
              y2={24}
              stroke={catToken.blockDivider}
              strokeWidth={1}
            />
            <text
              x={12}
              y={16}
              fill={catToken.blockText}
              fontSize="10.5"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {(node.label || '4bit ALU').slice(0, 10)}
            </text>
            <text
              x={def.width - 12}
              y={16}
              textAnchor="end"
              fill={catToken.blockSubText}
              fontSize="8.5"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              ALU
            </text>
            {/* Active operation header */}
            <rect
              x={40}
              y={36}
              width={82}
              height={24}
              rx={5}
              fill="rgba(15,23,42,0.4)"
              stroke={catToken.blockDivider}
              strokeWidth={1}
            />
            <text
              x={81}
              y={52}
              textAnchor="middle"
              fill="#FDE047"
              fontSize="12"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {res.opName}
            </text>
            {/* Live equation A op B */}
            <text
              x={81}
              y={79}
              textAnchor="middle"
              fill={catToken.blockText}
              fontSize="12"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {`${aVal.toString(16).toUpperCase()} ${opSym} ${bVal.toString(16).toUpperCase()}`}
            </text>
            {/* Recessed result display */}
            <rect
              x={40}
              y={90}
              width={82}
              height={68}
              rx={7}
              fill={palette.segBgFill}
              stroke={palette.segBgStroke}
              strokeWidth={1.1}
            />
            <text
              x={81}
              y={131}
              textAnchor="middle"
              fill={res.value > 0 ? '#FDE047' : '#94A3B8'}
              fontSize="30"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {res.value.toString(16).toUpperCase()}
            </text>
            <text
              x={81}
              y={150}
              textAnchor="middle"
              fill="#94A3B8"
              fontSize="9.5"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {`${res.y3}${res.y2}${res.y1}${res.y0}`}
            </text>
            {/* Live C & Z flag badges */}
            <rect
              x={40}
              y={172}
              width={38}
              height={24}
              rx={5}
              fill={res.cout === 1 ? '#F97316' : 'rgba(15,23,42,0.4)'}
              stroke={res.cout === 1 ? '#FEF08A' : catToken.blockDivider}
              strokeWidth={1}
            />
            <text
              x={59}
              y={188}
              textAnchor="middle"
              fill={res.cout === 1 ? '#FFFFFF' : catToken.blockSubText}
              fontSize="10.5"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {`C:${res.cout}`}
            </text>
            <rect
              x={84}
              y={172}
              width={38}
              height={24}
              rx={5}
              fill={res.zero === 1 ? '#F97316' : 'rgba(15,23,42,0.4)'}
              stroke={res.zero === 1 ? '#FEF08A' : catToken.blockDivider}
              strokeWidth={1}
            />
            <text
              x={103}
              y={188}
              textAnchor="middle"
              fill={res.zero === 1 ? '#FFFFFF' : catToken.blockSubText}
              fontSize="10.5"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {`Z:${res.zero}`}
            </text>
          </g>
        );
      })()}

      {/* DEC24 (#3976D8 PROCESSING): 2-to-4 Decoder (140x120) */}
      {node.type === 'DEC24' && (() => {
        const dec = evaluateDec24(portValues['in1'] ?? 0, portValues['in0'] ?? 0);
        return (
          <g pointerEvents="none">
            <line
              x1={10}
              y1={24}
              x2={def.width - 10}
              y2={24}
              stroke={catToken.blockDivider}
              strokeWidth={1}
            />
            <text
              x={12}
              y={16}
              fill={catToken.blockText}
              fontSize="10"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {(node.label || 'DEC 2:4').slice(0, 10)}
            </text>
            <text
              x={def.width - 12}
              y={16}
              textAnchor="end"
              fill={catToken.blockSubText}
              fontSize="8.5"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              DEC
            </text>
            {[0, 1, 2, 3].map((ch) => {
              const active = dec.selected === ch;
              const cy = 40 + ch * 20;
              return (
                <g key={ch}>
                  <rect
                    x={42}
                    y={cy - 7}
                    width={54}
                    height={14}
                    rx={4}
                    fill={active ? '#F97316' : 'rgba(15,23,42,0.32)'}
                    stroke={active ? '#FEF08A' : 'transparent'}
                    strokeWidth={0.9}
                  />
                  <text
                    x={69}
                    y={cy + 3.5}
                    textAnchor="middle"
                    fill={active ? '#FFFFFF' : catToken.blockSubText}
                    fontSize="9.5"
                    fontWeight="700"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {`CH ${ch}`}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })()}

      {/* Standard Logic Gates (#F06445 LOGIC): Vibrant coral-orange block + crisp IEEE symbol */}
      {node.type !== 'INPUT' &&
        node.type !== 'CLOCK' &&
        node.type !== 'OUTPUT' &&
        node.type !== 'HEX7SEG' &&
        node.type !== 'LEDMATRIX' &&
        node.type !== 'DFF' &&
        node.type !== 'REG4' &&
        node.type !== 'ROM16' &&
        node.type !== 'MUX2' &&
        node.type !== 'ADDER' &&
        node.type !== 'ALU4' &&
        node.type !== 'DEC24' &&
        node.type !== 'CUSTOM' && (
          <g pointerEvents="none">
            <g transform={`translate(${(def.width - 52) / 2}, 15)`}>
              <GateSymbol
                type={node.type}
                width={52}
                height={32}
                className="w-[52px] h-[32px]"
                strokeColor={isHigh ? palette.signalOnBlock : catToken.blockIconStroke}
              />
            </g>
            <text
              x={def.width / 2}
              y={def.height - 13}
              textAnchor="middle"
              fill={catToken.blockText}
              fontSize="10.5"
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

      {/* Ports with crisp signal-state distinction */}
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
                ? roleCategory === 'input'
                  ? '#253047'
                  : '#FFFFFF'
                : catToken.blockBorder;

        const portRadius =
          highlight.level === 'snap'
            ? 6.4
            : highlight.level === 'near'
              ? 5.8
              : 5.2;

        const isPortInteractive =
          !readOnly && !isPanOverride && zoomPolicy.allowPortHit;

        return (
          <g
            key={port.id}
            transform={`translate(${port.dx}, ${port.dy})`}
            data-testid={`port-${node.id}-${port.id}`}
            data-port-highlight={highlight.level}
            data-port-interactive={isPortInteractive ? 'true' : 'false'}
            pointerEvents={isPortInteractive ? 'auto' : 'none'}
            className={isPortInteractive ? 'cursor-crosshair' : undefined}
            onPointerDown={
              isPortInteractive
                ? (e) => {
                    e.stopPropagation();
                    onPortPointerDown(e, {
                      nodeId: node.id,
                      portId: port.id,
                      direction: port.direction,
                    });
                  }
                : undefined
            }
          >
            {/* Short pin lead bridging grid intersection to the inset block edge */}
            <line
              x1={0}
              y1={0}
              x2={port.direction === 'in' ? BODY_INSET : -BODY_INSET}
              y2={0}
              stroke={pVal === 1 ? palette.signalHigh : catToken.blockBorder}
              strokeWidth={2.2}
              strokeLinecap="round"
              pointerEvents="none"
            />

            {highlight.level === 'source' && (
              <circle
                r={9}
                fill={palette.portSnapFill}
                stroke={palette.portSnapStroke}
                strokeWidth={1.3}
                opacity={0.85}
                pointerEvents="none"
              />
            )}
            {highlight.level === 'snap' && (
              <circle
                r={10}
                fill={palette.portSnapFill}
                stroke={palette.portSnapStroke}
                strokeWidth={1.5}
                opacity={0.92}
                pointerEvents="none"
              />
            )}
            {highlight.level === 'near' && (
              <circle
                r={8.5}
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
              strokeWidth={highlight.level === 'snap' || pVal === 1 ? 1.9 : 1.7}
              pointerEvents="none"
            />

            {showPortLabels &&
              node.type !== 'INPUT' &&
              node.type !== 'CLOCK' &&
              node.type !== 'OUTPUT' && (
                <text
                  x={port.direction === 'in' ? 11.5 : -11.5}
                  y={3.6}
                  textAnchor={port.direction === 'in' ? 'start' : 'end'}
                  fill={catToken.blockPortLabel}
                  fontSize="9"
                  fontWeight="700"
                  style={{ fontFamily: 'var(--font-mono)' }}
                  pointerEvents="none"
                >
                  {port.label}
                </text>
              )}

            {isPortInteractive && <circle r={portHitRadius} fill="transparent" />}
          </g>
        );
      })}
    </g>
  );
}
