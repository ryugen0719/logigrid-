import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CircuitCanvas,
  type ContextMenuTarget,
  type InteractionMode,
} from './components/CircuitCanvas';
import { CircuitsModal } from './components/CircuitsModal';
import { ComponentPalette } from './components/ComponentPalette';
import { ContextMenu } from './components/ContextMenu';
import { GateInspector } from './components/GateInspector';
import { GroupInspector } from './components/GroupInspector';
import { HelpModal } from './components/HelpModal';
import { SelectionToolbar } from './components/SelectionToolbar';
import { SettingsModal } from './components/SettingsModal';
import { TopBar } from './components/TopBar';
import type {
  AppSettings,
  CircuitDocument,
  CircuitGroup,
  CircuitState,
  ClipboardData,
  GateType,
  PendingConnection,
  PortRef,
  SaveStatus,
  StorageHealth,
  TrashedCircuit,
  ViewportState,
} from './types/circuit';
import {
  bundleNodesIntoCustomBlock,
  cloneNode,
  connectPorts,
  copySelectionToClipboard,
  createEmptyGroupAt,
  createGroupForNodes,
  createNode,
  deleteNodesAndWires,
  fitGroupToNodes,
  generateId,
  getNodesInsideGroup,
  parseCircuitJson,
  pasteFromClipboard,
  rewireConnection,
  serializeAllCircuitsJson,
  serializeCircuitJson,
  unpackCustomBlock,
} from './utils/circuitOps';
import { GATE_DEFINITIONS, getNodeDefinition } from './utils/gates';
import { simulateCircuit } from './utils/simulation';
import {
  clearActiveDraft,
  createStarterCircuits,
  loadActiveCircuitId,
  loadActiveDraft,
  loadCircuitsWithRecovery,
  loadSettings,
  loadSnapshots,
  loadTrash,
  loadWorkspaceFromIndexedDb,
  moveCircuitToTrash,
  persistCircuits,
  pushCircuitSnapshot,
  reconcileDraftRecovery,
  restoreCircuitFromTrash,
  saveActiveCircuitId,
  saveActiveDraft,
  saveSettings,
  saveSnapshots,
  saveTrash,
  syncWorkspaceToIndexedDb,
  type SnapshotMap,
} from './utils/storage';

const MAX_HISTORY = 60;
const AUTOSAVE_DELAY_MS = 450;

interface BootstrapData {
  circuits: CircuitDocument[];
  activeId: string;
  trash: TrashedCircuit[];
  snapshots: SnapshotMap;
  recoveredFromBackup: boolean;
  restoredDraft: boolean;
  usedStartersOnly: boolean;
  initialWriteOk: boolean;
  initialWriteError?: string;
}

function createInitialWorkspace(): BootstrapData {
  const recovery = loadCircuitsWithRecovery();
  const draft = loadActiveDraft();
  const reconciled = reconcileDraftRecovery(recovery.circuits, draft);
  const lastId = loadActiveCircuitId();
  const trash = loadTrash();

  let circuits = reconciled.circuits;
  let initialWriteOk = true;
  let initialWriteError: string | undefined;

  if (reconciled.restoredDraftCircuitId) {
    const res = persistCircuits(circuits);
    initialWriteOk = res.ok;
    initialWriteError = res.error;
    clearActiveDraft();
  }

  let injectedSampleId: string | null = null;
  try {
    const migrationKey = 'logigrid_starter_four_judges_v1';
    const alreadyInjected =
      typeof window !== 'undefined' &&
      window.localStorage?.getItem(migrationKey) === '1';
    const hasFourJudges = circuits.some((c) => c.id === 'sample_four_judges');
    const inTrash = trash.some((t) => t.circuit.id === 'sample_four_judges');

    if (!alreadyInjected && !hasFourJudges && !inTrash) {
      const sample = createStarterCircuits().find(
        (c) => c.id === 'sample_four_judges',
      );
      if (sample) {
        circuits = [sample, ...circuits];
        injectedSampleId = sample.id;
        const res = persistCircuits(circuits);
        initialWriteOk = res.ok;
        initialWriteError = res.error;
      }
    }
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(migrationKey, '1');
    }
  } catch {
    // Ignore storage flag failures
  }

  const activeId =
    (reconciled.restoredDraftCircuitId &&
      circuits.some((c) => c.id === reconciled.restoredDraftCircuitId) &&
      reconciled.restoredDraftCircuitId) ||
    injectedSampleId ||
    (lastId && circuits.some((c) => c.id === lastId) ? lastId : circuits[0]?.id ?? '');

  return {
    circuits,
    activeId,
    trash,
    snapshots: loadSnapshots(),
    recoveredFromBackup: recovery.recoveredFromBackup,
    restoredDraft: Boolean(reconciled.restoredDraftCircuitId),
    usedStartersOnly:
      recovery.usedStartersOnly &&
      !reconciled.restoredDraftCircuitId &&
      !injectedSampleId,
    initialWriteOk,
    initialWriteError,
  };
}

export default function App() {
  const bootstrapRef = useRef<BootstrapData | null>(null);
  if (!bootstrapRef.current) {
    bootstrapRef.current = createInitialWorkspace();
  }
  const boot = bootstrapRef.current;

  const [circuits, setCircuits] = useState<CircuitDocument[]>(boot.circuits);
  const [activeId, setActiveId] = useState<string>(boot.activeId);
  const [trash, setTrash] = useState<TrashedCircuit[]>(boot.trash);
  const [snapshots, setSnapshots] = useState<SnapshotMap>(boot.snapshots);

  const activeDoc = useMemo(
    () => circuits.find((c) => c.id === activeId) ?? circuits[0],
    [circuits, activeId],
  );

  const [present, setPresent] = useState<CircuitState>(() => ({
    nodes: activeDoc?.nodes ?? [],
    wires: activeDoc?.wires ?? [],
    ...(activeDoc?.groups && activeDoc.groups.length > 0
      ? { groups: activeDoc.groups }
      : {}),
  }));
  const [past, setPast] = useState<CircuitState[]>([]);
  const [future, setFuture] = useState<CircuitState[]>([]);

  const [saveStatus, setSaveStatus] = useState<SaveStatus>(
    boot.initialWriteOk ? 'saved' : 'error',
  );
  const [storageHealth, setStorageHealth] = useState<StorageHealth>({
    localStorageOk: boot.initialWriteOk,
    backupOk: boot.initialWriteOk,
    indexedDbOk: false,
    lastSavedAt: Date.now(),
    errorMessage: boot.initialWriteError,
  });

  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [viewport, setViewport] = useState<ViewportState>({ x: 40, y: 40, zoom: 1 });
  const [mode, setMode] = useState<InteractionMode>('pan');
  const [selectedNodeIds, setSelectedNodeIds] = useState<Set<string>>(new Set());
  const [selectedWireIds, setSelectedWireIds] = useState<Set<string>>(new Set());
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [pendingConnection, setPendingConnection] = useState<PendingConnection | null>(null);
  const [clipboard, setClipboard] = useState<ClipboardData | null>(null);
  const [draggingPaletteGate, setDraggingPaletteGate] = useState<GateType | null>(null);
  const [contextMenuTarget, setContextMenuTarget] = useState<ContextMenuTarget | null>(null);

  const [isCircuitsOpen, setIsCircuitsOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [inspectorDismissed, setInspectorDismissed] = useState(false);
  const [toastState, setToastState] = useState<{
    message: string;
    actionLabel?: string;
    onAction?: () => void;
  } | null>(null);

  const prevSimValuesRef = useRef<Record<string, 0 | 1>>({});
  const toastTimerRef = useRef<number | null>(null);
  const autosaveTimerRef = useRef<number | null>(null);
  const isDirtyRef = useRef(false);

  // Refs for synchronous flush on pagehide / circuit switching without stale closures
  const circuitsRef = useRef(circuits);
  const activeIdRef = useRef(activeId);
  const presentRef = useRef(present);
  const trashRef = useRef(trash);
  const snapshotsRef = useRef(snapshots);
  circuitsRef.current = circuits;
  activeIdRef.current = activeId;
  presentRef.current = present;
  trashRef.current = trash;
  snapshotsRef.current = snapshots;

  const showToast = useCallback(
    (msg: string, action?: { label: string; onClick: () => void }) => {
      setToastState({
        message: msg,
        actionLabel: action?.label,
        onAction: action?.onClick,
      });
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => {
        setToastState(null);
        toastTimerRef.current = null;
      }, action ? 4200 : 2400);
    },
    [],
  );

  // Compute deterministic simulation whenever nodes or wires change
  const simulation = useMemo(() => {
    const res = simulateCircuit(
      present.nodes,
      present.wires,
      prevSimValuesRef.current,
    );
    prevSimValuesRef.current = res.nodeValues;
    return res;
  }, [present.nodes, present.wires]);

  const mirrorToIdb = useCallback(
    (
      nextCircuits: CircuitDocument[],
      nextTrash: TrashedCircuit[],
      nextSnapshots: SnapshotMap,
      nextActiveId: string,
    ) => {
      void syncWorkspaceToIndexedDb({
        circuits: nextCircuits,
        trash: nextTrash,
        snapshots: nextSnapshots,
        activeId: nextActiveId,
        updatedAt: Date.now(),
      }).then((idbOk) => {
        setStorageHealth((prev) =>
          prev.indexedDbOk === idbOk ? prev : { ...prev, indexedDbOk: idbOk },
        );
      });
    },
    [],
  );

  const persistWorkspace = useCallback(
    (
      nextCircuits: CircuitDocument[],
      nextTrash: TrashedCircuit[] = trashRef.current,
      nextSnapshots: SnapshotMap = snapshotsRef.current,
      nextActiveId: string = activeIdRef.current,
    ) => {
      const writeRes = persistCircuits(nextCircuits);
      saveTrash(nextTrash);
      saveSnapshots(nextSnapshots);
      if (nextActiveId) saveActiveCircuitId(nextActiveId);

      setSaveStatus(writeRes.ok ? 'saved' : 'error');
      setStorageHealth((prev) => ({
        ...prev,
        localStorageOk: writeRes.ok,
        backupOk: writeRes.backupOk,
        lastSavedAt: writeRes.ok ? Date.now() : prev.lastSavedAt,
        errorMessage: writeRes.error,
      }));

      if (!writeRes.ok && writeRes.error) {
        showToast(writeRes.error);
      }

      mirrorToIdb(nextCircuits, nextTrash, nextSnapshots, nextActiveId);
      return writeRes;
    },
    [mirrorToIdb, showToast],
  );

  const flushActiveCircuit = useCallback(
    (options?: { forceWrite?: boolean }): CircuitDocument[] => {
      if (autosaveTimerRef.current !== null) {
        window.clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }

      const currentId = activeIdRef.current;
      const latestState = presentRef.current;
      const currentList = circuitsRef.current;

      if (!isDirtyRef.current && !options?.forceWrite) {
        return currentList;
      }

      const now = Date.now();
      const nextList = currentList.map((c) =>
        c.id === currentId
          ? {
              ...c,
              nodes: latestState.nodes,
              wires: latestState.wires,
              ...(latestState.groups && latestState.groups.length > 0
                ? { groups: latestState.groups }
                : { groups: undefined }),
              updatedAt: now,
            }
          : c,
      );

      circuitsRef.current = nextList;
      setCircuits(nextList);
      isDirtyRef.current = false;
      const res = persistWorkspace(
        nextList,
        trashRef.current,
        snapshotsRef.current,
        currentId,
      );
      if (res.ok) {
        clearActiveDraft();
      }
      return nextList;
    },
    [persistWorkspace],
  );

  const markDirtyAndScheduleAutosave = useCallback(
    (nextState: CircuitState) => {
      presentRef.current = nextState;
      isDirtyRef.current = true;
      setSaveStatus('saving');

      const doc = circuitsRef.current.find((c) => c.id === activeIdRef.current);
      saveActiveDraft({
        circuitId: activeIdRef.current,
        name: doc?.name ?? '無題の回路',
        nodes: nextState.nodes,
        wires: nextState.wires,
        ...(nextState.groups && nextState.groups.length > 0
          ? { groups: nextState.groups }
          : {}),
        updatedAt: Date.now(),
      });

      if (autosaveTimerRef.current !== null) {
        window.clearTimeout(autosaveTimerRef.current);
      }
      autosaveTimerRef.current = window.setTimeout(() => {
        autosaveTimerRef.current = null;
        flushActiveCircuit();
      }, AUTOSAVE_DELAY_MS);
    },
    [flushActiveCircuit],
  );

  // Startup recovery notification + IndexedDB recovery if localStorage was wiped
  useEffect(() => {
    if (boot.restoredDraft) {
      showToast('前回の未保存作業を自動復元しました');
    } else if (boot.recoveredFromBackup) {
      showToast('バックアップから回路データを復旧しました');
    }

    if (boot.usedStartersOnly) {
      void loadWorkspaceFromIndexedDb().then((idbData) => {
        if (!idbData || idbData.circuits.length === 0) {
          mirrorToIdb(
            circuitsRef.current,
            trashRef.current,
            snapshotsRef.current,
            activeIdRef.current,
          );
          return;
        }
        const starterIds = new Set(createStarterCircuits().map((s) => s.id));
        const hasUserDataInIdb =
          idbData.circuits.some((c) => !starterIds.has(c.id)) ||
          idbData.trash.length > 0 ||
          Object.keys(idbData.snapshots).length > 0;

        if (hasUserDataInIdb && !isDirtyRef.current) {
          circuitsRef.current = idbData.circuits;
          trashRef.current = idbData.trash;
          snapshotsRef.current = idbData.snapshots;
          setCircuits(idbData.circuits);
          setTrash(idbData.trash);
          setSnapshots(idbData.snapshots);

          const target =
            idbData.circuits.find((c) => c.id === idbData.activeId) ??
            idbData.circuits[0];
          if (target) {
            activeIdRef.current = target.id;
            setActiveId(target.id);
            const restoredState: CircuitState = {
              nodes: target.nodes,
              wires: target.wires,
              ...(target.groups && target.groups.length > 0
                ? { groups: target.groups }
                : {}),
            };
            presentRef.current = restoredState;
            setPresent(restoredState);
          }
          persistCircuits(idbData.circuits);
          saveTrash(idbData.trash);
          saveSnapshots(idbData.snapshots);
          setStorageHealth((prev) => ({ ...prev, indexedDbOk: true }));
          showToast('端末内バックアップから回路を復元しました');
        }
      });
    } else {
      mirrorToIdb(
        circuitsRef.current,
        trashRef.current,
        snapshotsRef.current,
        activeIdRef.current,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Synchronous flush on tab hide / close / pagehide (crucial for iOS Safari)
  useEffect(() => {
    const flushIfNeeded = () => {
      if (isDirtyRef.current) {
        flushActiveCircuit();
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushIfNeeded();
      }
    };

    window.addEventListener('pagehide', flushIfNeeded);
    window.addEventListener('beforeunload', flushIfNeeded);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('pagehide', flushIfNeeded);
      window.removeEventListener('beforeunload', flushIfNeeded);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (autosaveTimerRef.current !== null) {
        window.clearTimeout(autosaveTimerRef.current);
      }
    };
  }, [flushActiveCircuit]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  const commitState = useCallback(
    (next: CircuitState) => {
      setPast((prev) => [...prev.slice(-(MAX_HISTORY - 1)), present]);
      setFuture([]);
      setPresent(next);
      markDirtyAndScheduleAutosave(next);
    },
    [markDirtyAndScheduleAutosave, present],
  );

  const handleUndo = useCallback(() => {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    setPast((prev) => prev.slice(0, -1));
    setFuture((prev) => [present, ...prev]);
    setPresent(previous);
    setSelectedNodeIds(new Set());
    setSelectedWireIds(new Set());
    setSelectedGroupId(null);
    setPendingConnection(null);
    markDirtyAndScheduleAutosave(previous);
  }, [markDirtyAndScheduleAutosave, past, present]);

  const handleRedo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((prev) => prev.slice(1));
    setPast((prev) => [...prev, present]);
    setPresent(next);
    setSelectedNodeIds(new Set());
    setSelectedWireIds(new Set());
    setSelectedGroupId(null);
    setPendingConnection(null);
    markDirtyAndScheduleAutosave(next);
  }, [future, markDirtyAndScheduleAutosave, present]);

  const handleSaveCurrent = useCallback(() => {
    if (!activeDoc) return;
    const latestList = flushActiveCircuit({ forceWrite: true });
    const nextSnaps = pushCircuitSnapshot(
      snapshotsRef.current,
      activeDoc.id,
      presentRef.current.nodes,
      presentRef.current.wires,
      Date.now(),
      presentRef.current.groups,
    );
    snapshotsRef.current = nextSnaps;
    setSnapshots(nextSnaps);
    const res = persistWorkspace(
      latestList,
      trashRef.current,
      nextSnaps,
      activeDoc.id,
    );
    if (res.ok) {
      showToast('回路を保存し、復元ポイントを記録しました');
    }
  }, [activeDoc, flushActiveCircuit, persistWorkspace, showToast]);

  const handleFitView = useCallback(() => {
    const el = document.querySelector('[data-testid="circuit-canvas"]');
    const rect = el?.getBoundingClientRect();
    const width = rect?.width || window.innerWidth;
    const height = rect?.height || window.innerHeight - 112;

    if (present.nodes.length === 0 && (present.groups?.length ?? 0) === 0) {
      setViewport({ x: 40, y: 40, zoom: 1 });
      return;
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const n of present.nodes) {
      const def = getNodeDefinition(n);
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + def.width);
      maxY = Math.max(maxY, n.y + def.height);
    }
    for (const g of present.groups ?? []) {
      minX = Math.min(minX, g.x);
      minY = Math.min(minY, g.y);
      maxX = Math.max(maxX, g.x + g.width);
      maxY = Math.max(maxY, g.y + g.height);
    }

    const contentW = Math.max(120, maxX - minX);
    const contentH = Math.max(100, maxY - minY);
    const pad = 72;
    const zoom = Math.min(
      1.25,
      Math.max(0.4, Math.min((width - pad) / contentW, (height - pad) / contentH)),
    );
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;

    setViewport({
      zoom,
      x: width / 2 - cx * zoom,
      y: height / 2 - cy * zoom,
    });
  }, [present.groups, present.nodes]);

  // Fit starter view on initial mount
  useEffect(() => {
    handleFitView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAddGateAtViewportCenter = useCallback(
    (type: GateType) => {
      const el = document.querySelector('[data-testid="circuit-canvas"]');
      const rect = el?.getBoundingClientRect();
      const width = rect?.width || window.innerWidth;
      const height = rect?.height || window.innerHeight - 112;

      const baseCenterX = (width / 2 - viewport.x) / viewport.zoom;
      const baseCenterY = (height / 2 - viewport.y) / viewport.zoom;

      // Subtle ergonomic horizontal bias so INPUT -> Gate -> OUTPUT tap flow separates naturally
      const roleBiasX =
        type === 'INPUT' ? -140 : type === 'OUTPUT' ? 140 : 0;

      const def = GATE_DEFINITIONS[type];
      let candidateX = baseCenterX + roleBiasX;
      let candidateY = baseCenterY;

      const overlapsAny = (cx: number, cy: number) => {
        const left = cx - def.width / 2 - 16;
        const right = cx + def.width / 2 + 16;
        const top = cy - def.height / 2 - 14;
        const bottom = cy + def.height / 2 + 14;
        return present.nodes.some((n) => {
          const nDef = getNodeDefinition(n);
          return (
            left < n.x + nDef.width &&
            right > n.x &&
            top < n.y + nDef.height &&
            bottom > n.y
          );
        });
      };

      // Step downward or outward until a non-overlapping slot is found
      let attempts = 0;
      while (overlapsAny(candidateX, candidateY) && attempts < 24) {
        attempts += 1;
        const row = attempts % 4;
        const col = Math.floor(attempts / 4);
        candidateX = baseCenterX + roleBiasX + col * 140;
        candidateY = baseCenterY + (row === 0 ? 0 : row % 2 === 1 ? Math.ceil(row / 2) * 80 : -Math.ceil(row / 2) * 80);
      }

      const newNode = createNode(type, candidateX, candidateY, settings.snapToGrid);
      commitState({
        nodes: [...present.nodes, newNode],
        wires: present.wires,
        ...(present.groups ? { groups: present.groups } : {}),
      });
      setSelectedNodeIds(new Set([newNode.id]));
      setSelectedWireIds(new Set());
      setSelectedGroupId(null);
    },
    [commitState, present.groups, present.nodes, present.wires, settings.snapToGrid, viewport],
  );

  const handleDropGateAt = useCallback(
    (type: GateType, worldX: number, worldY: number) => {
      const newNode = createNode(type, worldX, worldY, settings.snapToGrid);
      commitState({
        nodes: [...present.nodes, newNode],
        wires: present.wires,
        ...(present.groups ? { groups: present.groups } : {}),
      });
      setSelectedNodeIds(new Set([newNode.id]));
      setSelectedWireIds(new Set());
      setSelectedGroupId(null);
      setInspectorDismissed(false);
      setDraggingPaletteGate(null);
    },
    [commitState, present.groups, present.nodes, present.wires, settings.snapToGrid],
  );

  const handlePointerDropGate = useCallback(
    (type: GateType, clientX: number, clientY: number) => {
      const el = document.querySelector('[data-testid="circuit-canvas"]');
      const rect = el?.getBoundingClientRect();
      if (!rect) return;
      const worldX = (clientX - rect.left - viewport.x) / viewport.zoom;
      const worldY = (clientY - rect.top - viewport.y) / viewport.zoom;
      handleDropGateAt(type, worldX, worldY);
    },
    [handleDropGateAt, viewport],
  );

  const handleToggleInput = useCallback(
    (nodeId: string) => {
      const nextNodes = present.nodes.map((n) =>
        n.id === nodeId && n.type === 'INPUT'
          ? { ...n, value: (n.value === 1 ? 0 : 1) as 0 | 1 }
          : n,
      );
      commitState({
        nodes: nextNodes,
        wires: present.wires,
        ...(present.groups ? { groups: present.groups } : {}),
      });
    },
    [commitState, present.groups, present.nodes, present.wires],
  );

  const handleUpdateNodeLabel = useCallback(
    (nodeId: string, label: string) => {
      const nextNodes = present.nodes.map((n) =>
        n.id === nodeId ? { ...n, label } : n,
      );
      commitState({
        nodes: nextNodes,
        wires: present.wires,
        ...(present.groups ? { groups: present.groups } : {}),
      });
    },
    [commitState, present.groups, present.nodes, present.wires],
  );

  const handleUpdateCustomMeta = useCallback(
    (nodeId: string, patch: { title?: string; memo?: string }) => {
      const nextNodes = present.nodes.map((n) => {
        if (n.id !== nodeId || n.type !== 'CUSTOM' || !n.custom) return n;
        return {
          ...n,
          custom: {
            ...n.custom,
            ...(patch.title !== undefined ? { title: patch.title } : {}),
            ...(patch.memo !== undefined ? { memo: patch.memo } : {}),
          },
        };
      });
      commitState({
        nodes: nextNodes,
        wires: present.wires,
        ...(present.groups ? { groups: present.groups } : {}),
      });
    },
    [commitState, present.groups, present.nodes, present.wires],
  );

  const handleCreateStarterAndCircuit = useCallback(() => {
    const inA = createNode('INPUT', 120, 140, settings.snapToGrid, 'A');
    const inB = createNode('INPUT', 120, 260, settings.snapToGrid, 'B');
    const andGate = createNode('AND', 320, 200, settings.snapToGrid);
    const outY = createNode('OUTPUT', 520, 200, settings.snapToGrid, '結果');

    inA.value = 1;
    inB.value = 0;

    commitState({
      nodes: [inA, inB, andGate, outY],
      wires: [
        {
          id: generateId('wire'),
          fromNodeId: inA.id,
          fromPortId: 'out0',
          toNodeId: andGate.id,
          toPortId: 'in0',
        },
        {
          id: generateId('wire'),
          fromNodeId: inB.id,
          fromPortId: 'out0',
          toNodeId: andGate.id,
          toPortId: 'in1',
        },
        {
          id: generateId('wire'),
          fromNodeId: andGate.id,
          fromPortId: 'out0',
          toNodeId: outY.id,
          toPortId: 'in0',
        },
      ],
    });
    setSelectedNodeIds(new Set([andGate.id]));
    setInspectorDismissed(false);
    window.setTimeout(() => handleFitView(), 20);
  }, [commitState, handleFitView, settings.snapToGrid]);

  // Move preview updates present directly without pushing undo history until pointer up
  const preDragSnapshotRef = useRef<CircuitState | null>(null);
  const handleMoveNodesPreview = useCallback(
    (updates: Map<string, { x: number; y: number }>) => {
      if (!preDragSnapshotRef.current) {
        preDragSnapshotRef.current = present;
      }
      setPresent((prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) => {
          const pos = updates.get(n.id);
          return pos ? { ...n, x: pos.x, y: pos.y } : n;
        }),
      }));
    },
    [present],
  );

  const handleMoveNodesCommit = useCallback(
    (updates: Map<string, { x: number; y: number }>) => {
      const base = preDragSnapshotRef.current ?? present;
      preDragSnapshotRef.current = null;

      const movedNodes = base.nodes.map((n) => {
        const pos = updates.get(n.id);
        return pos ? { ...n, x: pos.x, y: pos.y } : n;
      });
      const nextState: CircuitState = {
        nodes: movedNodes,
        wires: base.wires,
        ...(base.groups ? { groups: base.groups } : {}),
      };
      setPast((prev) => [...prev.slice(-(MAX_HISTORY - 1)), base]);
      setFuture([]);
      setPresent(nextState);
      markDirtyAndScheduleAutosave(nextState);
    },
    [markDirtyAndScheduleAutosave, present],
  );

  const handleMoveGroupPreview = useCallback(
    (
      groupId: string,
      nextPos: { x: number; y: number },
      nodeUpdates: Map<string, { x: number; y: number }>,
    ) => {
      if (!preDragSnapshotRef.current) {
        preDragSnapshotRef.current = present;
      }
      setPresent((prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) => {
          const pos = nodeUpdates.get(n.id);
          return pos ? { ...n, x: pos.x, y: pos.y } : n;
        }),
        groups: (prev.groups ?? []).map((g) =>
          g.id === groupId ? { ...g, x: nextPos.x, y: nextPos.y } : g,
        ),
      }));
    },
    [present],
  );

  const handleMoveGroupCommit = useCallback(
    (
      groupId: string,
      nextPos: { x: number; y: number },
      nodeUpdates: Map<string, { x: number; y: number }>,
    ) => {
      const base = preDragSnapshotRef.current ?? present;
      preDragSnapshotRef.current = null;

      const nextState: CircuitState = {
        nodes: base.nodes.map((n) => {
          const pos = nodeUpdates.get(n.id);
          return pos ? { ...n, x: pos.x, y: pos.y } : n;
        }),
        wires: base.wires,
        groups: (base.groups ?? []).map((g) =>
          g.id === groupId ? { ...g, x: nextPos.x, y: nextPos.y } : g,
        ),
      };
      setPast((prev) => [...prev.slice(-(MAX_HISTORY - 1)), base]);
      setFuture([]);
      setPresent(nextState);
      markDirtyAndScheduleAutosave(nextState);
    },
    [markDirtyAndScheduleAutosave, present],
  );

  const handleResizeGroupPreview = useCallback(
    (groupId: string, nextSize: { width: number; height: number }) => {
      if (!preDragSnapshotRef.current) {
        preDragSnapshotRef.current = present;
      }
      setPresent((prev) => ({
        ...prev,
        groups: (prev.groups ?? []).map((g) =>
          g.id === groupId
            ? { ...g, width: nextSize.width, height: nextSize.height }
            : g,
        ),
      }));
    },
    [present],
  );

  const handleResizeGroupCommit = useCallback(
    (groupId: string, nextSize: { width: number; height: number }) => {
      const base = preDragSnapshotRef.current ?? present;
      preDragSnapshotRef.current = null;

      const nextState: CircuitState = {
        nodes: base.nodes,
        wires: base.wires,
        groups: (base.groups ?? []).map((g) =>
          g.id === groupId
            ? { ...g, width: nextSize.width, height: nextSize.height }
            : g,
        ),
      };
      setPast((prev) => [...prev.slice(-(MAX_HISTORY - 1)), base]);
      setFuture([]);
      setPresent(nextState);
      markDirtyAndScheduleAutosave(nextState);
    },
    [markDirtyAndScheduleAutosave, present],
  );

  const handleCreateGroupFromNodes = useCallback(
    (overrideNodeIds?: Set<string>) => {
      const targetIds = overrideNodeIds ?? selectedNodeIds;
      const group = createGroupForNodes(present.nodes, targetIds, {
        snap: settings.snapToGrid,
      });
      if (!group) return;
      commitState({
        nodes: present.nodes,
        wires: present.wires,
        groups: [...(present.groups ?? []), group],
      });
      setSelectedNodeIds(new Set());
      setSelectedWireIds(new Set());
      setSelectedGroupId(group.id);
      setInspectorDismissed(false);
      showToast('メモ枠で囲みました');
    },
    [commitState, present.groups, present.nodes, present.wires, selectedNodeIds, settings.snapToGrid, showToast],
  );

  const handleAddEmptyGroupAt = useCallback(
    (worldX: number, worldY: number) => {
      const group = createEmptyGroupAt(worldX, worldY, settings.snapToGrid);
      commitState({
        nodes: present.nodes,
        wires: present.wires,
        groups: [...(present.groups ?? []), group],
      });
      setSelectedNodeIds(new Set());
      setSelectedWireIds(new Set());
      setSelectedGroupId(group.id);
      setInspectorDismissed(false);
      showToast('メモ枠を追加しました');
    },
    [commitState, present.groups, present.nodes, present.wires, settings.snapToGrid, showToast],
  );

  const handleUpdateGroup = useCallback(
    (
      groupId: string,
      patch: Partial<Pick<CircuitGroup, 'title' | 'memo' | 'color'>>,
    ) => {
      const nextGroups = (present.groups ?? []).map((g) =>
        g.id === groupId ? { ...g, ...patch } : g,
      );
      commitState({
        nodes: present.nodes,
        wires: present.wires,
        groups: nextGroups,
      });
    },
    [commitState, present.groups, present.nodes, present.wires],
  );

  const handleFitGroupToNodes = useCallback(
    (groupId: string) => {
      const target = (present.groups ?? []).find((g) => g.id === groupId);
      if (!target) return;
      const fitted = fitGroupToNodes(target, present.nodes, settings.snapToGrid);
      commitState({
        nodes: present.nodes,
        wires: present.wires,
        groups: (present.groups ?? []).map((g) => (g.id === groupId ? fitted : g)),
      });
      showToast('枠サイズを中の部品に合わせました');
    },
    [commitState, present.groups, present.nodes, present.wires, settings.snapToGrid, showToast],
  );

  const handleDeleteGroupOnly = useCallback(
    (groupId: string) => {
      const next = deleteNodesAndWires(
        present,
        new Set(),
        new Set(),
        new Set([groupId]),
      );
      commitState(next);
      if (selectedGroupId === groupId) {
        setSelectedGroupId(null);
      }
      showToast('メモ枠を削除しました（部品は残っています）');
    },
    [commitState, present, selectedGroupId, showToast],
  );

  const handleBundleNodes = useCallback(
    (
      targetIds: Set<string>,
      options?: { title?: string; memo?: string },
    ) => {
      const res = bundleNodesIntoCustomBlock(present, targetIds, {
        ...options,
        snap: settings.snapToGrid,
      });
      if (!res.ok) {
        showToast(res.error);
        return;
      }
      commitState(res.state);
      setSelectedNodeIds(new Set([res.customNode.id]));
      setSelectedWireIds(new Set());
      setSelectedGroupId(null);
      setInspectorDismissed(false);
      showToast('選択した部品を1ブロックにまとめました');
    },
    [commitState, present, settings.snapToGrid, showToast],
  );

  const handleBundleGroup = useCallback(
    (groupId: string) => {
      const group = (present.groups ?? []).find((g) => g.id === groupId);
      if (!group) return;
      const inside = getNodesInsideGroup(group, present.nodes);
      if (inside.length === 0) {
        showToast('枠の中に部品がありません');
        return;
      }
      handleBundleNodes(new Set(inside.map((n) => n.id)), {
        title: group.title,
        memo: group.memo,
      });
    },
    [handleBundleNodes, present.groups, present.nodes, showToast],
  );

  const handleUnpackCustom = useCallback(
    (customNodeId: string) => {
      const res = unpackCustomBlock(present, customNodeId, settings.snapToGrid);
      if (!res.ok) {
        showToast(res.error);
        return;
      }
      commitState(res.state);
      setSelectedNodeIds(new Set(res.unpackedNodeIds));
      setSelectedWireIds(new Set());
      setSelectedGroupId(null);
      showToast('元の部品に展開しました');
    },
    [commitState, present, settings.snapToGrid, showToast],
  );

  const handleConnectPorts = useCallback(
    (portA: PortRef, portB: PortRef) => {
      const res = connectPorts(present, portA, portB);
      if (!res.added) {
        if (res.error) showToast(res.error);
        return;
      }
      commitState(res.state);
    },
    [commitState, present, showToast],
  );

  const handleRewirePorts = useCallback(
    (replacingWireId: string, anchorPort: PortRef, newPort: PortRef) => {
      const res = rewireConnection(present, replacingWireId, anchorPort, newPort);
      if (!res.rewired) {
        if (res.error) showToast(res.error);
        return;
      }
      commitState(res.state);
      setSelectedWireIds(new Set([replacingWireId]));
      showToast('配線をつなぎかえました');
    },
    [commitState, present, showToast],
  );

  const handleCopySelection = useCallback(
    (overrideNodeIds?: Set<string>) => {
      const targetIds = overrideNodeIds ?? selectedNodeIds;
      const clip = copySelectionToClipboard(present, targetIds);
      if (!clip) return;
      setClipboard(clip);
      showToast(`${clip.nodes.length}個の部品をコピーしました`);
    },
    [present, selectedNodeIds, showToast],
  );

  const handlePaste = useCallback(
    (targetCenter?: { x: number; y: number }) => {
      if (!clipboard) return;
      const res = pasteFromClipboard(
        present,
        clipboard,
        settings.snapToGrid,
        targetCenter,
      );
      setClipboard(res.nextClipboard);
      commitState(res.nextState);
      setSelectedNodeIds(new Set(res.pastedNodeIds));
      setSelectedWireIds(new Set());
      setSelectedGroupId(null);
    },
    [clipboard, commitState, present, settings.snapToGrid],
  );

  const handleDuplicateSelection = useCallback(
    (overrideNodeIds?: Set<string>) => {
      const targetIds = overrideNodeIds ?? selectedNodeIds;
      const clip = copySelectionToClipboard(present, targetIds);
      if (!clip) return;
      const res = pasteFromClipboard(present, clip, settings.snapToGrid);
      commitState(res.nextState);
      setSelectedNodeIds(new Set(res.pastedNodeIds));
      setSelectedWireIds(new Set());
      setSelectedGroupId(null);
    },
    [commitState, present, selectedNodeIds, settings.snapToGrid],
  );

  const handleDeleteSelection = useCallback(
    (nodeIds?: Set<string>, wireIds?: Set<string>, groupIds?: Set<string>) => {
      const nSet = nodeIds ?? selectedNodeIds;
      const wSet = wireIds ?? selectedWireIds;
      const gSet =
        groupIds ?? (selectedGroupId ? new Set([selectedGroupId]) : new Set<string>());
      if (nSet.size === 0 && wSet.size === 0 && gSet.size === 0) return;
      const next = deleteNodesAndWires(present, nSet, wSet, gSet);
      commitState(next);
      setSelectedNodeIds(new Set());
      setSelectedWireIds(new Set());
      setSelectedGroupId(null);
    },
    [commitState, present, selectedGroupId, selectedNodeIds, selectedWireIds],
  );

  // Keyboard shortcuts for desktop users
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSaveCurrent();
      } else if (mod && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        handleCopySelection();
      } else if (mod && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        handlePaste();
      } else if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleDuplicateSelection();
      } else if (mod && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setSelectedNodeIds(new Set(present.nodes.map((n) => n.id)));
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (
          selectedNodeIds.size > 0 ||
          selectedWireIds.size > 0 ||
          selectedGroupId !== null
        ) {
          e.preventDefault();
          handleDeleteSelection();
        }
      } else if (e.key === 'Escape') {
        setPendingConnection(null);
        setSelectedNodeIds(new Set());
        setSelectedWireIds(new Set());
        setSelectedGroupId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    handleCopySelection,
    handleDeleteSelection,
    handleDuplicateSelection,
    handlePaste,
    handleRedo,
    handleSaveCurrent,
    handleUndo,
    present.nodes,
    selectedGroupId,
    selectedNodeIds.size,
    selectedWireIds.size,
  ]);

  // Circuit document actions (always flush pending edits first so nothing is lost)
  const switchToCircuit = useCallback(
    (doc: CircuitDocument) => {
      activeIdRef.current = doc.id;
      setActiveId(doc.id);
      prevSimValuesRef.current = {};
      const nextState: CircuitState = {
        nodes: doc.nodes,
        wires: doc.wires,
        ...(doc.groups && doc.groups.length > 0 ? { groups: doc.groups } : {}),
      };
      presentRef.current = nextState;
      setPresent(nextState);
      setPast([]);
      setFuture([]);
      setSelectedNodeIds(new Set());
      setSelectedWireIds(new Set());
      setSelectedGroupId(null);
      setPendingConnection(null);
      isDirtyRef.current = false;
      clearActiveDraft();
      saveActiveCircuitId(doc.id);
      setSaveStatus(storageHealth.localStorageOk ? 'saved' : 'error');
      window.setTimeout(() => handleFitView(), 0);
    },
    [handleFitView, storageHealth.localStorageOk],
  );

  const handleCreateNewCircuit = () => {
    const latestList = flushActiveCircuit();
    const newDoc: CircuitDocument = {
      id: generateId('circuit'),
      name: `無題の回路 ${latestList.length + 1}`,
      updatedAt: Date.now(),
      nodes: [],
      wires: [],
    };
    const nextList = [newDoc, ...latestList];
    circuitsRef.current = nextList;
    setCircuits(nextList);
    switchToCircuit(newDoc);
    persistWorkspace(nextList, trashRef.current, snapshotsRef.current, newDoc.id);
  };

  const handleSaveAsNew = (name: string) => {
    const latestList = flushActiveCircuit();
    const newDoc: CircuitDocument = {
      id: generateId('circuit'),
      name,
      updatedAt: Date.now(),
      nodes: presentRef.current.nodes.map((n) => cloneNode(n)),
      wires: presentRef.current.wires.map((w) => ({ ...w })),
      ...(presentRef.current.groups && presentRef.current.groups.length > 0
        ? { groups: presentRef.current.groups.map((g) => ({ ...g })) }
        : {}),
    };
    const nextList = [newDoc, ...latestList];
    circuitsRef.current = nextList;
    setCircuits(nextList);
    activeIdRef.current = newDoc.id;
    setActiveId(newDoc.id);
    isDirtyRef.current = false;
    clearActiveDraft();
    const res = persistWorkspace(
      nextList,
      trashRef.current,
      snapshotsRef.current,
      newDoc.id,
    );
    if (res.ok) {
      showToast(`「${name}」として保存しました`);
    }
  };

  const handleRenameActive = (name: string) => {
    if (!activeDoc) return;
    const latestList = flushActiveCircuit();
    const nextList = latestList.map((c) =>
      c.id === activeDoc.id ? { ...c, name, updatedAt: Date.now() } : c,
    );
    circuitsRef.current = nextList;
    setCircuits(nextList);
    const res = persistWorkspace(
      nextList,
      trashRef.current,
      snapshotsRef.current,
      activeDoc.id,
    );
    if (res.ok) {
      showToast('回路名を更新しました');
    }
  };

  const handleLoadCircuit = (id: string) => {
    if (id === activeIdRef.current) return;
    const latestList = flushActiveCircuit();
    const found = latestList.find((c) => c.id === id);
    if (found) {
      switchToCircuit(found);
      persistWorkspace(latestList, trashRef.current, snapshotsRef.current, found.id);
    }
  };

  const handleDuplicateCircuit = (id: string) => {
    const latestList = flushActiveCircuit();
    const target = latestList.find((c) => c.id === id);
    if (!target) return;
    const copyDoc: CircuitDocument = {
      id: generateId('circuit'),
      name: `${target.name} (複製)`,
      updatedAt: Date.now(),
      nodes: target.nodes.map((n) => cloneNode(n)),
      wires: target.wires.map((w) => ({ ...w })),
      ...(target.groups && target.groups.length > 0
        ? { groups: target.groups.map((g) => ({ ...g })) }
        : {}),
    };
    const nextList = [copyDoc, ...latestList];
    circuitsRef.current = nextList;
    setCircuits(nextList);
    const res = persistWorkspace(
      nextList,
      trashRef.current,
      snapshotsRef.current,
      activeIdRef.current,
    );
    if (res.ok) {
      showToast('回路を複製しました');
    }
  };

  const handleRestoreFromTrash = useCallback(
    (id: string) => {
      const latestList = flushActiveCircuit();
      const res = restoreCircuitFromTrash(latestList, trashRef.current, id);
      if (!res.restored) return;
      circuitsRef.current = res.nextCircuits;
      trashRef.current = res.nextTrash;
      setCircuits(res.nextCircuits);
      setTrash(res.nextTrash);
      switchToCircuit(res.restored);
      persistWorkspace(
        res.nextCircuits,
        res.nextTrash,
        snapshotsRef.current,
        res.restored.id,
      );
      showToast(`「${res.restored.name}」を復元しました`);
    },
    [flushActiveCircuit, persistWorkspace, showToast, switchToCircuit],
  );

  const handlePurgeFromTrash = (id: string) => {
    const nextTrash = trashRef.current.filter((t) => t.circuit.id !== id);
    trashRef.current = nextTrash;
    setTrash(nextTrash);
    persistWorkspace(
      circuitsRef.current,
      nextTrash,
      snapshotsRef.current,
      activeIdRef.current,
    );
    showToast('ゴミ箱から完全に削除しました');
  };

  const handleDeleteCircuit = (id: string) => {
    const latestList = flushActiveCircuit();
    if (latestList.length <= 1) return;
    const moved = moveCircuitToTrash(latestList, trashRef.current, id);
    if (!moved.removed) return;

    circuitsRef.current = moved.nextCircuits;
    trashRef.current = moved.nextTrash;
    setCircuits(moved.nextCircuits);
    setTrash(moved.nextTrash);

    let nextActive = activeIdRef.current;
    if (id === activeIdRef.current && moved.nextCircuits[0]) {
      switchToCircuit(moved.nextCircuits[0]);
      nextActive = moved.nextCircuits[0].id;
    }

    persistWorkspace(
      moved.nextCircuits,
      moved.nextTrash,
      snapshotsRef.current,
      nextActive,
    );
    const deletedId = moved.removed.id;
    showToast(`「${moved.removed.name}」をゴミ箱へ移動しました`, {
      label: '元に戻す',
      onClick: () => handleRestoreFromTrash(deletedId),
    });
  };

  const handleSaveCheckpoint = () => {
    if (!activeDoc) return;
    const latestList = flushActiveCircuit({ forceWrite: true });
    const nextSnaps = pushCircuitSnapshot(
      snapshotsRef.current,
      activeDoc.id,
      presentRef.current.nodes,
      presentRef.current.wires,
      Date.now(),
      presentRef.current.groups,
    );
    snapshotsRef.current = nextSnaps;
    setSnapshots(nextSnaps);
    const res = persistWorkspace(
      latestList,
      trashRef.current,
      nextSnaps,
      activeDoc.id,
    );
    if (res.ok) {
      showToast('復元ポイントを記録しました');
    }
  };

  const handleRestoreSnapshot = (snapshotId: string) => {
    if (!activeDoc) return;
    const list = snapshotsRef.current[activeDoc.id] ?? [];
    const target = list.find((s) => s.id === snapshotId);
    if (!target) return;
    commitState({
      nodes: target.nodes.map((n) => cloneNode(n)),
      wires: target.wires.map((w) => ({ ...w })),
      ...(target.groups && target.groups.length > 0
        ? { groups: target.groups.map((g) => ({ ...g })) }
        : {}),
    });
    setSelectedGroupId(null);
    showToast('復元ポイントの状態へ戻しました');
  };

  const downloadJsonFile = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = (id: string) => {
    const latestList = flushActiveCircuit();
    const target = latestList.find((c) => c.id === id);
    if (!target) return;
    const json = serializeCircuitJson(target);
    downloadJsonFile(`${target.name.replace(/\s+/g, '_')}.json`, json);
    showToast('JSONをダウンロードしました');
  };

  const handleExportAllJson = () => {
    const latestList = flushActiveCircuit();
    const json = serializeAllCircuitsJson(latestList);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadJsonFile(`logigrid_backup_${stamp}.json`, json);
    showToast(`全${latestList.length}件のバックアップを書き出しました`);
  };

  const handleImportJson = (jsonText: string) => {
    const parsed = parseCircuitJson(jsonText);
    if (!parsed.ok) {
      return { ok: false, error: parsed.error };
    }
    const latestList = flushActiveCircuit();

    if (parsed.kind === 'bundle') {
      const existingIds = new Set(latestList.map((c) => c.id));
      const importedDocs: CircuitDocument[] = parsed.circuits.map((c) => ({
        ...c,
        id: existingIds.has(c.id) ? generateId('circuit') : c.id,
        updatedAt: Date.now(),
      }));
      const nextList = [...importedDocs, ...latestList];
      circuitsRef.current = nextList;
      setCircuits(nextList);
      switchToCircuit(importedDocs[0]);
      persistWorkspace(
        nextList,
        trashRef.current,
        snapshotsRef.current,
        importedDocs[0].id,
      );
      return { ok: true, count: importedDocs.length };
    }

    const importedDoc: CircuitDocument = {
      id: generateId('circuit'),
      name: parsed.name,
      updatedAt: Date.now(),
      nodes: parsed.state.nodes,
      wires: parsed.state.wires,
      ...(parsed.state.groups && parsed.state.groups.length > 0
        ? { groups: parsed.state.groups }
        : {}),
    };
    const nextList = [importedDoc, ...latestList];
    circuitsRef.current = nextList;
    setCircuits(nextList);
    switchToCircuit(importedDoc);
    persistWorkspace(
      nextList,
      trashRef.current,
      snapshotsRef.current,
      importedDoc.id,
    );
    return { ok: true, count: 1 };
  };

  const handleRestoreSamples = () => {
    const latestList = flushActiveCircuit();
    const samples = createStarterCircuits();
    const existingIds = new Set(latestList.map((c) => c.id));
    const missing = samples.filter((s) => !existingIds.has(s.id));
    if (missing.length > 0) {
      const nextList = [...latestList, ...missing];
      circuitsRef.current = nextList;
      setCircuits(nextList);
      persistWorkspace(
        nextList,
        trashRef.current,
        snapshotsRef.current,
        activeIdRef.current,
      );
      showToast(`${missing.length}件のサンプル回路を追加しました`);
    } else {
      const freshCopy: CircuitDocument = {
        ...samples[0],
        id: generateId('circuit'),
        name: `${samples[0].name} (サンプル)`,
        updatedAt: Date.now(),
      };
      const nextList = [freshCopy, ...latestList];
      circuitsRef.current = nextList;
      setCircuits(nextList);
      switchToCircuit(freshCopy);
      persistWorkspace(
        nextList,
        trashRef.current,
        snapshotsRef.current,
        freshCopy.id,
      );
    }
  };

  const singleSelectedNode = useMemo(() => {
    if (selectedNodeIds.size !== 1 || inspectorDismissed) return null;
    const onlyId = Array.from(selectedNodeIds)[0];
    return present.nodes.find((n) => n.id === onlyId) ?? null;
  }, [inspectorDismissed, present.nodes, selectedNodeIds]);

  const selectedGroup = useMemo(() => {
    if (!selectedGroupId || singleSelectedNode || inspectorDismissed) return null;
    return (present.groups ?? []).find((g) => g.id === selectedGroupId) ?? null;
  }, [inspectorDismissed, present.groups, selectedGroupId, singleSelectedNode]);

  const selectedGroupInsideCount = useMemo(() => {
    if (!selectedGroup) return 0;
    return getNodesInsideGroup(selectedGroup, present.nodes).length;
  }, [present.nodes, selectedGroup]);

  return (
    <div className="h-[100dvh] w-screen flex flex-col overflow-hidden bg-[#0B0E14] text-[#E6EDF3]">
      <TopBar
        circuitName={activeDoc?.name ?? '無題の回路'}
        saveStatus={saveStatus}
        saveError={storageHealth.errorMessage}
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onSave={handleSaveCurrent}
        onOpenCircuits={() => {
          flushActiveCircuit();
          setIsCircuitsOpen(true);
        }}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      <main className="relative flex-1 flex flex-col overflow-hidden">
        <SelectionToolbar
          selectedNodeCount={selectedNodeIds.size}
          selectedWireCount={selectedWireIds.size}
          selectedGroupId={selectedGroupId}
          isSingleCustomSelected={singleSelectedNode?.type === 'CUSTOM'}
          hasClipboard={clipboard !== null && clipboard.nodes.length > 0}
          onCopy={() => handleCopySelection()}
          onPaste={() => handlePaste()}
          onDuplicate={() => handleDuplicateSelection()}
          onDelete={() => handleDeleteSelection()}
          onGroupSelection={() => handleCreateGroupFromNodes()}
          onBundleSelection={() => handleBundleNodes(selectedNodeIds)}
          onUnpackSelectedCustom={() => {
            if (singleSelectedNode?.type === 'CUSTOM') {
              handleUnpackCustom(singleSelectedNode.id);
            }
          }}
          onBundleSelectedGroup={() => {
            if (selectedGroupId) handleBundleGroup(selectedGroupId);
          }}
          onDeleteSelectedGroup={() => {
            if (selectedGroupId) handleDeleteGroupOnly(selectedGroupId);
          }}
          onRewireStart={() => {
            const wireId = Array.from(selectedWireIds)[0];
            const wire = present.wires.find((w) => w.id === wireId);
            if (!wire) return;
            setPendingConnection({
              replacingWireId: wire.id,
              anchorPort: {
                nodeId: wire.toNodeId,
                portId: wire.toPortId,
                direction: 'in',
              },
            });
          }}
          onRewireEnd={() => {
            const wireId = Array.from(selectedWireIds)[0];
            const wire = present.wires.find((w) => w.id === wireId);
            if (!wire) return;
            setPendingConnection({
              replacingWireId: wire.id,
              anchorPort: {
                nodeId: wire.fromNodeId,
                portId: wire.fromPortId,
                direction: 'out',
              },
            });
          }}
          onClearSelection={() => {
            setSelectedNodeIds(new Set());
            setSelectedWireIds(new Set());
            setSelectedGroupId(null);
          }}
        />

        <CircuitCanvas
          nodes={present.nodes}
          wires={present.wires}
          groups={present.groups ?? []}
          simulation={simulation}
          viewport={viewport}
          mode={mode}
          snapToGrid={settings.snapToGrid}
          animateSignals={settings.animateSignals}
          showPortLabels={settings.showPortLabels}
          selectedNodeIds={selectedNodeIds}
          selectedWireIds={selectedWireIds}
          selectedGroupId={selectedGroupId}
          pendingConnection={pendingConnection}
          draggingPaletteGate={draggingPaletteGate}
          onViewportChange={setViewport}
          onModeChange={setMode}
          onSelectNodes={(nodeIds, wireIds) => {
            setSelectedNodeIds(nodeIds);
            setSelectedWireIds(wireIds ?? new Set());
            setSelectedGroupId(null);
            setInspectorDismissed(false);
          }}
          onSelectGroup={(groupId) => {
            setSelectedGroupId(groupId);
            if (groupId) {
              setSelectedNodeIds(new Set());
              setSelectedWireIds(new Set());
              setInspectorDismissed(false);
            }
          }}
          onToggleInput={handleToggleInput}
          onMoveNodesPreview={handleMoveNodesPreview}
          onMoveNodesCommit={handleMoveNodesCommit}
          onMoveGroupPreview={handleMoveGroupPreview}
          onMoveGroupCommit={handleMoveGroupCommit}
          onResizeGroupPreview={handleResizeGroupPreview}
          onResizeGroupCommit={handleResizeGroupCommit}
          onPendingConnectionChange={setPendingConnection}
          onConnectPorts={handleConnectPorts}
          onRewirePorts={handleRewirePorts}
          onDropGateAt={handleDropGateAt}
          onOpenContextMenu={setContextMenuTarget}
          onFitView={handleFitView}
          onDeleteWire={(wireId) =>
            handleDeleteSelection(new Set(), new Set([wireId]))
          }
          onCreateStarterAndCircuit={handleCreateStarterAndCircuit}
          onOpenHelp={() => setIsHelpOpen(true)}
        />

        {singleSelectedNode && (
          <GateInspector
            node={singleSelectedNode}
            value={simulation.nodeValues[singleSelectedNode.id] ?? 0}
            portValues={simulation.portValues[singleSelectedNode.id] ?? {}}
            onToggleInput={handleToggleInput}
            onUpdateLabel={handleUpdateNodeLabel}
            onUpdateCustomMeta={handleUpdateCustomMeta}
            onUnpackCustom={handleUnpackCustom}
            onDismiss={() => setInspectorDismissed(true)}
          />
        )}

        {selectedGroup && (
          <GroupInspector
            group={selectedGroup}
            insideNodeCount={selectedGroupInsideCount}
            onUpdateGroup={handleUpdateGroup}
            onFitToNodes={handleFitGroupToNodes}
            onBundleGroup={handleBundleGroup}
            onDeleteGroupOnly={handleDeleteGroupOnly}
            onDismiss={() => setInspectorDismissed(true)}
          />
        )}

        {/* Subtle non-intrusive feedback toast */}
        {toastState && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40 px-3.5 py-2 rounded-xl bg-[#19202D]/95 backdrop-blur-md border border-white/12 text-xs font-medium text-slate-100 shadow-lg flex items-center gap-3 whitespace-nowrap"
          >
            <span>{toastState.message}</span>
            {toastState.actionLabel && toastState.onAction && (
              <button
                type="button"
                onClick={() => {
                  const fn = toastState.onAction;
                  setToastState(null);
                  fn?.();
                }}
                className="px-2 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-semibold transition-colors"
              >
                {toastState.actionLabel}
              </button>
            )}
          </div>
        )}
      </main>

      <ComponentPalette
        onAddGate={(type) => {
          handleAddGateAtViewportCenter(type);
          setInspectorDismissed(false);
        }}
        onDragStartGate={setDraggingPaletteGate}
        onPointerDropGate={handlePointerDropGate}
      />

      <ContextMenu
        target={contextMenuTarget}
        hasClipboard={clipboard !== null && clipboard.nodes.length > 0}
        selectedNodeCount={selectedNodeIds.size}
        onClose={() => setContextMenuTarget(null)}
        onCopyNode={(nodeId) => {
          const targetSet = selectedNodeIds.has(nodeId)
            ? selectedNodeIds
            : new Set([nodeId]);
          handleCopySelection(targetSet);
        }}
        onDuplicateNode={(nodeId) => {
          const targetSet = selectedNodeIds.has(nodeId)
            ? selectedNodeIds
            : new Set([nodeId]);
          handleDuplicateSelection(targetSet);
        }}
        onDisconnectNode={(nodeId) => {
          const remainingWires = present.wires.filter(
            (w) => w.fromNodeId !== nodeId && w.toNodeId !== nodeId,
          );
          if (remainingWires.length !== present.wires.length) {
            commitState({
              nodes: present.nodes,
              wires: remainingWires,
              ...(present.groups ? { groups: present.groups } : {}),
            });
            showToast('配線を解除しました');
          }
        }}
        onDeleteNode={(nodeId) => {
          handleDeleteSelection(new Set([nodeId]), new Set(), new Set());
        }}
        onGroupFromNode={(nodeId) => {
          const targetSet = selectedNodeIds.has(nodeId)
            ? selectedNodeIds
            : new Set([nodeId]);
          handleCreateGroupFromNodes(targetSet);
        }}
        onBundleFromNode={(nodeId) => {
          const targetSet = selectedNodeIds.has(nodeId)
            ? selectedNodeIds
            : new Set([nodeId]);
          handleBundleNodes(targetSet);
        }}
        onUnpackNode={(nodeId) => handleUnpackCustom(nodeId)}
        onBundleGroup={(groupId) => handleBundleGroup(groupId)}
        onDeleteGroup={(groupId) => handleDeleteGroupOnly(groupId)}
        onAddGroupAt={(wx, wy) => handleAddEmptyGroupAt(wx, wy)}
        onDeleteWire={(wireId) => {
          handleDeleteSelection(new Set(), new Set([wireId]), new Set());
        }}
        onPasteAt={(wx, wy) => handlePaste({ x: wx, y: wy })}
        onSelectAll={() => {
          setSelectedNodeIds(new Set(present.nodes.map((n) => n.id)));
          setSelectedGroupId(null);
        }}
        onFitView={handleFitView}
      />

      <CircuitsModal
        key={`${activeId}-${isCircuitsOpen}`}
        isOpen={isCircuitsOpen}
        circuits={circuits}
        trash={trash}
        activeSnapshots={snapshots[activeId] ?? []}
        storageHealth={storageHealth}
        activeCircuitId={activeId}
        activeCircuitName={activeDoc?.name ?? '無題の回路'}
        onClose={() => setIsCircuitsOpen(false)}
        onRenameActive={handleRenameActive}
        onCreateNew={handleCreateNewCircuit}
        onSaveAsNew={handleSaveAsNew}
        onSaveCheckpoint={handleSaveCheckpoint}
        onRestoreSnapshot={handleRestoreSnapshot}
        onLoadCircuit={handleLoadCircuit}
        onDuplicateCircuit={handleDuplicateCircuit}
        onDeleteCircuit={handleDeleteCircuit}
        onRestoreFromTrash={handleRestoreFromTrash}
        onPurgeFromTrash={handlePurgeFromTrash}
        onExportJson={handleExportJson}
        onExportAllJson={handleExportAllJson}
        onImportJson={handleImportJson}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        settings={settings}
        onClose={() => setIsSettingsOpen(false)}
        onUpdateSettings={setSettings}
        onClearCanvas={() => {
          commitState({ nodes: [], wires: [] });
          setSelectedNodeIds(new Set());
          setSelectedWireIds(new Set());
          setSelectedGroupId(null);
          showToast('キャンバスをクリアしました');
        }}
        onRestoreSamples={handleRestoreSamples}
      />

      <HelpModal
        isOpen={isHelpOpen}
        onClose={() => setIsHelpOpen(false)}
      />
    </div>
  );
}
