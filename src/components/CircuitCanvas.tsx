import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronUp,
  Hand,
  HelpCircle,
  Maximize2,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ScanSearch,
  SquareDashedMousePointer,
  StepForward,
  X,
} from 'lucide-react';
import type {
  CircuitGroup,
  CircuitNode,
  CircuitWire,
  GateType,
  PendingConnection,
  PortRef,
  SimulationResult,
  ThemeMode,
  ViewportState,
  WireStyle,
} from '../types/circuit';
import WarmTooltip, { WarmTooltipGroup } from '@/components/WarmTooltip';
import { GATE_DEFINITIONS, getNodeDefinition, GRID_SIZE } from '../utils/gates';
import {
  buildWirePath,
  evaluateWirePoint,
  getNodesInsideGroup,
  getPortWorldPosition,
  snapValue,
} from '../utils/circuitOps';
import {
  clampZoom,
  computeWheelViewportUpdate,
  getZoomInteractionPolicy,
} from '../utils/canvasInteraction';
import { CANVAS_THEMES } from '../utils/theme';
import { CircuitMinimap } from './CircuitMinimap';
import { CircuitNodeView } from './CircuitNodeView';
import { InfiniteGridCanvas } from './InfiniteGridCanvas';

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
  theme: ThemeMode;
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
  onDropCustomBlockAt?: (libraryId: string, worldX: number, worldY: number) => void;
  onOpenCustomNode?: (nodeId: string) => void;
  onOpenContextMenu: (target: ContextMenuTarget) => void;
  onFitView: () => void;
  onFocusSelection?: () => void;
  onFocusNode?: (nodeId: string) => void;
  onFocusGroup?: (groupId: string) => void;
  onSetZoom?: (targetZoom: number) => void;
  onDeleteWire: (wireId: string) => void;
  onPeelWire: (wireId: string) => void;
  onInsertRerouteOnWire?: (wireId: string, worldX: number, worldY: number) => void;
  readOnly?: boolean;
  onForkTemplate?: () => void;
  onResetTemplateRuntime?: () => void;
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
      preserveSelectionOnTap?: boolean;
    }
  | {
      kind: 'wire-or-pan';
      wireId: string;
      shiftKey: boolean;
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
  theme,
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
  onDropCustomBlockAt,
  onOpenCustomNode,
  onOpenContextMenu,
  onFitView,
  onFocusSelection,
  onFocusNode,
  onFocusGroup,
  onSetZoom,
  onDeleteWire,
  onPeelWire,
  onInsertRerouteOnWire,
  readOnly = false,
  onForkTemplate,
  onResetTemplateRuntime,
  onCreateStarterAndCircuit,
  onOpenHelp,
}: CircuitCanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const pointersRef = useRef<Map<number, ActivePointer>>(new Map());
  const dragRef = useRef<DragSession>({ kind: 'none' });
  const longPressTimerRef = useRef<number | null>(null);
  const viewportRef = useRef<ViewportState>(viewport);
  viewportRef.current = viewport;
  const onViewportChangeRef = useRef(onViewportChange);
  onViewportChangeRef.current = onViewportChange;
  const zoomMenuRef = useRef<HTMLDivElement | null>(null);

  const [canvasSize, setCanvasSize] = useState({ width: 1200, height: 700 });
  const [wirePreviewEnd, setWirePreviewEnd] = useState<{ x: number; y: number } | null>(null);
  const [hoveredPort, setHoveredPort] = useState<PortRef | null>(null);
  const [isSpacePanning, setIsSpacePanning] = useState(false);
  const [isZoomMenuOpen, setIsZoomMenuOpen] = useState(false);
  const [marqueeRect, setMarqueeRect] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);

  const zoomPolicy = useMemo(
    () =>
      getZoomInteractionPolicy(viewport.zoom, {
        readOnly,
        hasPendingConnection: pendingConnection !== null,
      }),
    [viewport.zoom, readOnly, pendingConnection],
  );

  // Spacebar temporary hand/pan mode across desktop environments + Escape mid-drag cancel
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      if (!el) return false;
      const tag = el.tagName;
      return (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        el.isContentEditable
      );
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if (isTypingTarget(e.target)) return;
        e.preventDefault();
        setIsSpacePanning(true);
        return;
      }

      if (e.key === 'Escape') {
        setIsZoomMenuOpen(false);
        const activeDrag = dragRef.current;
        if (activeDrag.kind === 'node' && activeDrag.moved) {
          onMoveNodesPreview(activeDrag.initialPositions);
          dragRef.current = { kind: 'none' };
          e.preventDefault();
          e.stopPropagation();
        } else if (activeDrag.kind === 'group-move' && activeDrag.moved) {
          onMoveGroupPreview(
            activeDrag.groupId,
            activeDrag.initialGroupPos,
            activeDrag.initialNodePositions,
          );
          dragRef.current = { kind: 'none' };
          e.preventDefault();
          e.stopPropagation();
        } else if (activeDrag.kind === 'group-resize' && activeDrag.moved) {
          onResizeGroupPreview(activeDrag.groupId, {
            width: activeDrag.initialWidth,
            height: activeDrag.initialHeight,
          });
          dragRef.current = { kind: 'none' };
          e.preventDefault();
          e.stopPropagation();
        } else if (activeDrag.kind === 'marquee') {
          setMarqueeRect(null);
          dragRef.current = { kind: 'none' };
          e.preventDefault();
          e.stopPropagation();
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setIsSpacePanning(false);
      }
    };

    const handleBlur = () => {
      setIsSpacePanning(false);
    };

    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [onMoveGroupPreview, onMoveNodesPreview, onResizeGroupPreview]);

  // Close zoom presets popover when clicking outside
  useEffect(() => {
    if (!isZoomMenuOpen) return;
    const handleOutside = (e: PointerEvent) => {
      if (zoomMenuRef.current && !zoomMenuRef.current.contains(e.target as Node)) {
        setIsZoomMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleOutside);
    return () => window.removeEventListener('pointerdown', handleOutside);
  }, [isZoomMenuOpen]);

  // Non-passive wheel listener so trackpad pinch (ctrlKey) & 2D scroll work cleanly without browser page zoom
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = svg.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nextVp = computeWheelViewportUpdate(
        viewportRef.current,
        {
          deltaX: e.deltaX,
          deltaY: e.deltaY,
          deltaMode: e.deltaMode,
          ctrlKey: e.ctrlKey,
          metaKey: e.metaKey,
        },
        {
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
        },
      );
      onViewportChangeRef.current(nextVp);
    };
    svg.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onNativeWheel);
  }, []);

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

  const startForcedPan = useCallback(
    (e: React.PointerEvent, preserveSelectionOnTap = true) => {
      e.stopPropagation();
      if (e.button === 1) e.preventDefault();
      clearLongPress();
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      svgRef.current?.setPointerCapture?.(e.pointerId);
      dragRef.current = {
        kind: 'pan',
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        startVpX: viewport.x,
        startVpY: viewport.y,
        moved: false,
        preserveSelectionOnTap,
      };
    },
    [clearLongPress, viewport.x, viewport.y],
  );

  const handleBackgroundPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button === 2) return;
    if (e.button === 1 || isSpacePanning) {
      startForcedPan(e, true);
      return;
    }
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
      if (e.button === 1 || isSpacePanning) {
        startForcedPan(e, true);
        return;
      }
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
      isSpacePanning,
      nodes,
      screenToWorld,
      selectedNodeIds,
      startForcedPan,
      startLongPressTimer,
      viewport,
    ],
  );

  const handleSelectionBoundsPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (e.button === 2) return;
      if (e.button === 1 || isSpacePanning) {
        startForcedPan(e, true);
        return;
      }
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

      const dragTargets = nodes.filter((n) => selectedNodeIds.has(n.id));
      if (dragTargets.length === 0) return;

      const initialPositions = new Map<string, { x: number; y: number }>();
      for (const n of dragTargets) {
        initialPositions.set(n.id, { x: n.x, y: n.y });
      }
      const { x: startWorldX, y: startWorldY } = screenToWorld(e.clientX, e.clientY);

      dragRef.current = {
        kind: 'node',
        anchorNodeId: dragTargets[0].id,
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        startWorldX,
        startWorldY,
        initialPositions,
        moved: false,
        wasAlreadySelected: true,
        shiftKey: e.shiftKey,
      };
    },
    [
      clearLongPress,
      isSpacePanning,
      nodes,
      screenToWorld,
      selectedNodeIds,
      startForcedPan,
      viewport,
    ],
  );

  const handleGroupHeaderPointerDown = useCallback(
    (e: React.PointerEvent, group: CircuitGroup) => {
      if (e.button === 2) return;
      if (e.button === 1 || isSpacePanning) {
        startForcedPan(e, true);
        return;
      }
      e.stopPropagation();
      if (readOnly) {
        onSelectGroup(group.id);
        return;
      }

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
    [
      clearLongPress,
      isSpacePanning,
      nodes,
      onSelectGroup,
      readOnly,
      screenToWorld,
      startForcedPan,
      startLongPressTimer,
      viewport,
    ],
  );

  const handleGroupResizePointerDown = useCallback(
    (e: React.PointerEvent, group: CircuitGroup) => {
      if (e.button === 2 || readOnly) return;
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
    [clearLongPress, readOnly, screenToWorld],
  );

  const handlePortPointerDown = useCallback(
    (e: React.PointerEvent, port: PortRef) => {
      if (e.button === 2 || readOnly) return;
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
      readOnly,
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
      if (e.button === 2 || readOnly) return;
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
    [clearLongPress, readOnly],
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
      const nextZoom = Math.min(2.4, Math.max(0.15, drag.startVp.zoom * scale));
      const worldMidX = (drag.startMidX - rect.left - drag.startVp.x) / drag.startVp.zoom;
      const worldMidY = (drag.startMidY - rect.top - drag.startVp.y) / drag.startVp.zoom;

      onViewportChange({
        zoom: nextZoom,
        x: midX - rect.left - worldMidX * nextZoom,
        y: midY - rect.top - worldMidY * nextZoom,
      });
      return;
    }

    if (drag.kind === 'pan' || drag.kind === 'wire-or-pan') {
      const dx = e.clientX - drag.startScreenX;
      const dy = e.clientY - drag.startScreenY;
      const panThreshold =
        drag.kind === 'wire-or-pan' ? zoomPolicy.wirePanDeadzonePx : 6;
      if (!drag.moved && Math.hypot(dx, dy) > panThreshold) {
        drag.moved = true;
        clearLongPress();
      }
      if (drag.moved) {
        onViewportChange({
          ...viewport,
          x: drag.startVpX + dx,
          y: drag.startVpY + dy,
        });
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
      if (readOnly) return;
      const distScreen = Math.hypot(
        e.clientX - drag.startScreenX,
        e.clientY - drag.startScreenY,
      );
      if (!drag.moved && distScreen > zoomPolicy.nodeDragDeadzonePx) {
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
          updates.set(id, {
            x: snapValue(initPos.x + dx, snapToGrid),
            y: snapValue(initPos.y + dy, snapToGrid),
          });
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
      if (!drag.moved && distScreen > zoomPolicy.nodeDragDeadzonePx) {
        drag.moved = true;
        clearLongPress();
        onSelectGroup(drag.groupId);
      }
      if (drag.moved) {
        const { x: curWorldX, y: curWorldY } = screenToWorld(e.clientX, e.clientY);
        const dx = curWorldX - drag.startWorldX;
        const dy = curWorldY - drag.startWorldY;
        const nextPos = {
          x: snapValue(drag.initialGroupPos.x + dx, snapToGrid),
          y: snapValue(drag.initialGroupPos.y + dy, snapToGrid),
        };
        const snappedDx = nextPos.x - drag.initialGroupPos.x;
        const snappedDy = nextPos.y - drag.initialGroupPos.y;
        const nodeUpdates = new Map<string, { x: number; y: number }>();
        for (const [id, initPos] of drag.initialNodePositions.entries()) {
          nodeUpdates.set(id, {
            x: initPos.x + snappedDx,
            y: initPos.y + snappedDy,
          });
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
        const nextSize = {
          width: Math.max(160, snapValue(drag.initialWidth + dx, snapToGrid)),
          height: Math.max(120, snapValue(drag.initialHeight + dy, snapToGrid)),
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
      if (!drag.moved && !drag.preserveSelectionOnTap) {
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

    if (drag.kind === 'wire-or-pan') {
      if (!drag.moved) {
        const nextWires = new Set(selectedWireIds);
        if (drag.shiftKey) {
          if (nextWires.has(drag.wireId)) nextWires.delete(drag.wireId);
          else nextWires.add(drag.wireId);
          onSelectNodes(selectedNodeIds, nextWires);
        } else {
          onSelectNodes(new Set(), new Set([drag.wireId]));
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
        const nextPos = {
          x: snapValue(drag.initialGroupPos.x + dx, snapToGrid),
          y: snapValue(drag.initialGroupPos.y + dy, snapToGrid),
        };
        const snappedDx = nextPos.x - drag.initialGroupPos.x;
        const snappedDy = nextPos.y - drag.initialGroupPos.y;
        const nodeUpdates = new Map<string, { x: number; y: number }>();
        for (const [id, initPos] of drag.initialNodePositions.entries()) {
          nodeUpdates.set(id, {
            x: initPos.x + snappedDx,
            y: initPos.y + snappedDy,
          });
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
        const nextSize = {
          width: Math.max(160, snapValue(drag.initialWidth + dx, snapToGrid)),
          height: Math.max(120, snapValue(drag.initialHeight + dy, snapToGrid)),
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
          updates.set(id, {
            x: snapValue(initPos.x + dx, snapToGrid),
            y: snapValue(initPos.y + dy, snapToGrid),
          });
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
          } else if (tappedNode.type === 'INPUT' && zoomPolicy.allowNodeToggleOnTap) {
            onToggleInput(tappedNode.id);
            onSelectNodes(new Set([tappedNode.id]));
          } else if (tappedNode.type === 'CLOCK' && zoomPolicy.allowNodeToggleOnTap) {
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

  // Native non-passive wheel listener attached in useEffect above handles zoom & trackpad 2D pan

  const handleDragOver = (e: React.DragEvent<SVGSVGElement>) => {
    if (readOnly) return;
    if (
      draggingPaletteGate ||
      e.dataTransfer.types.includes('application/logigrid-gate') ||
      e.dataTransfer.types.includes('application/logigrid-custom-id')
    ) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    }
  };

  const handleDrop = (e: React.DragEvent<SVGSVGElement>) => {
    if (readOnly) return;
    e.preventDefault();
    const { x: worldX, y: worldY } = screenToWorld(e.clientX, e.clientY);
    const customId = e.dataTransfer.getData('application/logigrid-custom-id');
    if (customId && onDropCustomBlockAt) {
      onDropCustomBlockAt(customId, worldX, worldY);
      return;
    }
    const rawType =
      (e.dataTransfer.getData('application/logigrid-gate') as GateType) ||
      draggingPaletteGate;
    if (!rawType || !GATE_DEFINITIONS[rawType]) return;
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
    const nextZoom = clampZoom(viewport.zoom * multiplier);
    onViewportChange({
      zoom: nextZoom,
      x: cx - worldX * nextZoom,
      y: cy - worldY * nextZoom,
    });
  };

  const applyZoomPreset = (targetZoom: number) => {
    setIsZoomMenuOpen(false);
    if (onSetZoom) {
      onSetZoom(targetZoom);
      return;
    }
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const worldX = (cx - viewport.x) / viewport.zoom;
    const worldY = (cy - viewport.y) / viewport.zoom;
    const nextZoom = clampZoom(targetZoom);
    onViewportChange({
      zoom: nextZoom,
      x: cx - worldX * nextZoom,
      y: cy - worldY * nextZoom,
    });
  };

  const hasSequentialNodes = nodes.some(
    (n) =>
      n.type === 'CLOCK' ||
      n.type === 'DFF' ||
      n.type === 'REG4' ||
      (n.type === 'CUSTOM' &&
        n.custom?.nodes.some(
          (inner) =>
            inner.type === 'CLOCK' ||
            inner.type === 'DFF' ||
            inner.type === 'REG4',
        )),
  );

  const isPeelingToDelete =
    activeReplacingWireId !== null &&
    dragRef.current.kind === 'port' &&
    dragRef.current.moved &&
    hoveredPort === null;

  const orderedNodes = useMemo(() => {
    if (selectedNodeIds.size === 0) return nodes;
    const unselected: CircuitNode[] = [];
    const selected: CircuitNode[] = [];
    for (const n of nodes) {
      if (selectedNodeIds.has(n.id)) selected.push(n);
      else unselected.push(n);
    }
    return [...unselected, ...selected];
  }, [nodes, selectedNodeIds]);
  const palette = CANVAS_THEMES[theme];
  const tip = palette.tooltip;

  return (
    <div
      data-testid="workspace-grid-infinite"
      className="relative flex-1 w-full h-full overflow-hidden"
      style={{ backgroundColor: palette.canvasBg }}
    >
      <InfiniteGridCanvas viewport={viewport} theme={theme} />
      <svg
        ref={svgRef}
        data-testid="circuit-canvas"
        className={`relative w-full h-full block touch-none ${
          isSpacePanning
            ? 'cursor-grab active:cursor-grabbing'
            : mode === 'select'
              ? 'cursor-crosshair'
              : 'cursor-default'
        }`}
        onPointerDown={handleBackgroundPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUpOrCancel}
        onPointerCancel={handlePointerUpOrCancel}
        onAuxClick={(e) => {
          if (e.button === 1) e.preventDefault();
        }}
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
        {/* World Space Transform */}
        <g transform={`translate(${viewport.x}, ${viewport.y}) scale(${viewport.zoom})`}>
          {/* Group Memo Frames layer (behind wires and nodes) */}
          {groups.map((group) => {
            const tokens = palette.groupTokens[group.color] ?? palette.groupTokens.sky;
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
                  strokeWidth={
                    isSelected
                      ? Math.max(2, 2.8 / Math.max(0.08, viewport.zoom))
                      : 1.5
                  }
                  strokeDasharray={isSelected ? undefined : '7 5'}
                  pointerEvents="none"
                />

                {/* Interactive header strip (tap to edit memo, drag to move frame + enclosed blocks) */}
                <g
                  className={
                    isSpacePanning
                      ? 'cursor-grab active:cursor-grabbing'
                      : readOnly
                        ? 'cursor-pointer'
                        : 'cursor-grab active:cursor-grabbing'
                  }
                  data-testid={`group-header-${group.id}`}
                  onPointerDown={(e) => handleGroupHeaderPointerDown(e, group)}
                  onDoubleClick={(e) => {
                    if (zoomPolicy.isOverviewGuard && onFocusGroup) {
                      e.stopPropagation();
                      onFocusGroup(group.id);
                    }
                  }}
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
                    fill={palette.groupMemoText}
                    fontSize="11"
                    pointerEvents="none"
                  >
                    {memoPreview.length > Math.floor((group.width - 24) / 11)
                      ? `${memoPreview.slice(0, Math.max(8, Math.floor((group.width - 24) / 11) - 1))}…`
                      : memoPreview}
                  </text>
                )}

                {/* Bottom-right resize handle (hidden in low-zoom overview guard to prevent misclicks) */}
                {!readOnly && zoomPolicy.showWireHandles && !isSpacePanning && (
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
                )}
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
                className={isSpacePanning ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}
                onPointerDown={(e) => {
                  if (e.button === 2) return;
                  if (e.button === 1 || isSpacePanning) {
                    startForcedPan(e, true);
                    return;
                  }
                  if (mode === 'select' && e.shiftKey) {
                    // Let background marquee selection run seamlessly over dense wires
                    return;
                  }
                  e.stopPropagation();
                  clearLongPress();
                  pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
                  svgRef.current?.setPointerCapture?.(e.pointerId);

                  if (pointersRef.current.size === 2) {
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

                  dragRef.current = {
                    kind: 'wire-or-pan',
                    wireId: wire.id,
                    shiftKey: e.shiftKey,
                    startScreenX: e.clientX,
                    startScreenY: e.clientY,
                    startVpX: viewport.x,
                    startVpY: viewport.y,
                    moved: false,
                  };
                  startLongPressTimer(e.clientX, e.clientY, {
                    type: 'wire',
                    wireId: wire.id,
                  });
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  if (readOnly || !onInsertRerouteOnWire || !zoomPolicy.allowWireDoubleClickReroute) {
                    return;
                  }
                  const { x: worldX, y: worldY } = screenToWorld(e.clientX, e.clientY);
                  onInsertRerouteOnWire(wire.id, worldX, worldY);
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
                {/* Selection underlay (zoom-compensated so selected wires stay visible at 15% zoom) */}
                {isSelected && !isBeingRewired && (
                  <path
                    d={path}
                    fill="none"
                    stroke={palette.wireSelected}
                    strokeWidth={Math.max(7, 9.5 / Math.max(0.08, viewport.zoom))}
                    strokeLinecap="round"
                    opacity={0.38}
                    pointerEvents="none"
                  />
                )}

                {/* Base wire line */}
                <path
                  d={path}
                  fill="none"
                  stroke={
                    isSelected
                      ? palette.wireSelected
                      : val === 1
                        ? palette.signalHigh
                        : palette.wireLow
                  }
                  strokeWidth={
                    isSelected
                      ? Math.max(3, 3.2 / Math.max(0.08, viewport.zoom))
                      : val === 1
                        ? 3
                        : 2.25
                  }
                  strokeLinecap="round"
                  pointerEvents="none"
                />

                {/* Signal pulse flow overlay when value is 1 */}
                {val === 1 && animateSignals && !isBeingRewired && (
                  <path
                    d={path}
                    fill="none"
                    stroke={palette.signalHighPulse}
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

                {/* Rewire & Delete handles when this single wire is selected (hidden below 35% to avoid micro-handle misclicks) */}
                {!readOnly &&
                  zoomPolicy.showWireHandles &&
                  !isSpacePanning &&
                  isSelected &&
                  selectedWireIds.size === 1 &&
                  !isBeingRewired && (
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
                        fill={palette.wireHandleFill}
                        stroke={palette.wireSelected}
                        strokeWidth={2}
                      />
                      <circle r={3.5} fill={palette.wireSelected} />
                    </g>

                    {/* Midpoint insert Reroute (+) & delete (×) handles */}
                    {(() => {
                      const wireDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
                      const isCompactHorizontal =
                        wireDist < 120 && Math.abs(p2.x - p1.x) >= Math.abs(p2.y - p1.y);
                      const plusPos = isCompactHorizontal
                        ? { x: midHandlePos.x, y: midHandlePos.y - 15 }
                        : { x: midHandlePos.x - 16, y: midHandlePos.y };
                      const deletePos = onInsertRerouteOnWire
                        ? isCompactHorizontal
                          ? { x: midHandlePos.x, y: midHandlePos.y + 15 }
                          : { x: midHandlePos.x + 16, y: midHandlePos.y }
                        : midHandlePos;

                      return (
                        <>
                          {onInsertRerouteOnWire && (
                            <g
                              transform={`translate(${plusPos.x}, ${plusPos.y})`}
                              role="button"
                              data-testid="wire-insert-reroute"
                              aria-label="ここに中継点を追加"
                              className="cursor-pointer"
                              onPointerDown={(e) => e.stopPropagation()}
                              onPointerUp={(e) => {
                                e.stopPropagation();
                                onInsertRerouteOnWire(wire.id, midHandlePos.x, midHandlePos.y);
                              }}
                            >
                              <circle r={15} fill="transparent" />
                              <circle
                                r={11}
                                fill={palette.wireHandleFill}
                                stroke={palette.wireSelected}
                                strokeWidth={1.75}
                              />
                              <path
                                d="M -4 0 H 4 M 0 -4 V 4"
                                stroke={palette.wireSelected}
                                strokeWidth={2}
                                strokeLinecap="round"
                              />
                            </g>
                          )}

                          <g
                            transform={`translate(${deletePos.x}, ${deletePos.y})`}
                            role="button"
                            aria-label="この配線を削除"
                            className="cursor-pointer"
                            onPointerDown={(e) => e.stopPropagation()}
                            onPointerUp={(e) => {
                              e.stopPropagation();
                              onDeleteWire(wire.id);
                            }}
                          >
                            <circle r={15} fill="transparent" />
                            <circle
                              r={11}
                              fill={palette.wireHandleFill}
                              stroke={palette.wirePeel}
                              strokeWidth={1.75}
                            />
                            <path
                              d="M -3.8 -3.8 L 3.8 3.8 M 3.8 -3.8 L -3.8 3.8"
                              stroke={palette.wirePeelText}
                              strokeWidth={2}
                              strokeLinecap="round"
                            />
                          </g>
                        </>
                      );
                    })()}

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
                        fill={palette.wireHandleFill}
                        stroke={palette.wireSelected}
                        strokeWidth={2}
                      />
                      <circle r={3.5} fill={palette.wireSelected} />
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
                stroke={isPeelingToDelete ? palette.wirePeel : palette.wirePreview}
                strokeWidth={2.4}
                strokeDasharray="6 5"
                strokeLinecap="round"
              />
              {isPeelingToDelete && (
                <g transform={`translate(${wirePreviewEnd.x}, ${wirePreviewEnd.y})`}>
                  <circle
                    r={9}
                    fill={palette.wireHandleFill}
                    stroke={palette.wirePeel}
                    strokeWidth={1.75}
                  />
                  <path
                    d="M -3.5 -3.5 L 3.5 3.5 M 3.5 -3.5 L -3.5 3.5"
                    stroke={palette.wirePeelText}
                    strokeWidth={1.8}
                    strokeLinecap="round"
                  />
                </g>
              )}
            </g>
          )}

          {/* Interactive selection bounds interior (under nodes so gaps inside selection drag the cluster safely without deselecting) */}
          {selectedNodeIds.size > 0 &&
            (viewport.zoom < 0.72 || selectedNodeIds.size > 1) &&
            !pendingConnection &&
            (() => {
              const safeZoom = Math.max(0.08, viewport.zoom);
              let minX = Infinity;
              let minY = Infinity;
              let maxX = -Infinity;
              let maxY = -Infinity;
              for (const n of nodes) {
                if (!selectedNodeIds.has(n.id)) continue;
                const d = getNodeDefinition(n);
                if (n.x < minX) minX = n.x;
                if (n.y < minY) minY = n.y;
                if (n.x + d.width > maxX) maxX = n.x + d.width;
                if (n.y + d.height > maxY) maxY = n.y + d.height;
              }
              if (!Number.isFinite(minX)) return null;
              const pad = Math.max(10, 12 / safeZoom);
              const bx = minX - pad;
              const by = minY - pad;
              const bw = maxX - minX + pad * 2;
              const bh = maxY - minY + pad * 2;
              return (
                <rect
                  x={bx}
                  y={by}
                  width={bw}
                  height={bh}
                  rx={6 / safeZoom}
                  fill="transparent"
                  data-testid="selection-bounds-drag-area"
                  className={
                    isSpacePanning
                      ? 'cursor-grab active:cursor-grabbing'
                      : readOnly
                        ? 'cursor-pointer'
                        : 'cursor-move'
                  }
                  onPointerDown={handleSelectionBoundsPointerDown}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    onFocusSelection?.();
                  }}
                />
              );
            })()}

          {/* Nodes layer (selected nodes render on top so dragged/active cards overlap cleanly) */}
          {orderedNodes.map((node) => (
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
              wireTipWorld={wirePreviewEnd ?? pendingStartPos}
              showPortLabels={showPortLabels}
              theme={theme}
              readOnly={readOnly}
              isPanOverride={isSpacePanning}
              onNodePointerDown={handleNodePointerDown}
              onNodeDoubleClick={(e, targetNode) => {
                if (zoomPolicy.isOverviewGuard && onFocusNode) {
                  e.stopPropagation();
                  onFocusNode(targetNode.id);
                  return;
                }
                if (
                  !readOnly &&
                  zoomPolicy.allowCustomNodeDoubleClickOpen &&
                  targetNode.type === 'CUSTOM' &&
                  onOpenCustomNode
                ) {
                  e.stopPropagation();
                  onOpenCustomNode(targetNode.id);
                }
              }}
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

          {/* Zoom-compensated selection bounding box with corner markers (unmistakable at 15% zoom & multi-select) */}
          {selectedNodeIds.size > 0 && (viewport.zoom < 0.72 || selectedNodeIds.size > 1) && (() => {
            const safeZoom = Math.max(0.08, viewport.zoom);
            let minX = Infinity;
            let minY = Infinity;
            let maxX = -Infinity;
            let maxY = -Infinity;
            for (const n of nodes) {
              if (!selectedNodeIds.has(n.id)) continue;
              const d = getNodeDefinition(n);
              if (n.x < minX) minX = n.x;
              if (n.y < minY) minY = n.y;
              if (n.x + d.width > maxX) maxX = n.x + d.width;
              if (n.y + d.height > maxY) maxY = n.y + d.height;
            }
            if (!Number.isFinite(minX)) return null;
            const pad = Math.max(10, 12 / safeZoom);
            const bx = minX - pad;
            const by = minY - pad;
            const bw = maxX - minX + pad * 2;
            const bh = maxY - minY + pad * 2;
            const strokeW = 1.75 / safeZoom;
            const handleSize = 7 / safeZoom;
            const corners = [
              { cx: bx, cy: by },
              { cx: bx + bw, cy: by },
              { cx: bx, cy: by + bh },
              { cx: bx + bw, cy: by + bh },
            ];
            return (
              <g pointerEvents="none" data-testid="selection-bounds-overlay">
                <rect
                  x={bx}
                  y={by}
                  width={bw}
                  height={bh}
                  rx={6 / safeZoom}
                  fill={palette.selectionRingFill}
                  fillOpacity={viewport.zoom < 0.45 ? 0.55 : 0.22}
                  stroke={palette.selectionRingStroke}
                  strokeWidth={strokeW}
                />
                {corners.map((pt, idx) => (
                  <rect
                    key={idx}
                    x={pt.cx - handleSize / 2}
                    y={pt.cy - handleSize / 2}
                    width={handleSize}
                    height={handleSize}
                    rx={1.5 / safeZoom}
                    fill={palette.cardFill}
                    stroke={palette.selectionRingStroke}
                    strokeWidth={1.6 / safeZoom}
                  />
                ))}
              </g>
            );
          })()}

          {/* Marquee selection rectangle */}
          {marqueeRect && (
            <rect
              x={marqueeRect.x}
              y={marqueeRect.y}
              width={marqueeRect.width}
              height={marqueeRect.height}
              fill={palette.marqueeFill}
              stroke={palette.marqueeStroke}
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
          <div className="pointer-events-auto max-w-sm w-full surface-floating border border-[var(--border-strong)] rounded-xl p-5 text-center space-y-4">
            <div className="space-y-1.5">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                回路を組み立ててみましょう
              </h2>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                <span className="hidden lg:inline">左のブロック一覧</span>
                <span className="lg:hidden">下のパレット</span>
                から部品をタップ・ドラッグして配置し、端子（○）同士をつなぐとすぐに計算が始まります。
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 justify-center">
              <button
                type="button"
                onClick={onCreateStarterAndCircuit}
                className="h-9 px-4 rounded-lg bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-xs font-semibold text-[var(--btn-primary-text)] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>基本のAND回路を置く</span>
              </button>
              <button
                type="button"
                onClick={onOpenHelp}
                className="h-9 px-4 rounded-lg bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                <span>使い方を見る</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tap-to-Wire / Tap-to-Rewire Guidance */}
      {pendingConnection && (
        <div className="absolute top-[var(--editor-overlay-top)] left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 surface-floating border border-[var(--border-strong)] rounded-lg px-3.5 py-2 max-w-[calc(100%-1.5rem-var(--safe-left)-var(--safe-right))]">
          <span className="text-xs font-medium text-[var(--text-primary)] truncate">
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
            className="h-7 px-2 rounded-md text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            やめる
          </button>
        </div>
      )}

      {/* Cycle / Oscillation subtle notice */}
      {simulation.hasCycle && !pendingConnection && !readOnly && (
        <div className="absolute top-[var(--editor-overlay-top)] left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 surface-floating border border-[var(--signal-high-border)] rounded-lg px-3.5 py-2 max-w-[calc(100%-1.5rem-var(--safe-left)-var(--safe-right))] text-xs text-[var(--signal-high-text)] whitespace-nowrap">
          <span>循環・発振回路を検出（安定上限で停止中）</span>
        </div>
      )}


      {/* Sequential Clock Controller (shown when CLOCK or DFF is present) */}
      {hasSequentialNodes && (
        <WarmTooltipGroup delay={240} warmWindow={400} travel={200} lean={3}>
          <div
            data-testid="clock-controller"
            className="absolute top-[var(--editor-overlay-top)] left-[calc(0.75rem+var(--safe-left))] z-20 flex items-center gap-1 surface-floating border border-[var(--border-strong)] rounded-lg px-1.5 py-1"
          >
            <WarmTooltip
              content={clockRunning ? 'クロックを一時停止' : 'クロックを自動再生'}
              side="bottom"
              size="sm"
              surfaceColor={tip.surfaceColor}
              inkColor={tip.inkColor}
            >
              <button
                type="button"
                data-testid="clock-play-toggle"
                onClick={onToggleClockRunning}
                aria-label={clockRunning ? 'クロック一時停止' : 'クロック再生'}
                className={`h-8 px-2.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  clockRunning
                    ? 'bg-[var(--signal-high-bg)] text-[var(--signal-high-text)] border border-[var(--signal-high-border)]'
                    : 'bg-[var(--surface-elevated)] text-[var(--text-primary)] hover:bg-[var(--surface-hover)] border border-[var(--border-strong)]'
                }`}
              >
                {clockRunning ? (
                  <Pause className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Play className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{clockRunning ? '稼働中' : '再生'}</span>
              </button>
            </WarmTooltip>

            <WarmTooltip
              content="1パルス進める"
              shortcut="CLK↑"
              side="bottom"
              size="sm"
              surfaceColor={tip.surfaceColor}
              inkColor={tip.inkColor}
            >
              <button
                type="button"
                data-testid="clock-step-button"
                onClick={onStepClock}
                aria-label="クロックを1パルス進める"
                className="h-8 px-2.5 rounded-md bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
              >
                <StepForward className="w-3.5 h-3.5 shrink-0 text-[var(--text-secondary)]" />
                <span>1ステップ</span>
              </button>
            </WarmTooltip>

            <WarmTooltip
              content="クロック周波数を切替"
              side="bottom"
              size="sm"
              surfaceColor={tip.surfaceColor}
              inkColor={tip.inkColor}
            >
              <button
                type="button"
                data-testid="clock-hz-button"
                onClick={onCycleClockHz}
                className="h-8 px-2 rounded-md text-xs font-mono-tabular text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors whitespace-nowrap cursor-pointer"
              >
                {clockHz}Hz
              </button>
            </WarmTooltip>

            <span
              className={`px-1.5 text-[11px] font-mono-tabular font-semibold ${
                clockLevel === 1
                  ? 'text-[var(--signal-high-text)]'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              CLK:{clockLevel}
            </span>

            <WarmTooltip
              content="全D-FFを0にリセット"
              side="bottom"
              size="sm"
              surfaceColor={tip.surfaceColor}
              inkColor={tip.inkColor}
            >
              <button
                type="button"
                data-testid="clock-reset-button"
                onClick={onResetSequential}
                aria-label="順序回路をリセット"
                className="h-8 w-8 rounded-md flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </WarmTooltip>
          </div>
        </WarmTooltipGroup>
      )}

      {/* Corner Minimap for large circuits (hidden by default; opt-in via Settings) */}
      {showMinimap && (nodes.length > 0 || groups.length > 0) && (
        <CircuitMinimap
          nodes={nodes}
          wires={wires}
          groups={groups}
          nodeValues={simulation.nodeValues}
          wireValues={simulation.wireValues}
          selectedNodeIds={selectedNodeIds}
          viewport={viewport}
          canvasSize={canvasSize}
          theme={theme}
          onPanToWorld={(wx, wy) => {
            onViewportChange({
              ...viewport,
              x: canvasSize.width / 2 - wx * viewport.zoom,
              y: canvasSize.height / 2 - wy * viewport.zoom,
            });
          }}
          onFitView={onFitView}
          onZoomStep={zoomStep}
        />
      )}

      {/* Floating Canvas Controls (Quiet Overview Guard + Mode + Zoom Presets + Help) */}
      <WarmTooltipGroup delay={240} warmWindow={400} travel={200} lean={3}>
        <div className="absolute right-[calc(0.75rem+var(--safe-right))] bottom-3 lg:bottom-[calc(0.75rem+var(--safe-bottom))] z-20 flex flex-col sm:flex-row items-end sm:items-center gap-2 pointer-events-none">
          {zoomPolicy.isOverviewGuard && (
            <div
              data-testid="overview-guard-indicator"
              className="pointer-events-auto h-10 surface-floating border border-[var(--border-strong)] rounded-lg px-2.5 flex items-center gap-2 text-xs text-[var(--text-secondary)] whitespace-nowrap"
            >
              <span>俯瞰中 · 誤配線防止</span>
              <button
                type="button"
                data-testid="overview-guard-zoomin-btn"
                onClick={() => {
                  const hasSelection =
                    selectedNodeIds.size > 0 ||
                    selectedWireIds.size > 0 ||
                    selectedGroupId !== null;
                  if (hasSelection && onFocusSelection) {
                    onFocusSelection();
                  } else {
                    applyZoomPreset(0.85);
                  }
                }}
                className="h-7 px-2 rounded-md text-xs font-semibold text-[var(--brand-primary)] hover:bg-[var(--surface-hover)] transition-colors whitespace-nowrap cursor-pointer"
              >
                {selectedNodeIds.size > 0 || selectedWireIds.size > 0 || selectedGroupId !== null
                  ? '選択へ拡大'
                  : '拡大して編集'}
              </button>
            </div>
          )}

          <div
            ref={zoomMenuRef}
            data-testid="canvas-controls-toolbar"
            className="pointer-events-auto relative flex items-center gap-0.5 surface-floating border border-[var(--border-strong)] rounded-lg p-1"
          >
            {isZoomMenuOpen && (
              <div
                data-testid="zoom-presets-menu"
                role="menu"
                aria-label="ズーム切替"
                className="absolute right-10 bottom-full mb-2 w-48 surface-floating border border-[var(--border-strong)] rounded-lg p-1.5 shadow-lg flex flex-col gap-0.5 z-30"
              >
                <button
                  type="button"
                  role="menuitem"
                  data-testid="zoom-preset-fit"
                  onClick={() => {
                    setIsZoomMenuOpen(false);
                    onFitView();
                  }}
                  className="h-8 px-2.5 rounded-md text-xs text-[var(--text-primary)] hover:bg-[var(--surface-hover)] flex items-center justify-between transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    <Maximize2 className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                    全体を表示
                  </span>
                  <span className="text-[11px] font-mono-tabular text-[var(--text-muted)]">0</span>
                </button>
                {onFocusSelection && (
                  <button
                    type="button"
                    role="menuitem"
                    data-testid="zoom-preset-focus"
                    disabled={
                      selectedNodeIds.size === 0 &&
                      selectedWireIds.size === 0 &&
                      selectedGroupId === null
                    }
                    onClick={() => {
                      setIsZoomMenuOpen(false);
                      onFocusSelection();
                    }}
                    className="h-8 px-2.5 rounded-md text-xs text-[var(--text-primary)] hover:bg-[var(--surface-hover)] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-between transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5">
                      <ScanSearch className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                      選択箇所へ拡大
                    </span>
                    <span className="text-[11px] font-mono-tabular text-[var(--text-muted)]">F</span>
                  </button>
                )}
                <div className="my-1 h-px bg-[var(--border-subtle)]" />
                {[
                  { label: '50%', value: 0.5, shortcut: '' },
                  { label: '100%（標準）', value: 1, shortcut: '1' },
                  { label: '150%', value: 1.5, shortcut: '' },
                ].map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    role="menuitem"
                    data-testid={`zoom-preset-${Math.round(preset.value * 100)}`}
                    onClick={() => applyZoomPreset(preset.value)}
                    className="h-8 px-2.5 rounded-md text-xs text-[var(--text-primary)] hover:bg-[var(--surface-hover)] flex items-center justify-between transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span className="font-mono-tabular">{preset.label}</span>
                    {preset.shortcut && (
                      <span className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
                        {preset.shortcut}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}

            <WarmTooltip
              content="キャンバス移動・操作 (Space押下でも移動)"
              side="top"
              size="sm"
              surfaceColor={tip.surfaceColor}
              inkColor={tip.inkColor}
            >
              <button
                type="button"
                onClick={() => onModeChange('pan')}
                aria-label="移動モード"
                aria-pressed={mode === 'pan'}
                className={`h-8 px-2.5 rounded-md flex items-center justify-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'pan' || isSpacePanning
                    ? 'bg-[var(--surface-active)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                }`}
              >
                <Hand className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">操作</span>
              </button>
            </WarmTooltip>

            <WarmTooltip
              content="囲み選択・複数選択"
              side="top"
              size="sm"
              surfaceColor={tip.surfaceColor}
              inkColor={tip.inkColor}
            >
              <button
                type="button"
                onClick={() => onModeChange('select')}
                aria-label="範囲選択モード"
                aria-pressed={mode === 'select'}
                className={`h-8 px-2.5 rounded-md flex items-center justify-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'select' && !isSpacePanning
                    ? 'bg-[var(--surface-active)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                }`}
              >
                <SquareDashedMousePointer className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">複数選択</span>
              </button>
            </WarmTooltip>

            <div
              className="w-px h-4 bg-[var(--border-subtle)] mx-1"
              aria-hidden="true"
            />

            <WarmTooltip
              content="縮小"
              shortcut="-"
              side="top"
              size="sm"
              surfaceColor={tip.surfaceColor}
              inkColor={tip.inkColor}
            >
              <button
                type="button"
                onClick={() => zoomStep(0.85)}
                aria-label="縮小"
                className="h-8 w-8 rounded-md flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
            </WarmTooltip>

            <WarmTooltip
              content="ズーム倍率・全体表示メニュー"
              side="top"
              size="sm"
              surfaceColor={tip.surfaceColor}
              inkColor={tip.inkColor}
            >
              <button
                type="button"
                data-testid="zoom-presets-trigger"
                onClick={() => setIsZoomMenuOpen((prev) => !prev)}
                aria-label="ズーム倍率メニュー"
                aria-expanded={isZoomMenuOpen}
                className={`h-8 px-2 rounded-md flex items-center justify-center gap-1 text-xs font-mono-tabular transition-colors whitespace-nowrap cursor-pointer ${
                  isZoomMenuOpen
                    ? 'bg-[var(--surface-active)] text-[var(--text-primary)]'
                    : 'text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                }`}
              >
                <span>{Math.round(viewport.zoom * 100)}%</span>
                <ChevronUp className="w-3 h-3 text-[var(--text-muted)] hidden sm:inline" />
              </button>
            </WarmTooltip>

            <WarmTooltip
              content="拡大"
              shortcut="+"
              side="top"
              size="sm"
              surfaceColor={tip.surfaceColor}
              inkColor={tip.inkColor}
            >
              <button
                type="button"
                onClick={() => zoomStep(1.18)}
                aria-label="拡大"
                className="h-8 w-8 rounded-md flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </WarmTooltip>

            <div
              className="w-px h-4 bg-[var(--border-subtle)] mx-1"
              aria-hidden="true"
            />

            <WarmTooltip
              content="使い方ガイド"
              side="top"
              size="sm"
              surfaceColor={tip.surfaceColor}
              inkColor={tip.inkColor}
            >
              <button
                type="button"
                onClick={onOpenHelp}
                aria-label="使い方ガイド"
                className="h-8 w-8 rounded-md flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
            </WarmTooltip>
          </div>
        </div>
      </WarmTooltipGroup>
    </div>
  );
}
