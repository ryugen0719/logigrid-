import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Hand,
  HelpCircle,
  Maximize2,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SquareDashedMousePointer,
  StepForward,
  X,
} from 'lucide-react';
import type {
  CircuitGroup,
  CircuitNode,
  CircuitWire,
  GateType,
  GroupColor,
  PendingConnection,
  PortRef,
  SimulationResult,
  ViewportState,
  WireStyle,
} from '../types/circuit';
import { GATE_DEFINITIONS, getNodeDefinition, GRID_SIZE } from '../utils/gates';
import {
  buildWirePath,
  clampGroupRect,
  clampNodePosition,
  clampViewport,
  evaluateWirePoint,
  getNodesInsideGroup,
  getPortWorldPosition,
  snapValue,
  WORLD_BOUNDS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../utils/circuitOps';
import { CircuitMinimap } from './CircuitMinimap';
import { CircuitNodeView } from './CircuitNodeView';

export type InteractionMode = 'pan' | 'select';

export interface ContextMenuTarget {
  screenX: number;
  screenY: number;
  worldX: number;
  worldY: number;
  type: 'node' | 'wire' | 'group' | 'canvas';
  nodeId?: string;
  wireId?: string;
  groupId?: string;
  isCustomNode?: boolean;
}

const GROUP_COLOR_TOKENS: Record<
  GroupColor,
  { fill: string; headerFill: string; stroke: string; activeStroke: string; text: string }
> = {
  sky: {
    fill: 'rgba(96, 165, 250, 0.04)',
    headerFill: 'rgba(96, 165, 250, 0.10)',
    stroke: 'rgba(96, 165, 250, 0.28)',
    activeStroke: '#60A5FA',
    text: '#BFDBFE',
  },
  emerald: {
    fill: 'rgba(134, 239, 172, 0.035)',
    headerFill: 'rgba(134, 239, 172, 0.09)',
    stroke: 'rgba(134, 239, 172, 0.26)',
    activeStroke: '#86EFAC',
    text: '#BBF7D0',
  },
  amber: {
    fill: 'rgba(245, 158, 11, 0.045)',
    headerFill: 'rgba(245, 158, 11, 0.11)',
    stroke: 'rgba(245, 158, 11, 0.30)',
    activeStroke: '#F59E0B',
    text: '#FDE68A',
  },
  violet: {
    fill: 'rgba(244, 244, 245, 0.035)',
    headerFill: 'rgba(244, 244, 245, 0.08)',
    stroke: 'rgba(244, 244, 245, 0.24)',
    activeStroke: '#D4D4D8',
    text: '#E4E4E7',
  },
};

interface CircuitCanvasProps {
  nodes: CircuitNode[];
  wires: CircuitWire[];
  groups: CircuitGroup[];
  simulation: SimulationResult;
  viewport: ViewportState;
  mode: InteractionMode;
  snapToGrid: boolean;
  animateSignals: boolean;
  showPortLabels: boolean;
  wireStyle: WireStyle;
  showMinimap: boolean;
  clockLevel: 0 | 1;
  clockRunning: boolean;
  clockHz: number;
  selectedNodeIds: Set<string>;
  selectedWireIds: Set<string>;
  selectedGroupId: string | null;
  pendingConnection: PendingConnection | null;
  draggingPaletteGate: GateType | null;
  onViewportChange: (next: ViewportState) => void;
  onModeChange: (mode: InteractionMode) => void;
  onSelectNodes: (nodeIds: Set<string>, wireIds?: Set<string>) => void;
  onSelectGroup: (groupId: string | null) => void;
  onToggleInput: (nodeId: string) => void;
  onToggleClockRunning: () => void;
  onStepClock: () => void;
  onCycleClockHz: () => void;
  onResetSequential: () => void;
  onMoveNodesPreview: (updates: Map<string, { x: number; y: number }>) => void;
  onMoveNodesCommit: (updates: Map<string, { x: number; y: number }>) => void;
  onMoveGroupPreview: (
    groupId: string,
    nextPos: { x: number; y: number },
    nodeUpdates: Map<string, { x: number; y: number }>,
  ) => void;
  onMoveGroupCommit: (
    groupId: string,
    nextPos: { x: number; y: number },
    nodeUpdates: Map<string, { x: number; y: number }>,
  ) => void;
  onResizeGroupPreview: (
    groupId: string,
    nextSize: { width: number; height: number },
  ) => void;
  onResizeGroupCommit: (
    groupId: string,
    nextSize: { width: number; height: number },
  ) => void;
  onPendingConnectionChange: (conn: PendingConnection | null) => void;
  onConnectPorts: (portA: PortRef, portB: PortRef) => void;
  onRewirePorts: (
    replacingWireId: string,
    anchorPort: PortRef,
    newPort: PortRef,
  ) => void;
  onDropGateAt: (type: GateType, worldX: number, worldY: number) => void;
  onOpenContextMenu: (target: ContextMenuTarget) => void;
  onFitView: () => void;
  onDeleteWire: (wireId: string) => void;
  onPeelWire: (wireId: string) => void;
  onCreateStarterAndCircuit: () => void;
  onOpenHelp: () => void;
}

interface ActivePointer {
  x: number;
  y: number;
}

type DragSession =
  | { kind: 'none' }
  | {
      kind: 'pan';
      startScreenX: number;
      startScreenY: number;
      startVpX: number;
      startVpY: number;
      moved: boolean;
    }
  | {
      kind: 'marquee';
      startWorldX: number;
      startWorldY: number;
      curWorldX: number;
      curWorldY: number;
      additive: boolean;
    }
  | {
      kind: 'node';
      anchorNodeId: string;
      startScreenX: number;
      startScreenY: number;
      startWorldX: number;
      startWorldY: number;
      initialPositions: Map<string, { x: number; y: number }>;
      moved: boolean;
      wasAlreadySelected: boolean;
      shiftKey: boolean;
    }
  | {
      kind: 'port';
      sourcePort: PortRef;
      replacingWireId?: string;
      detachedFromPort?: PortRef;
      tappedPort?: PortRef;
      startScreenX: number;
      startScreenY: number;
      curWorldX: number;
      curWorldY: number;
      moved: boolean;
    }
  | {
      kind: 'group-move';
      groupId: string;
      startScreenX: number;
      startScreenY: number;
      startWorldX: number;
      startWorldY: number;
      initialGroupPos: { x: number; y: number };
      initialNodePositions: Map<string, { x: number; y: number }>;
      moved: boolean;
    }
  | {
      kind: 'group-resize';
      groupId: string;
      startScreenX: number;
      startScreenY: number;
      startWorldX: number;
      startWorldY: number;
      initialWidth: number;
      initialHeight: number;
      moved: boolean;
    }
  | {
      kind: 'pinch';
      startDist: number;
      startMidX: number;
      startMidY: number;
      startVp: ViewportState;
    };

export function CircuitCanvas({
  nodes,
  wires,
  groups,
  simulation,
  viewport,
  mode,
  snapToGrid,
  animateSignals,
  showPortLabels,
  wireStyle,
  showMinimap,
  clockLevel,
  clockRunning,
  clockHz,
  selectedNodeIds,
  selectedWireIds,
  selectedGroupId,
  pendingConnection,
  draggingPaletteGate,
  onViewportChange,
  onModeChange,
  onSelectNodes,
  onSelectGroup,
  onToggleInput,
  onToggleClockRunning,
  onStepClock,
  onCycleClockHz,
  onResetSequential,
  onMoveNodesPreview,
  onMoveNodesCommit,
  onMoveGroupPreview,
  onMoveGroupCommit,
  onResizeGroupPreview,
  onResizeGroupCommit,
  onPendingConnectionChange,
  onConnectPorts,
  onRewirePorts,
  onDropGateAt,
  onOpenContextMenu,
  onFitView,
  onDeleteWire,
  onPeelWire,
  onCreateStarterAndCircuit,
  onOpenHelp,
}: CircuitCanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const pointersRef = useRef<Map<number, ActivePointer>>(new Map());
  const dragRef = useRef<DragSession>({ kind: 'none' });
  const longPressTimerRef = useRef<number | null>(null);

  const [canvasSize, setCanvasSize] = useState({ width: 1200, height: 700 });
  const [wirePreviewEnd, setWirePreviewEnd] = useState<{ x: number; y: number } | null>(null);
  const [hoveredPort, setHoveredPort] = useState<PortRef | null>(null);
  const [marqueeRect, setMarqueeRect] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const update = () => {
      const rect = svg.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setCanvasSize({ width: rect.width, height: rect.height });
      }
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const obs = new ResizeObserver(update);
      obs.observe(svg);
      return () => obs.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const clearLongPress = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearLongPress, [clearLongPress]);

  const screenToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0, localX: 0, localY: 0 };
      const localX = clientX - rect.left;
      const localY = clientY - rect.top;
      return {
        x: (localX - viewport.x) / viewport.zoom,
        y: (localY - viewport.y) / viewport.zoom,
        localX,
        localY,
      };
    },
    [viewport],
  );

  const findNearestCompatiblePort = useCallback(
    (worldX: number, worldY: number, source: PortRef): PortRef | null => {
      const defaultHitRadius = Math.max(26, 30 / viewport.zoom);
      let best: PortRef | null = null;
      let bestDist = Infinity;

      for (const node of nodes) {
        if (node.id === source.nodeId) continue;
        const def = getNodeDefinition(node);
        const nodeRadius =
          def.ports.length >= 4
            ? Math.min(18, defaultHitRadius)
            : defaultHitRadius;
        for (const port of def.ports) {
          if (port.direction === source.direction) continue;
          const px = node.x + port.dx;
          const py = node.y + port.dy;
          const dist = Math.hypot(worldX - px, worldY - py);
          if (dist < nodeRadius && dist < bestDist) {
            bestDist = dist;
            best = { nodeId: node.id, portId: port.id, direction: port.direction };
          }
        }
      }
      return best;
    },
    [nodes, viewport.zoom],
  );

  const startLongPressTimer = useCallback(
    (
      clientX: number,
      clientY: number,
      target: Omit<ContextMenuTarget, 'screenX' | 'screenY' | 'worldX' | 'worldY'>,
    ) => {
      clearLongPress();
      const { x: worldX, y: worldY } = screenToWorld(clientX, clientY);
      longPressTimerRef.current = window.setTimeout(() => {
        longPressTimerRef.current = null;
        dragRef.current = { kind: 'none' };
        onOpenContextMenu({
          ...target,
          screenX: clientX,
          screenY: clientY,
          worldX,
          worldY,
        });
      }, 480);
    },
    [clearLongPress, onOpenContextMenu, screenToWorld],
  );

  const handleBackgroundPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button === 2) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);

    // Two-finger pinch/pan gesture
    if (pointersRef.current.size === 2) {
      clearLongPress();
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      dragRef.current = {
        kind: 'pinch',
        startDist: Math.max(dist, 1),
        startMidX: midX,
        startMidY: midY,
        startVp: { ...viewport },
      };
      return;
    }

    if (pointersRef.current.size > 1) return;

    const { x: worldX, y: worldY } = screenToWorld(e.clientX, e.clientY);

    if (mode === 'select' || e.shiftKey) {
      dragRef.current = {
        kind: 'marquee',
        startWorldX: worldX,
        startWorldY: worldY,
        curWorldX: worldX,
        curWorldY: worldY,
        additive: e.shiftKey,
      };
      setMarqueeRect({ x: worldX, y: worldY, width: 0, height: 0 });
    } else {
      dragRef.current = {
        kind: 'pan',
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        startVpX: viewport.x,
        startVpY: viewport.y,
        moved: false,
      };
      startLongPressTimer(e.clientX, e.clientY, { type: 'canvas' });
    }
  };

  const handleNodePointerDown = useCallback(
    (e: React.PointerEvent, node: CircuitNode) => {
      if (e.button === 2) return;
      e.stopPropagation();

      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      svgRef.current?.setPointerCapture?.(e.pointerId);

      if (pointersRef.current.size === 2) {
        clearLongPress();
        const pts = Array.from(pointersRef.current.values());
        dragRef.current = {
          kind: 'pinch',
          startDist: Math.max(Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y), 1),
          startMidX: (pts[0].x + pts[1].x) / 2,
          startMidY: (pts[0].y + pts[1].y) / 2,
          startVp: { ...viewport },
        };
        return;
      }

      const wasAlreadySelected = selectedNodeIds.has(node.id);
      const initialPositions = new Map<string, { x: number; y: number }>();
      const dragTargets = wasAlreadySelected
        ? nodes.filter((n) => selectedNodeIds.has(n.id))
        : [node];

      for (const n of dragTargets) {
        initialPositions.set(n.id, { x: n.x, y: n.y });
      }

      const { x: startWorldX, y: startWorldY } = screenToWorld(e.clientX, e.clientY);

      dragRef.current = {
        kind: 'node',
        anchorNodeId: node.id,
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        startWorldX,
        startWorldY,
        initialPositions,
        moved: false,
        wasAlreadySelected,
        shiftKey: e.shiftKey,
      };

      startLongPressTimer(e.clientX, e.clientY, {
        type: 'node',
        nodeId: node.id,
        isCustomNode: node.type === 'CUSTOM',
      });
    },
    [
      clearLongPress,
      nodes,
      screenToWorld,
      selectedNodeIds,
      startLongPressTimer,
      viewport,
    ],
  );

  const handleGroupHeaderPointerDown = useCallback(
    (e: React.PointerEvent, group: CircuitGroup) => {
      if (e.button === 2) return;
      e.stopPropagation();

      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      svgRef.current?.setPointerCapture?.(e.pointerId);

      const insideNodes = getNodesInsideGroup(group, nodes);
      const initialNodePositions = new Map<string, { x: number; y: number }>();
      for (const n of insideNodes) {
        initialNodePositions.set(n.id, { x: n.x, y: n.y });
      }
      const { x: startWorldX, y: startWorldY } = screenToWorld(e.clientX, e.clientY);

      dragRef.current = {
        kind: 'group-move',
        groupId: group.id,
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        startWorldX,
        startWorldY,
        initialGroupPos: { x: group.x, y: group.y },
        initialNodePositions,
        moved: false,
      };

      startLongPressTimer(e.clientX, e.clientY, {
        type: 'group',
        groupId: group.id,
      });
    },
    [nodes, screenToWorld, startLongPressTimer],
  );

  const handleGroupResizePointerDown = useCallback(
    (e: React.PointerEvent, group: CircuitGroup) => {
      if (e.button === 2) return;
      e.stopPropagation();
      clearLongPress();

      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      svgRef.current?.setPointerCapture?.(e.pointerId);

      const { x: startWorldX, y: startWorldY } = screenToWorld(e.clientX, e.clientY);
      dragRef.current = {
        kind: 'group-resize',
        groupId: group.id,
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        startWorldX,
        startWorldY,
        initialWidth: group.width,
        initialHeight: group.height,
        moved: false,
      };
    },
    [clearLongPress, screenToWorld],
  );

  const handlePortPointerDown = useCallback(
    (e: React.PointerEvent, port: PortRef) => {
      if (e.button === 2) return;
      e.stopPropagation();
      clearLongPress();

      // If already in tap-to-wire / tap-to-rewire mode and user taps a port
      if (pendingConnection) {
        const { anchorPort, replacingWireId } = pendingConnection;
        if (anchorPort.nodeId === port.nodeId && anchorPort.portId === port.portId) {
          onPendingConnectionChange(null);
          return;
        }
        if (replacingWireId) {
          onRewirePorts(replacingWireId, anchorPort, port);
        } else {
          onConnectPorts(anchorPort, port);
        }
        onPendingConnectionChange(null);
        setWirePreviewEnd(null);
        setHoveredPort(null);
        return;
      }

      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      svgRef.current?.setPointerCapture?.(e.pointerId);

      const { x: worldX, y: worldY } = screenToWorld(e.clientX, e.clientY);

      // Direct wire peel/rewire: dragging off an already-connected input port detaches that wire
      if (port.direction === 'in') {
        const existingWire = wires.find(
          (w) => w.toNodeId === port.nodeId && w.toPortId === port.portId,
        );
        if (existingWire) {
          dragRef.current = {
            kind: 'port',
            sourcePort: {
              nodeId: existingWire.fromNodeId,
              portId: existingWire.fromPortId,
              direction: 'out',
            },
            replacingWireId: existingWire.id,
            detachedFromPort: port,
            tappedPort: port,
            startScreenX: e.clientX,
            startScreenY: e.clientY,
            curWorldX: worldX,
            curWorldY: worldY,
            moved: false,
          };
          return;
        }
      }

      dragRef.current = {
        kind: 'port',
        sourcePort: port,
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        curWorldX: worldX,
        curWorldY: worldY,
        moved: false,
      };
    },
    [
      clearLongPress,
      onConnectPorts,
      onPendingConnectionChange,
      onRewirePorts,
      pendingConnection,
      screenToWorld,
      wires,
    ],
  );

  const handleRewireHandlePointerDown = useCallback(
    (
      e: React.PointerEvent,
      wireId: string,
      anchorPort: PortRef,
      detachedFromPort: PortRef,
      handleWorldPos: { x: number; y: number },
    ) => {
      if (e.button === 2) return;
      e.stopPropagation();
      clearLongPress();

      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      svgRef.current?.setPointerCapture?.(e.pointerId);

      dragRef.current = {
        kind: 'port',
        sourcePort: anchorPort,
        replacingWireId: wireId,
        detachedFromPort,
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        curWorldX: handleWorldPos.x,
        curWorldY: handleWorldPos.y,
        moved: false,
      };
      setWirePreviewEnd(handleWorldPos);
    },
    [clearLongPress],
  );

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    const drag = dragRef.current;

    if (drag.kind === 'pinch' && pointersRef.current.size >= 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.max(Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y), 1);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return;

      const scale = dist / drag.startDist;
      const nextZoom = Math.min(2.2, Math.max(0.25, drag.startVp.zoom * scale));
      const worldMidX = (drag.startMidX - rect.left - drag.startVp.x) / drag.startVp.zoom;
      const worldMidY = (drag.startMidY - rect.top - drag.startVp.y) / drag.startVp.zoom;

      onViewportChange(
        clampViewport(
          {
            zoom: nextZoom,
            x: midX - rect.left - worldMidX * nextZoom,
            y: midY - rect.top - worldMidY * nextZoom,
          },
          canvasSize,
        ),
      );
      return;
    }

    if (drag.kind === 'pan') {
      const dx = e.clientX - drag.startScreenX;
      const dy = e.clientY - drag.startScreenY;
      if (!drag.moved && Math.hypot(dx, dy) > 6) {
        drag.moved = true;
        clearLongPress();
      }
      if (drag.moved) {
        onViewportChange(
          clampViewport(
            {
              ...viewport,
              x: drag.startVpX + dx,
              y: drag.startVpY + dy,
            },
            canvasSize,
          ),
        );
      }
      return;
    }

    if (drag.kind === 'marquee') {
      const { x: worldX, y: worldY } = screenToWorld(e.clientX, e.clientY);
      drag.curWorldX = worldX;
      drag.curWorldY = worldY;
      setMarqueeRect({
        x: Math.min(drag.startWorldX, worldX),
        y: Math.min(drag.startWorldY, worldY),
        width: Math.abs(worldX - drag.startWorldX),
        height: Math.abs(worldY - drag.startWorldY),
      });
      return;
    }

    if (drag.kind === 'node') {
      const distScreen = Math.hypot(
        e.clientX - drag.startScreenX,
        e.clientY - drag.startScreenY,
      );
      if (!drag.moved && distScreen > 6) {
        drag.moved = true;
        clearLongPress();
        if (!drag.wasAlreadySelected && !drag.shiftKey) {
          onSelectNodes(new Set([drag.anchorNodeId]));
        }
      }
      if (drag.moved) {
        const { x: curWorldX, y: curWorldY } = screenToWorld(e.clientX, e.clientY);
        const dx = curWorldX - drag.startWorldX;
        const dy = curWorldY - drag.startWorldY;
        const updates = new Map<string, { x: number; y: number }>();
        for (const [id, initPos] of drag.initialPositions.entries()) {
          const targetNode = nodes.find((n) => n.id === id);
          const def = targetNode ? getNodeDefinition(targetNode) : { width: 120, height: 80 };
          updates.set(
            id,
            clampNodePosition(
              snapValue(initPos.x + dx, snapToGrid),
              snapValue(initPos.y + dy, snapToGrid),
              def.width,
              def.height,
            ),
          );
        }
        onMoveNodesPreview(updates);
      }
      return;
    }

    if (drag.kind === 'group-move') {
      const distScreen = Math.hypot(
        e.clientX - drag.startScreenX,
        e.clientY - drag.startScreenY,
      );
      if (!drag.moved && distScreen > 6) {
        drag.moved = true;
        clearLongPress();
        onSelectGroup(drag.groupId);
      }
      if (drag.moved) {
        const { x: curWorldX, y: curWorldY } = screenToWorld(e.clientX, e.clientY);
        const dx = curWorldX - drag.startWorldX;
        const dy = curWorldY - drag.startWorldY;
        const grp = groups.find((g) => g.id === drag.groupId);
        const clampedGroup = clampGroupRect({
          x: snapValue(drag.initialGroupPos.x + dx, snapToGrid),
          y: snapValue(drag.initialGroupPos.y + dy, snapToGrid),
          width: grp?.width ?? 320,
          height: grp?.height ?? 220,
        });
        const nextPos = { x: clampedGroup.x, y: clampedGroup.y };
        const snappedDx = nextPos.x - drag.initialGroupPos.x;
        const snappedDy = nextPos.y - drag.initialGroupPos.y;
        const nodeUpdates = new Map<string, { x: number; y: number }>();
        for (const [id, initPos] of drag.initialNodePositions.entries()) {
          const targetNode = nodes.find((n) => n.id === id);
          const def = targetNode ? getNodeDefinition(targetNode) : { width: 120, height: 80 };
          nodeUpdates.set(
            id,
            clampNodePosition(
              initPos.x + snappedDx,
              initPos.y + snappedDy,
              def.width,
              def.height,
            ),
          );
        }
        onMoveGroupPreview(drag.groupId, nextPos, nodeUpdates);
      }
      return;
    }

    if (drag.kind === 'group-resize') {
      const distScreen = Math.hypot(
        e.clientX - drag.startScreenX,
        e.clientY - drag.startScreenY,
      );
      if (!drag.moved && distScreen > 4) {
        drag.moved = true;
      }
      if (drag.moved) {
        const { x: curWorldX, y: curWorldY } = screenToWorld(e.clientX, e.clientY);
        const dx = curWorldX - drag.startWorldX;
        const dy = curWorldY - drag.startWorldY;
        const grp = groups.find((g) => g.id === drag.groupId);
        const maxW = grp ? WORLD_BOUNDS.maxX - grp.x : WORLD_WIDTH;
        const maxH = grp ? WORLD_BOUNDS.maxY - grp.y : WORLD_HEIGHT;
        const nextSize = {
          width: Math.min(maxW, Math.max(160, snapValue(drag.initialWidth + dx, snapToGrid))),
          height: Math.min(maxH, Math.max(120, snapValue(drag.initialHeight + dy, snapToGrid))),
        };
        onResizeGroupPreview(drag.groupId, nextSize);
      }
      return;
    }

    if (drag.kind === 'port') {
      const distScreen = Math.hypot(
        e.clientX - drag.startScreenX,
        e.clientY - drag.startScreenY,
      );
      if (!drag.moved && distScreen > 8) {
        drag.moved = true;
      }
      if (drag.moved) {
        const { x: worldX, y: worldY } = screenToWorld(e.clientX, e.clientY);
        drag.curWorldX = worldX;
        drag.curWorldY = worldY;
        const candidate = findNearestCompatiblePort(worldX, worldY, drag.sourcePort);
        setHoveredPort(candidate);
        if (candidate) {
          const targetNode = nodes.find((n) => n.id === candidate.nodeId);
          const snappedPos = targetNode
            ? getPortWorldPosition(targetNode, candidate.portId)
            : null;
          setWirePreviewEnd(snappedPos ?? { x: worldX, y: worldY });
        } else {
          setWirePreviewEnd({ x: worldX, y: worldY });
        }
      }
      return;
    }

    // If tap-to-wire / tap-to-rewire is active, update live wire preview on mouse hover
    if (pendingConnection) {
      const { x: worldX, y: worldY } = screenToWorld(e.clientX, e.clientY);
      const candidate = findNearestCompatiblePort(
        worldX,
        worldY,
        pendingConnection.anchorPort,
      );
      setHoveredPort(candidate);
      if (candidate) {
        const targetNode = nodes.find((n) => n.id === candidate.nodeId);
        const snappedPos = targetNode
          ? getPortWorldPosition(targetNode, candidate.portId)
          : null;
        setWirePreviewEnd(snappedPos ?? { x: worldX, y: worldY });
      } else {
        setWirePreviewEnd({ x: worldX, y: worldY });
      }
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<SVGSVGElement>) => {
    pointersRef.current.delete(e.pointerId);
    clearLongPress();

    const drag = dragRef.current;
    dragRef.current = { kind: 'none' };

    if (drag.kind === 'pinch') {
      return;
    }

    if (drag.kind === 'pan') {
      if (!drag.moved) {
        if (pendingConnection) {
          onPendingConnectionChange(null);
          setWirePreviewEnd(null);
          setHoveredPort(null);
        } else {
          onSelectNodes(new Set(), new Set());
        }
      }
      return;
    }

    if (drag.kind === 'marquee') {
      const rx = Math.min(drag.startWorldX, drag.curWorldX);
      const ry = Math.min(drag.startWorldY, drag.curWorldY);
      const rw = Math.abs(drag.curWorldX - drag.startWorldX);
      const rh = Math.abs(drag.curWorldY - drag.startWorldY);
      setMarqueeRect(null);

      if (rw > 6 || rh > 6) {
        const nextSet = drag.additive ? new Set(selectedNodeIds) : new Set<string>();
        for (const n of nodes) {
          const def = getNodeDefinition(n);
          const intersects =
            n.x < rx + rw &&
            n.x + def.width > rx &&
            n.y < ry + rh &&
            n.y + def.height > ry;
          if (intersects) nextSet.add(n.id);
        }
        onSelectNodes(nextSet);
      } else if (!drag.additive) {
        onSelectNodes(new Set(), new Set());
      }
      return;
    }

    if (drag.kind === 'group-move') {
      if (drag.moved) {
        const { x: curWorldX, y: curWorldY } = screenToWorld(e.clientX, e.clientY);
        const dx = curWorldX - drag.startWorldX;
        const dy = curWorldY - drag.startWorldY;
        const grp = groups.find((g) => g.id === drag.groupId);
        const clampedGroup = clampGroupRect({
          x: snapValue(drag.initialGroupPos.x + dx, snapToGrid),
          y: snapValue(drag.initialGroupPos.y + dy, snapToGrid),
          width: grp?.width ?? 320,
          height: grp?.height ?? 220,
        });
        const nextPos = { x: clampedGroup.x, y: clampedGroup.y };
        const snappedDx = nextPos.x - drag.initialGroupPos.x;
        const snappedDy = nextPos.y - drag.initialGroupPos.y;
        const nodeUpdates = new Map<string, { x: number; y: number }>();
        for (const [id, initPos] of drag.initialNodePositions.entries()) {
          const targetNode = nodes.find((n) => n.id === id);
          const def = targetNode ? getNodeDefinition(targetNode) : { width: 120, height: 80 };
          nodeUpdates.set(
            id,
            clampNodePosition(
              initPos.x + snappedDx,
              initPos.y + snappedDy,
              def.width,
              def.height,
            ),
          );
        }
        onMoveGroupCommit(drag.groupId, nextPos, nodeUpdates);
      } else {
        onSelectGroup(drag.groupId);
      }
      return;
    }

    if (drag.kind === 'group-resize') {
      if (drag.moved) {
        const { x: curWorldX, y: curWorldY } = screenToWorld(e.clientX, e.clientY);
        const dx = curWorldX - drag.startWorldX;
        const dy = curWorldY - drag.startWorldY;
        const grp = groups.find((g) => g.id === drag.groupId);
        const maxW = grp ? WORLD_BOUNDS.maxX - grp.x : WORLD_WIDTH;
        const maxH = grp ? WORLD_BOUNDS.maxY - grp.y : WORLD_HEIGHT;
        const nextSize = {
          width: Math.min(maxW, Math.max(160, snapValue(drag.initialWidth + dx, snapToGrid))),
          height: Math.min(maxH, Math.max(120, snapValue(drag.initialHeight + dy, snapToGrid))),
        };
        onResizeGroupCommit(drag.groupId, nextSize);
      } else {
        onSelectGroup(drag.groupId);
      }
      return;
    }

    if (drag.kind === 'node') {
      if (drag.moved) {
        const { x: curWorldX, y: curWorldY } = screenToWorld(e.clientX, e.clientY);
        const dx = curWorldX - drag.startWorldX;
        const dy = curWorldY - drag.startWorldY;
        const updates = new Map<string, { x: number; y: number }>();
        for (const [id, initPos] of drag.initialPositions.entries()) {
          const targetNode = nodes.find((n) => n.id === id);
          const def = targetNode ? getNodeDefinition(targetNode) : { width: 120, height: 80 };
          updates.set(
            id,
            clampNodePosition(
              snapValue(initPos.x + dx, snapToGrid),
              snapValue(initPos.y + dy, snapToGrid),
              def.width,
              def.height,
            ),
          );
        }
        onMoveNodesCommit(updates);
      } else {
        // Tap on node
        const tappedNode = nodes.find((n) => n.id === drag.anchorNodeId);
        if (tappedNode) {
          // Smart tap-to-wire / tap-to-rewire: tapping a compatible gate connects automatically
          if (pendingConnection && pendingConnection.anchorPort.nodeId !== tappedNode.id) {
            const { anchorPort, replacingWireId } = pendingConnection;
            const def = getNodeDefinition(tappedNode);
            const compatiblePorts = def.ports.filter(
              (p) => p.direction !== anchorPort.direction,
            );
            if (compatiblePorts.length > 0) {
              const chosenPort =
                compatiblePorts.find(
                  (p) =>
                    p.direction === 'in' &&
                    !wires.some(
                      (w) =>
                        w.id !== replacingWireId &&
                        w.toNodeId === tappedNode.id &&
                        w.toPortId === p.id,
                    ),
                ) ?? compatiblePorts[0];
              const newTargetPort: PortRef = {
                nodeId: tappedNode.id,
                portId: chosenPort.id,
                direction: chosenPort.direction,
              };
              if (replacingWireId) {
                onRewirePorts(replacingWireId, anchorPort, newTargetPort);
              } else {
                onConnectPorts(anchorPort, newTargetPort);
              }
              onPendingConnectionChange(null);
              setWirePreviewEnd(null);
              setHoveredPort(null);
              return;
            }
          }

          if (mode === 'select' || drag.shiftKey) {
            const next = new Set(selectedNodeIds);
            if (next.has(tappedNode.id)) next.delete(tappedNode.id);
            else next.add(tappedNode.id);
            onSelectNodes(next);
          } else if (tappedNode.type === 'INPUT') {
            onToggleInput(tappedNode.id);
            onSelectNodes(new Set([tappedNode.id]));
          } else if (tappedNode.type === 'CLOCK') {
            onStepClock();
            onSelectNodes(new Set([tappedNode.id]));
          } else {
            onSelectNodes(new Set([tappedNode.id]));
          }
        }
      }
      return;
    }

    if (drag.kind === 'port') {
      if (drag.moved) {
        const { x: worldX, y: worldY } = screenToWorld(e.clientX, e.clientY);
        const target = findNearestCompatiblePort(worldX, worldY, drag.sourcePort);
        if (drag.replacingWireId) {
          const isDroppedBackOnOrigin =
            target !== null &&
            drag.detachedFromPort !== undefined &&
            target.nodeId === drag.detachedFromPort.nodeId &&
            target.portId === drag.detachedFromPort.portId;
          if (target && !isDroppedBackOnOrigin) {
            onRewirePorts(drag.replacingWireId, drag.sourcePort, target);
          } else if (!target) {
            // Peeled off into empty space -> detach and remove the wire
            onPeelWire(drag.replacingWireId);
          }
        } else if (target) {
          onConnectPorts(drag.sourcePort, target);
        }
        setWirePreviewEnd(null);
        setHoveredPort(null);
      } else {
        // Short tap on port or reconnect handle -> enter tap-to-wire / tap-to-rewire mode
        const anchorPort = drag.tappedPort ?? drag.sourcePort;
        const replacingWireId = drag.tappedPort ? undefined : drag.replacingWireId;
        onPendingConnectionChange({
          anchorPort,
          replacingWireId,
        });
        const srcNode = nodes.find((n) => n.id === anchorPort.nodeId);
        const srcPos = srcNode
          ? getPortWorldPosition(srcNode, anchorPort.portId)
          : null;
        if (srcPos) setWirePreviewEnd(srcPos);
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const factor = e.deltaY < 0 ? 1.09 : 0.92;
    const nextZoom = Math.min(2.2, Math.max(0.25, viewport.zoom * factor));
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;
    const worldX = (localX - viewport.x) / viewport.zoom;
    const worldY = (localY - viewport.y) / viewport.zoom;

    onViewportChange(
      clampViewport(
        {
          zoom: nextZoom,
          x: localX - worldX * nextZoom,
          y: localY - worldY * nextZoom,
        },
        canvasSize,
      ),
    );
  };

  const handleDragOver = (e: React.DragEvent<SVGSVGElement>) => {
    if (draggingPaletteGate || e.dataTransfer.types.includes('application/logigrid-gate')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    }
  };

  const handleDrop = (e: React.DragEvent<SVGSVGElement>) => {
    e.preventDefault();
    const rawType =
      (e.dataTransfer.getData('application/logigrid-gate') as GateType) ||
      draggingPaletteGate;
    if (!rawType || !GATE_DEFINITIONS[rawType]) return;
    const { x: worldX, y: worldY } = screenToWorld(e.clientX, e.clientY);
    onDropGateAt(rawType, worldX, worldY);
  };

  // Compute pending port origin coordinates
  const activePreviewConnection: PendingConnection | null =
    dragRef.current.kind === 'port' && dragRef.current.moved
      ? {
          anchorPort: dragRef.current.sourcePort,
          replacingWireId: dragRef.current.replacingWireId,
        }
      : pendingConnection;

  const activePreviewSource = activePreviewConnection?.anchorPort ?? null;
  const activeReplacingWireId = activePreviewConnection?.replacingWireId ?? null;

  let pendingStartPos: { x: number; y: number } | null = null;
  if (activePreviewSource) {
    const n = nodes.find((node) => node.id === activePreviewSource.nodeId);
    if (n) pendingStartPos = getPortWorldPosition(n, activePreviewSource.portId);
  }

  const oscillatingSet = new Set(simulation.cycleNodeIds);

  const zoomStep = (multiplier: number) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const worldX = (cx - viewport.x) / viewport.zoom;
    const worldY = (cy - viewport.y) / viewport.zoom;
    const nextZoom = Math.min(2.2, Math.max(0.25, viewport.zoom * multiplier));
    onViewportChange(
      clampViewport(
        {
          zoom: nextZoom,
          x: cx - worldX * nextZoom,
          y: cy - worldY * nextZoom,
        },
        canvasSize,
      ),
    );
  };

  const hasSequentialNodes = nodes.some(
    (n) =>
      n.type === 'CLOCK' ||
      n.type === 'DFF' ||
      (n.type === 'CUSTOM' &&
        n.custom?.nodes.some((inner) => inner.type === 'CLOCK' || inner.type === 'DFF')),
  );

  const isPeelingToDelete =
    activeReplacingWireId !== null &&
    dragRef.current.kind === 'port' &&
    dragRef.current.moved &&
    hoveredPort === null;

  return (
    <div className="relative flex-1 w-full h-full overflow-hidden bg-[#0B0B0D]">
      <svg
        ref={svgRef}
        data-testid="circuit-canvas"
        className="w-full h-full block touch-none"
        onPointerDown={handleBackgroundPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUpOrCancel}
        onPointerCancel={handlePointerUpOrCancel}
        onWheel={handleWheel}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onContextMenu={(e) => {
          e.preventDefault();
          const { x: worldX, y: worldY } = screenToWorld(e.clientX, e.clientY);
          onOpenContextMenu({
            type: 'canvas',
            screenX: e.clientX,
            screenY: e.clientY,
            worldX,
            worldY,
          });
        }}
      >
        <defs>
          <pattern
            id="logigrid-dots"
            width={GRID_SIZE}
            height={GRID_SIZE}
            patternUnits="userSpaceOnUse"
          >
            <circle cx={0.75} cy={0.75} r={0.95} fill="rgba(255, 255, 255, 0.13)" />
          </pattern>
          <pattern
            id="logigrid-major"
            width={GRID_SIZE * 5}
            height={GRID_SIZE * 5}
            patternUnits="userSpaceOnUse"
          >
            <path
              d={`M ${GRID_SIZE * 5} 0 L 0 0 0 ${GRID_SIZE * 5}`}
              fill="none"
              stroke="rgba(255, 255, 255, 0.032)"
              strokeWidth={1}
            />
          </pattern>
        </defs>

        {/* World Space Transform */}
        <g transform={`translate(${viewport.x}, ${viewport.y}) scale(${viewport.zoom})`}>
          {/* Finite bounded workspace grid */}
          <g pointerEvents="none" data-testid="workspace-grid-bounds">
            <rect
              x={WORLD_BOUNDS.minX}
              y={WORLD_BOUNDS.minY}
              width={WORLD_WIDTH}
              height={WORLD_HEIGHT}
              rx={12}
              fill="#111113"
            />
            <rect
              x={WORLD_BOUNDS.minX}
              y={WORLD_BOUNDS.minY}
              width={WORLD_WIDTH}
              height={WORLD_HEIGHT}
              rx={12}
              fill="url(#logigrid-major)"
            />
            <rect
              x={WORLD_BOUNDS.minX}
              y={WORLD_BOUNDS.minY}
              width={WORLD_WIDTH}
              height={WORLD_HEIGHT}
              rx={12}
              fill="url(#logigrid-dots)"
              stroke="#27272A"
              strokeWidth={1.5}
            />
          </g>
          {/* Group Memo Frames layer (behind wires and nodes) */}
          {groups.map((group) => {
            const tokens = GROUP_COLOR_TOKENS[group.color] ?? GROUP_COLOR_TOKENS.sky;
            const isSelected = selectedGroupId === group.id;
            const strokeColor = isSelected ? tokens.activeStroke : tokens.stroke;
            const memoPreview = group.memo.trim()
              ? group.memo.trim().replace(/\s+/g, ' ')
              : '';

            return (
              <g
                key={group.id}
                transform={`translate(${group.x}, ${group.y})`}
                data-testid={`group-${group.id}`}
              >
                {/* Frame backdrop (pointer-events none so inner canvas panning/marquee stays unobstructed) */}
                <rect
                  x={0}
                  y={0}
                  width={group.width}
                  height={group.height}
                  rx={16}
                  fill={tokens.fill}
                  stroke={strokeColor}
                  strokeWidth={isSelected ? 2 : 1.5}
                  strokeDasharray={isSelected ? undefined : '7 5'}
                  pointerEvents="none"
                />

                {/* Interactive header strip (tap to edit memo, drag to move frame + enclosed blocks) */}
                <g
                  className="cursor-grab active:cursor-grabbing"
                  data-testid={`group-header-${group.id}`}
                  onPointerDown={(e) => handleGroupHeaderPointerDown(e, group)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const { x: worldX, y: worldY } = screenToWorld(e.clientX, e.clientY);
                    onOpenContextMenu({
                      type: 'group',
                      groupId: group.id,
                      screenX: e.clientX,
                      screenY: e.clientY,
                      worldX,
                      worldY,
                    });
                  }}
                >
                  <path
                    d={`M 0 16 Q 0 0 16 0 H ${group.width - 16} Q ${group.width} 0 ${group.width} 16 V 32 H 0 Z`}
                    fill={tokens.headerFill}
                  />
                  <line
                    x1={0}
                    y1={32}
                    x2={group.width}
                    y2={32}
                    stroke={strokeColor}
                    strokeWidth={1}
                    opacity={0.7}
                  />
                  <text
                    x={12}
                    y={20}
                    fill={tokens.text}
                    fontSize="12"
                    fontWeight="700"
                    pointerEvents="none"
                  >
                    {group.title || '機能エリア'}
                  </text>
                </g>

                {/* Functional memo text under header (native SVG for fast compositing) */}
                {memoPreview && (
                  <text
                    x={12}
                    y={49}
                    fill="rgba(212, 212, 216, 0.78)"
                    fontSize="11"
                    pointerEvents="none"
                  >
                    {memoPreview.length > Math.floor((group.width - 24) / 11)
                      ? `${memoPreview.slice(0, Math.max(8, Math.floor((group.width - 24) / 11) - 1))}…`
                      : memoPreview}
                  </text>
                )}

                {/* Bottom-right resize handle */}
                <g
                  transform={`translate(${group.width}, ${group.height})`}
                  className="cursor-nwse-resize"
                  onPointerDown={(e) => handleGroupResizePointerDown(e, group)}
                >
                  <circle cx={-6} cy={-6} r={14} fill="transparent" />
                  <path
                    d="M -11 -4 L -4 -11 M -7 -3 L -3 -7"
                    stroke={strokeColor}
                    strokeWidth={1.75}
                    strokeLinecap="round"
                  />
                </g>
              </g>
            );
          })}

          {/* Wires layer */}
          {wires.map((wire) => {
            const fromNode = nodes.find((n) => n.id === wire.fromNodeId);
            const toNode = nodes.find((n) => n.id === wire.toNodeId);
            if (!fromNode || !toNode) return null;
            const p1 = getPortWorldPosition(fromNode, wire.fromPortId);
            const p2 = getPortWorldPosition(toNode, wire.toPortId);
            if (!p1 || !p2) return null;

            const path = buildWirePath(p1.x, p1.y, p2.x, p2.y, wireStyle);
            const val = simulation.wireValues[wire.id] ?? 0;
            const isSelected = selectedWireIds.has(wire.id);
            const isBeingRewired = activeReplacingWireId === wire.id;

            const startHandlePos = evaluateWirePoint(p1.x, p1.y, p2.x, p2.y, 0.16, wireStyle);
            const midHandlePos = evaluateWirePoint(p1.x, p1.y, p2.x, p2.y, 0.5, wireStyle);
            const endHandlePos = evaluateWirePoint(p1.x, p1.y, p2.x, p2.y, 0.84, wireStyle);

            return (
              <g
                key={wire.id}
                data-testid={`wire-${wire.id}`}
                data-wire-value={val}
                opacity={isBeingRewired ? 0.25 : 1}
                className="cursor-pointer"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  clearLongPress();
                  if (e.button === 2) return;
                  startLongPressTimer(e.clientX, e.clientY, {
                    type: 'wire',
                    wireId: wire.id,
                  });
                }}
                onPointerUp={(e) => {
                  if (dragRef.current.kind === 'port') return;
                  e.stopPropagation();
                  clearLongPress();
                  if (e.button === 2) return;
                  const nextWires = new Set(selectedWireIds);
                  if (e.shiftKey) {
                    if (nextWires.has(wire.id)) nextWires.delete(wire.id);
                    else nextWires.add(wire.id);
                    onSelectNodes(selectedNodeIds, nextWires);
                  } else {
                    onSelectNodes(new Set(), new Set([wire.id]));
                  }
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const { x: worldX, y: worldY } = screenToWorld(e.clientX, e.clientY);
                  onOpenContextMenu({
                    type: 'wire',
                    wireId: wire.id,
                    screenX: e.clientX,
                    screenY: e.clientY,
                    worldX,
                    worldY,
                  });
                }}
              >
                {/* Selection underlay */}
                {isSelected && !isBeingRewired && (
                  <path
                    d={path}
                    fill="none"
                    stroke="#60A5FA"
                    strokeWidth={7}
                    strokeLinecap="round"
                    opacity={0.35}
                    pointerEvents="none"
                  />
                )}

                {/* Base wire line */}
                <path
                  d={path}
                  fill="none"
                  stroke={isSelected ? '#60A5FA' : val === 1 ? '#F59E0B' : '#52525B'}
                  strokeWidth={val === 1 ? 3 : 2.25}
                  strokeLinecap="round"
                  pointerEvents="none"
                />

                {/* Signal pulse flow overlay when value is 1 */}
                {val === 1 && animateSignals && !isBeingRewired && (
                  <path
                    d={path}
                    fill="none"
                    stroke="#FDE68A"
                    strokeWidth={2.1}
                    strokeDasharray="6 18"
                    strokeLinecap="round"
                    className="animate-wire-flow"
                    pointerEvents="none"
                  />
                )}

                {/* Generous touch hit target for tapping/long-pressing wire */}
                <path
                  d={path}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={26}
                  strokeLinecap="round"
                />

                {/* Rewire & Delete handles when this single wire is selected */}
                {isSelected && selectedWireIds.size === 1 && !isBeingRewired && (
                  <g>
                    {/* Start-end reconnect handle */}
                    <g
                      transform={`translate(${startHandlePos.x}, ${startHandlePos.y})`}
                      role="button"
                      data-testid="wire-rewire-start"
                      aria-label="始点をつなぎかえ"
                      className="cursor-grab active:cursor-grabbing"
                      onPointerDown={(e) =>
                        handleRewireHandlePointerDown(
                          e,
                          wire.id,
                          {
                            nodeId: wire.toNodeId,
                            portId: wire.toPortId,
                            direction: 'in',
                          },
                          {
                            nodeId: wire.fromNodeId,
                            portId: wire.fromPortId,
                            direction: 'out',
                          },
                          startHandlePos,
                        )
                      }
                    >
                      <circle r={18} fill="transparent" />
                      <circle
                        r={9.5}
                        fill="#18181B"
                        stroke="#60A5FA"
                        strokeWidth={2}
                      />
                      <circle r={3.5} fill="#60A5FA" />
                    </g>

                    {/* Midpoint delete handle */}
                    <g
                      transform={`translate(${midHandlePos.x}, ${midHandlePos.y})`}
                      role="button"
                      aria-label="この配線を削除"
                      className="cursor-pointer"
                      onPointerDown={(e) => e.stopPropagation()}
                      onPointerUp={(e) => {
                        e.stopPropagation();
                        onDeleteWire(wire.id);
                      }}
                    >
                      <circle r={18} fill="transparent" />
                      <circle
                        r={12}
                        fill="#18181B"
                        stroke="#EF4444"
                        strokeWidth={1.75}
                      />
                      <path
                        d="M -4 -4 L 4 4 M 4 -4 L -4 4"
                        stroke="#FCA5A5"
                        strokeWidth={2}
                        strokeLinecap="round"
                      />
                    </g>

                    {/* End-point reconnect handle */}
                    <g
                      transform={`translate(${endHandlePos.x}, ${endHandlePos.y})`}
                      role="button"
                      data-testid="wire-rewire-end"
                      aria-label="終点をつなぎかえ"
                      className="cursor-grab active:cursor-grabbing"
                      onPointerDown={(e) =>
                        handleRewireHandlePointerDown(
                          e,
                          wire.id,
                          {
                            nodeId: wire.fromNodeId,
                            portId: wire.fromPortId,
                            direction: 'out',
                          },
                          {
                            nodeId: wire.toNodeId,
                            portId: wire.toPortId,
                            direction: 'in',
                          },
                          endHandlePos,
                        )
                      }
                    >
                      <circle r={18} fill="transparent" />
                      <circle
                        r={9.5}
                        fill="#18181B"
                        stroke="#60A5FA"
                        strokeWidth={2}
                      />
                      <circle r={3.5} fill="#60A5FA" />
                    </g>
                  </g>
                )}
              </g>
            );
          })}

          {/* Live wire preview during drag, peel-off, or tap-to-wire */}
          {pendingStartPos && wirePreviewEnd && (
            <g pointerEvents="none">
              <path
                d={
                  activePreviewSource?.direction === 'out'
                    ? buildWirePath(
                        pendingStartPos.x,
                        pendingStartPos.y,
                        wirePreviewEnd.x,
                        wirePreviewEnd.y,
                        wireStyle,
                      )
                    : buildWirePath(
                        wirePreviewEnd.x,
                        wirePreviewEnd.y,
                        pendingStartPos.x,
                        pendingStartPos.y,
                        wireStyle,
                      )
                }
                fill="none"
                stroke={isPeelingToDelete ? '#EF4444' : '#60A5FA'}
                strokeWidth={2.5}
                strokeDasharray="6 5"
                strokeLinecap="round"
              />
              {isPeelingToDelete && (
                <g transform={`translate(${wirePreviewEnd.x}, ${wirePreviewEnd.y})`}>
                  <circle
                    r={9}
                    fill="#18181B"
                    stroke="#EF4444"
                    strokeWidth={1.75}
                  />
                  <path
                    d="M -3.5 -3.5 L 3.5 3.5 M 3.5 -3.5 L -3.5 3.5"
                    stroke="#FCA5A5"
                    strokeWidth={1.8}
                    strokeLinecap="round"
                  />
                </g>
              )}
            </g>
          )}

          {/* Nodes layer */}
          {nodes.map((node) => (
            <CircuitNodeView
              key={node.id}
              node={node}
              value={simulation.nodeValues[node.id] ?? 0}
              portValues={simulation.portValues[node.id] ?? {}}
              isSelected={selectedNodeIds.has(node.id)}
              isOscillating={oscillatingSet.has(node.id)}
              zoom={viewport.zoom}
              pendingPort={activePreviewSource}
              hoveredPort={hoveredPort}
              showPortLabels={showPortLabels}
              onNodePointerDown={handleNodePointerDown}
              onNodeContextMenu={(e, targetNode) => {
                e.preventDefault();
                e.stopPropagation();
                const { x: worldX, y: worldY } = screenToWorld(e.clientX, e.clientY);
                onOpenContextMenu({
                  type: 'node',
                  nodeId: targetNode.id,
                  isCustomNode: targetNode.type === 'CUSTOM',
                  screenX: e.clientX,
                  screenY: e.clientY,
                  worldX,
                  worldY,
                });
              }}
              onPortPointerDown={handlePortPointerDown}
            />
          ))}

          {/* Marquee selection rectangle */}
          {marqueeRect && (
            <rect
              x={marqueeRect.x}
              y={marqueeRect.y}
              width={marqueeRect.width}
              height={marqueeRect.height}
              fill="rgba(59, 130, 246, 0.10)"
              stroke="#60A5FA"
              strokeWidth={1.5 / viewport.zoom}
              strokeDasharray="4 3"
              pointerEvents="none"
            />
          )}
        </g>
      </svg>

      {/* Empty Canvas Beginner Guide */}
      {nodes.length === 0 && groups.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6 z-10">
          <div className="pointer-events-auto max-w-sm w-full surface-floating border border-[#27272A] rounded-xl p-5 text-center space-y-4">
            <div className="space-y-1.5">
              <h2 className="text-sm font-semibold text-zinc-100">
                回路を組み立ててみましょう
              </h2>
              <p className="text-xs text-zinc-400 leading-relaxed">
                下のパレットから部品をタップして配置し、端子（○）同士をつなぐとすぐに計算が始まります。
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 justify-center">
              <button
                type="button"
                onClick={onCreateStarterAndCircuit}
                className="h-9 px-4 rounded-md bg-[#F4F4F5] hover:bg-white text-xs font-semibold text-zinc-950 flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>基本のAND回路を置く</span>
              </button>
              <button
                type="button"
                onClick={onOpenHelp}
                className="h-9 px-4 rounded-md bg-[#232327] hover:bg-[#2C2C32] border border-[#323238] text-xs font-medium text-zinc-200 flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5 text-zinc-400" />
                <span>使い方を見る</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tap-to-Wire / Tap-to-Rewire Guidance */}
      {pendingConnection && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 surface-floating border border-[#3B82F6]/50 rounded-lg px-3.5 py-2 max-w-[calc(100vw-24px)]">
          <span className="text-xs font-medium text-zinc-100 truncate">
            {pendingConnection.replacingWireId
              ? 'つなぎ変え先の部品または端子（○）をタップ'
              : 'つなぎたい部品または端子（○）をタップ'}
          </span>
          <button
            type="button"
            onClick={() => {
              onPendingConnectionChange(null);
              setWirePreviewEnd(null);
              setHoveredPort(null);
            }}
            aria-label="配線をキャンセル"
            className="h-7 px-2 rounded-md text-xs font-medium text-zinc-300 hover:text-white hover:bg-[#27272A] flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            やめる
          </button>
        </div>
      )}

      {/* Cycle / Oscillation subtle notice */}
      {simulation.hasCycle && !pendingConnection && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 surface-floating border border-amber-500/40 rounded-lg px-3.5 py-2 text-xs text-amber-300 whitespace-nowrap">
          <span>循環・発振回路を検出（安定上限で停止中）</span>
        </div>
      )}

      {/* Sequential Clock Controller (shown when CLOCK or DFF is present) */}
      {hasSequentialNodes && (
        <div
          data-testid="clock-controller"
          className="absolute top-3 left-3 z-20 flex items-center gap-1 surface-floating border border-[#27272A] rounded-lg px-1.5 py-1"
        >
          <button
            type="button"
            data-testid="clock-play-toggle"
            onClick={onToggleClockRunning}
            aria-label={clockRunning ? 'クロック一時停止' : 'クロック再生'}
            title={clockRunning ? 'クロック一時停止' : 'クロック自動再生'}
            className={`h-8 px-2.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              clockRunning
                ? 'bg-amber-500/18 text-amber-300 border border-amber-500/35'
                : 'bg-[#232327] text-zinc-200 hover:bg-[#2C2C32] border border-[#323238]'
            }`}
          >
            {clockRunning ? (
              <Pause className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Play className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{clockRunning ? '稼働中' : '再生'}</span>
          </button>

          <button
            type="button"
            data-testid="clock-step-button"
            onClick={onStepClock}
            aria-label="クロックを1パルス進める"
            title="クロックを1パルス進める (CLK↑)"
            className="h-8 px-2.5 rounded-md bg-[#232327] hover:bg-[#2C2C32] border border-[#323238] text-xs font-medium text-zinc-200 flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
          >
            <StepForward className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
            <span>1ステップ</span>
          </button>

          <button
            type="button"
            data-testid="clock-hz-button"
            onClick={onCycleClockHz}
            title="クロック周波数を切替"
            className="h-8 px-2 rounded-md text-xs font-mono-tabular text-zinc-300 hover:text-white hover:bg-[#232327] transition-colors whitespace-nowrap cursor-pointer"
          >
            {clockHz}Hz
          </button>

          <span
            className={`px-1.5 text-[11px] font-mono-tabular font-semibold ${
              clockLevel === 1 ? 'text-amber-400' : 'text-zinc-500'
            }`}
          >
            CLK:{clockLevel}
          </span>

          <button
            type="button"
            data-testid="clock-reset-button"
            onClick={onResetSequential}
            aria-label="順序回路をリセット"
            title="全D-FFを0にリセット"
            className="h-8 w-8 rounded-md flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-[#232327] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Corner Minimap for large circuits */}
      {showMinimap && (nodes.length > 0 || groups.length > 0) && (
        <CircuitMinimap
          nodes={nodes}
          groups={groups}
          nodeValues={simulation.nodeValues}
          selectedNodeIds={selectedNodeIds}
          viewport={viewport}
          canvasSize={canvasSize}
          onPanToWorld={(wx, wy) => {
            onViewportChange(
              clampViewport(
                {
                  ...viewport,
                  x: canvasSize.width / 2 - wx * viewport.zoom,
                  y: canvasSize.height / 2 - wy * viewport.zoom,
                },
                canvasSize,
              ),
            );
          }}
        />
      )}

      {/* Floating Canvas Controls (Mode + Zoom + Help) */}
      <div className="absolute right-3 bottom-3 z-20 flex items-center gap-0.5 surface-floating border border-[#27272A] rounded-lg p-1">
        <button
          type="button"
          onClick={() => onModeChange('pan')}
          aria-label="移動モード"
          aria-pressed={mode === 'pan'}
          title="キャンバス移動 / 単一操作"
          className={`h-8 px-2.5 rounded-md flex items-center justify-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
            mode === 'pan'
              ? 'bg-[#2B2B30] text-zinc-100'
              : 'text-zinc-400 hover:text-zinc-200 hover:bg-[#232327]'
          }`}
        >
          <Hand className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">操作</span>
        </button>
        <button
          type="button"
          onClick={() => onModeChange('select')}
          aria-label="範囲選択モード"
          aria-pressed={mode === 'select'}
          title="複数選択 (囲み選択 / タップ追加)"
          className={`h-8 px-2.5 rounded-md flex items-center justify-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
            mode === 'select'
              ? 'bg-[#2B2B30] text-zinc-100'
              : 'text-zinc-400 hover:text-zinc-200 hover:bg-[#232327]'
          }`}
        >
          <SquareDashedMousePointer className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">複数選択</span>
        </button>

        <div className="w-px h-4 bg-[#27272A] mx-1" aria-hidden="true" />

        <button
          type="button"
          onClick={() => zoomStep(0.85)}
          aria-label="縮小"
          className="h-8 w-8 rounded-md flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-[#232327] transition-colors cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onFitView}
          aria-label="全体を表示"
          title="全体表示にリセット"
          className="h-8 px-2 rounded-md flex items-center justify-center gap-1 text-xs font-mono-tabular text-zinc-300 hover:text-zinc-100 hover:bg-[#232327] transition-colors whitespace-nowrap cursor-pointer"
        >
          <span>{Math.round(viewport.zoom * 100)}%</span>
          <Maximize2 className="w-3 h-3 text-zinc-500 hidden sm:inline" />
        </button>
        <button
          type="button"
          onClick={() => zoomStep(1.18)}
          aria-label="拡大"
          className="h-8 w-8 rounded-md flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-[#232327] transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-[#27272A] mx-1" aria-hidden="true" />

        <button
          type="button"
          onClick={onOpenHelp}
          aria-label="使い方ガイド"
          title="はじめての使い方ガイド"
          className="h-8 w-8 rounded-md flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-[#232327] transition-colors cursor-pointer"
        >
          <HelpCircle className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
