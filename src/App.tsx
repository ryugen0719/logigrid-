import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { Check, Info } from 'lucide-react';
import SwipeToast from '@/components/SwipeToast';
import { AccountModal } from './components/AccountModal';
import {
  CircuitCanvas,
  type ContextMenuTarget,
  type InteractionMode,
} from './components/CircuitCanvas';
import { CircuitSearchModal } from './components/CircuitSearchModal';
import { CircuitsModal } from './components/CircuitsModal';
import { ComponentPalette } from './components/ComponentPalette';
import { ContextMenu } from './components/ContextMenu';
import { GateInspector } from './components/GateInspector';
import { GroupInspector } from './components/GroupInspector';
import { HelpModal } from './components/HelpModal';
import { HomeScreen } from './components/HomeScreen';
import { SelectionToolbar } from './components/SelectionToolbar';
import { SettingsModal } from './components/SettingsModal';
import { TopBar } from './components/TopBar';
import {
  auth,
  signInWithGoogleAccount,
  signOutAccount,
} from './firebase';
import type {
  AppSettings,
  CircuitDocument,
  CircuitGroup,
  CircuitState,
  ClipboardData,
  CloudSyncStatus,
  CloudUserProfile,
  CustomBlockLibraryItem,
  GateType,
  PendingConnection,
  PortRef,
  SaveStatus,
  SequentialStateMap,
  StorageHealth,
  TrashedCircuit,
  ViewportState,
} from './types/circuit';
import {
  alignSelectedNodes,
  bundleNodesIntoCustomBlock,
  cloneNode,
  connectPorts,
  copySelectionToClipboard,
  createEmptyGroupAt,
  createGroupForNodes,
  createNode,
  deleteNodesAndWires,
  dissolveRerouteNode,
  evaluateWirePoint,
  findWireNearPoint,
  fitGroupToNodes,
  generateId,
  getNodesInsideGroup,
  getPortWorldPosition,
  insertRerouteOnWire,
  instantiateCustomBlockNode,
  parseCircuitJson,
  pasteFromClipboard,
  replaceGateType,
  rewireConnection,
  serializeAllCircuitsJson,
  serializeCircuitJson,
  unpackCustomBlock,
  type NodeAlignment,
} from './utils/circuitOps';
import {
  deleteCloudCircuit,
  deleteCloudCustomBlock,
  ensureUserWorkspace,
  subscribeUserCircuits,
  subscribeUserCustomBlocks,
  upsertCloudCircuit,
  upsertCloudCustomBlock,
} from './utils/cloudSync';
import { GATE_DEFINITIONS, getNodeDefinition } from './utils/gates';
import { getCircuitPath, HOME_PATH, parseAppRoute } from './utils/routes';
import { simulateCircuit } from './utils/simulation';
import {
  clearActiveDraft,
  createStarterCircuits,
  loadActiveCircuitId,
  loadActiveDraft,
  loadCircuitsWithRecovery,
  loadCustomBlockLibrary,
  loadMainCircuitId,
  loadOpenedTimestamps,
  loadSettings,
  loadSnapshots,
  loadTrash,
  loadWorkspaceFromIndexedDb,
  mergeCloudAndLocalBlocks,
  mergeCloudAndLocalCircuits,
  moveCircuitToTrash,
  persistCircuits,
  pushCircuitSnapshot,
  reconcileDraftRecovery,
  restoreCircuitFromTrash,
  saveActiveCircuitId,
  saveActiveDraft,
  saveCustomBlockLibrary,
  saveMainCircuitId,
  saveOpenedTimestamps,
  saveSettings,
  saveSnapshots,
  saveTrash,
  syncWorkspaceToIndexedDb,
  type SnapshotMap,
} from './utils/storage';

import {
  buildStarterFingerprintMap,
  computeCircuitFingerprint,
  computeCustomBlockFingerprint,
  planCircuitUploads,
  planCustomBlockUploads,
  shouldUploadCircuit,
} from './utils/syncDiff';

const MAX_HISTORY = 60;
const AUTOSAVE_DELAY_MS = 500;
const CLOUD_SYNC_DEBOUNCE_MS = 4500;
const CLOCK_HZ_STEPS = [0.5, 1, 2, 4] as const;

interface BootstrapData {
  circuits: CircuitDocument[];
  activeId: string;
  initialView: 'home' | 'editor';
  initialPendingRouteId: string | null;
  initialUrlToReplace: string | null;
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

  try {
    const migrationKey = 'logigrid_starter_pack_v2';
    const alreadyInjected =
      typeof window !== 'undefined' &&
      window.localStorage?.getItem(migrationKey) === '1';

    if (!alreadyInjected) {
      const existingIds = new Set(circuits.map((c) => c.id));
      const trashedIds = new Set(trash.map((t) => t.circuit.id));
      const missingStarters = createStarterCircuits().filter(
        (s) => !existingIds.has(s.id) && !trashedIds.has(s.id),
      );
      if (missingStarters.length > 0) {
        circuits = [...circuits, ...missingStarters];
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

  let activeId =
    (reconciled.restoredDraftCircuitId &&
      circuits.some((c) => c.id === reconciled.restoredDraftCircuitId) &&
      reconciled.restoredDraftCircuitId) ||
    (lastId && circuits.some((c) => c.id === lastId) ? lastId : circuits[0]?.id ?? '');

  let initialView: 'home' | 'editor' = 'home';
  let initialPendingRouteId: string | null = null;
  let initialUrlToReplace: string | null = null;

  if (typeof window !== 'undefined') {
    const initialRoute = parseAppRoute(window.location.pathname);
    if (initialRoute.kind === 'new') {
      const userCount = circuits.filter((c) => !c.id.startsWith('sample_')).length;
      const newDoc: CircuitDocument = {
        id: generateId('circuit'),
        name: `無題の回路 ${userCount + 1}`,
        updatedAt: Date.now(),
        nodes: [],
        wires: [],
      };
      circuits = [newDoc, ...circuits];
      const res = persistCircuits(circuits);
      initialWriteOk = res.ok;
      initialWriteError = res.error;
      saveActiveCircuitId(newDoc.id);
      activeId = newDoc.id;
      initialView = 'editor';
      initialUrlToReplace = getCircuitPath(newDoc.id);
    } else if (
      initialRoute.kind === 'sample' ||
      initialRoute.kind === 'project'
    ) {
      const matched = circuits.find((c) => c.id === initialRoute.circuitId);
      if (matched) {
        activeId = matched.id;
        saveActiveCircuitId(matched.id);
        initialView = 'editor';
        const canonical = getCircuitPath(matched.id);
        if (window.location.pathname !== canonical) {
          initialUrlToReplace = canonical;
        }
      } else {
        // Keep target ID pending until Firebase cloud sync resolves
        initialPendingRouteId = initialRoute.circuitId;
        initialView = 'home';
      }
    }
  }

  return {
    circuits,
    activeId,
    initialView,
    initialPendingRouteId,
    initialUrlToReplace,
    trash,
    snapshots: loadSnapshots(),
    recoveredFromBackup: recovery.recoveredFromBackup,
    restoredDraft: Boolean(reconciled.restoredDraftCircuitId),
    usedStartersOnly:
      recovery.usedStartersOnly && !reconciled.restoredDraftCircuitId,
    initialWriteOk,
    initialWriteError,
  };
}

/**
 * On smartphone viewports (< 768px), keep the floating inspector dismissed when
 * selecting or placing a gate so it never obstructs the canvas. Users can still
 * open it explicitly via the toolbar "編集" button or context menu.
 */
function shouldAutoDismissInspector(nodeType?: GateType): boolean {
  if (typeof window !== 'undefined' && window.innerWidth < 768) {
    return true;
  }
  return nodeType === 'INPUT' || nodeType === 'REROUTE';
}

export default function App() {
  const bootstrapRef = useRef<BootstrapData | null>(null);
  if (!bootstrapRef.current) {
    bootstrapRef.current = createInitialWorkspace();
  }
  const boot = bootstrapRef.current;

  const [circuits, setCircuits] = useState<CircuitDocument[]>(boot.circuits);
  const [activeId, setActiveId] = useState<string>(boot.activeId);
  const [openedAtMap, setOpenedAtMap] = useState<Record<string, number>>(() => {
    const loaded = loadOpenedTimestamps();
    if (boot.activeId) {
      const next = { ...loaded, [boot.activeId]: Date.now() };
      saveOpenedTimestamps(next);
      return next;
    }
    return loaded;
  });
  const [mainCircuitId, setMainCircuitId] = useState<string | null>(() =>
    loadMainCircuitId(),
  );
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

  const [activeView, setActiveView] = useState<'home' | 'editor'>(boot.initialView);
  const [editorOpenSeq, setEditorOpenSeq] = useState(0);
  const [circuitSwitchSeq, setCircuitSwitchSeq] = useState(0);
  const [homeAnimateEnter, setHomeAnimateEnter] = useState(false);
  const activeViewRef = useRef<'home' | 'editor'>(boot.initialView);
  const pendingFitViewRef = useRef(boot.initialView === 'editor');
  const pendingRouteCircuitIdRef = useRef<string | null>(boot.initialPendingRouteId);
  activeViewRef.current = activeView;

  const syncUrl = useCallback((path: string, replace = false) => {
    if (typeof window === 'undefined') return;
    if (window.location.pathname === path) return;
    try {
      if (replace) {
        window.history.replaceState(null, '', path);
      } else {
        window.history.pushState(null, '', path);
      }
    } catch {
      // Ignore history restrictions in sandboxed environments
    }
  }, []);

  useEffect(() => {
    if (boot.initialUrlToReplace) {
      syncUrl(boot.initialUrlToReplace, true);
    }
  }, [boot.initialUrlToReplace, syncUrl]);
  const [settings, setSettings] = useState<AppSettings>(() => {
    const loaded = loadSettings();
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = loaded.theme;
    }
    return loaded;
  });
  const [viewport, setViewport] = useState<ViewportState>({ x: 40, y: 40, zoom: 1 });
  const [mode, setMode] = useState<InteractionMode>('pan');
  const [selectedNodeIds, setSelectedNodeIds] = useState<Set<string>>(new Set());
  const [selectedWireIds, setSelectedWireIds] = useState<Set<string>>(new Set());
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [pendingConnection, setPendingConnection] = useState<PendingConnection | null>(null);
  const [clipboard, setClipboard] = useState<ClipboardData | null>(null);
  const [draggingPaletteGate, setDraggingPaletteGate] = useState<GateType | null>(null);
  const [contextMenuTarget, setContextMenuTarget] = useState<ContextMenuTarget | null>(null);

  const [customLibrary, setCustomLibrary] = useState<CustomBlockLibraryItem[]>(() =>
    loadCustomBlockLibrary(),
  );
  const [clockLevel, setClockLevel] = useState<0 | 1>(0);
  const [clockRunning, setClockRunning] = useState(false);
  const [clockHz, setClockHz] = useState<number>(1);
  const [clockStepSeq, setClockStepSeq] = useState(0);

  const [cloudUser, setCloudUser] = useState<CloudUserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>('disconnected');
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);
  const [lastCloudSyncedAt, setLastCloudSyncedAt] = useState<number | null>(null);

  const [isCircuitsOpen, setIsCircuitsOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [inspectorDismissed, setInspectorDismissed] = useState(false);
  const [toastState, setToastState] = useState<{
    id: number;
    title: string;
    description?: string;
    tone: 'default' | 'success';
    actionLabel?: string;
    onAction?: () => void;
    duration: number;
  } | null>(null);
  const [recentlyDuplicatedId, setRecentlyDuplicatedId] = useState<string | null>(null);

  const prevSimValuesRef = useRef<Record<string, 0 | 1>>({});
  const prevSeqStateRef = useRef<SequentialStateMap>({});
  const clockLevelRef = useRef<0 | 1>(0);
  clockLevelRef.current = clockLevel;

  const toastSeqRef = useRef(0);
  const duplicateAnimTimerRef = useRef<number | null>(null);
  const autosaveTimerRef = useRef<number | null>(null);
  const cloudSyncTimerRef = useRef<number | null>(null);
  const isDirtyRef = useRef(false);

  // Refs for synchronous flush / diff cloud sync without stale closures
  const circuitsRef = useRef(circuits);
  const activeIdRef = useRef(activeId);
  const presentRef = useRef(present);
  const trashRef = useRef(trash);
  const snapshotsRef = useRef(snapshots);
  const customLibraryRef = useRef(customLibrary);
  const cloudUserRef = useRef<CloudUserProfile | null>(null);
  const wireStyleRef = useRef(settings.wireStyle);
  const workspaceReadyUidRef = useRef<string | null>(null);
  const workspaceInitPromiseRef = useRef<Promise<void> | null>(null);
  const knownCloudCircuitIdsRef = useRef<Set<string>>(new Set());
  const knownCloudBlockIdsRef = useRef<Set<string>>(new Set());
  const inFlightCircuitUploadsRef = useRef<Set<string>>(new Set());
  const inFlightBlockUploadsRef = useRef<Set<string>>(new Set());
  const syncedCircuitFpRef = useRef<Map<string, string>>(new Map());
  const syncedBlockFpRef = useRef<Map<string, string>>(new Map());
  const pendingCloudCircuitIdsRef = useRef<Set<string>>(new Set());
  const starterFingerprintsRef = useRef<Map<string, string> | null>(null);
  if (!starterFingerprintsRef.current) {
    starterFingerprintsRef.current = buildStarterFingerprintMap(createStarterCircuits());
  }
  circuitsRef.current = circuits;
  activeIdRef.current = activeId;
  presentRef.current = present;
  trashRef.current = trash;
  snapshotsRef.current = snapshots;
  customLibraryRef.current = customLibrary;
  cloudUserRef.current = cloudUser;
  wireStyleRef.current = settings.wireStyle;

  const showToast = useCallback(
    (
      msg: string,
      options?:
        | { label: string; onClick: () => void }
        | {
            description?: string;
            tone?: 'default' | 'success';
            actionLabel?: string;
            onAction?: () => void;
            duration?: number;
          },
    ) => {
      toastSeqRef.current += 1;
      const isLegacyAction = options !== undefined && 'label' in options;
      const actionLabel = isLegacyAction ? options.label : options?.actionLabel;
      const onAction = isLegacyAction ? options.onClick : options?.onAction;
      const description = isLegacyAction ? undefined : options?.description;
      const tone = isLegacyAction ? 'default' : (options?.tone ?? 'default');
      const duration = isLegacyAction
        ? 4500
        : (options?.duration ?? (actionLabel ? 4500 : 3000));

      setToastState({
        id: toastSeqRef.current,
        title: msg,
        description,
        tone,
        actionLabel,
        onAction,
        duration,
      });
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (duplicateAnimTimerRef.current !== null) {
        window.clearTimeout(duplicateAnimTimerRef.current);
      }
    };
  }, []);

  // Auto-clock oscillator when sequential clock is running
  useEffect(() => {
    if (!clockRunning) return;
    const halfPeriodMs = Math.max(80, Math.round(500 / clockHz));
    const timer = window.setInterval(() => {
      setClockLevel((prev) => (prev === 1 ? 0 : 1));
    }, halfPeriodMs);
    return () => window.clearInterval(timer);
  }, [clockRunning, clockHz]);

  const handleToggleClockRunning = useCallback(() => {
    setClockRunning((prev) => !prev);
  }, []);

  const handleStepClock = useCallback(() => {
    setClockRunning(false);
    // If clock is currently HIGH, evaluate a falling edge first so every step click produces a clean 0 -> 1 rising edge
    if (clockLevelRef.current === 1) {
      const fallRes = simulateCircuit(
        presentRef.current.nodes,
        presentRef.current.wires,
        prevSimValuesRef.current,
        0,
        {
          clockLevel: 0,
          previousSequentialStates: prevSeqStateRef.current,
        },
      );
      prevSimValuesRef.current = fallRes.nodeValues;
      prevSeqStateRef.current = fallRes.sequentialStates;
    }
    setClockLevel(1);
    setClockStepSeq((s) => s + 1);
  }, []);

  const handleCycleClockHz = useCallback(() => {
    setClockHz((prev) => {
      const idx = CLOCK_HZ_STEPS.indexOf(prev as (typeof CLOCK_HZ_STEPS)[number]);
      return CLOCK_HZ_STEPS[(idx + 1) % CLOCK_HZ_STEPS.length];
    });
  }, []);

  const handleResetSequential = useCallback(() => {
    setClockRunning(false);
    setClockLevel(0);
    prevSeqStateRef.current = {};
    prevSimValuesRef.current = {};
    setClockStepSeq((s) => s + 1);
    showToast('順序回路（フリップフロップ）をリセットしました');
  }, [showToast]);

  // Compute deterministic simulation whenever nodes, wires, or clock edge change
  const simulation = useMemo(() => {
    const res = simulateCircuit(
      present.nodes,
      present.wires,
      prevSimValuesRef.current,
      0,
      {
        clockLevel,
        previousSequentialStates: prevSeqStateRef.current,
      },
    );
    prevSimValuesRef.current = res.nodeValues;
    prevSeqStateRef.current = res.sequentialStates;
    return res;
    // clockStepSeq intentionally triggers single-step rising edge & sequential reset evaluation
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [present.nodes, present.wires, clockLevel, clockStepSeq]);

  // Cloud sync helpers (safe no-ops when signed out; diff-based to minimize Firestore reads/writes)
  const ensureCloudWorkspaceReady = useCallback(async (user: CloudUserProfile) => {
    if (workspaceReadyUidRef.current === user.uid) return;
    if (workspaceInitPromiseRef.current) {
      await workspaceInitPromiseRef.current;
      return;
    }
    const initPromise = ensureUserWorkspace(user.uid, {
      displayName: user.displayName,
      activeCircuitId: activeIdRef.current,
      wireStyle: wireStyleRef.current,
    })
      .then(() => {
        workspaceReadyUidRef.current = user.uid;
      })
      .finally(() => {
        if (workspaceInitPromiseRef.current === initPromise) {
          workspaceInitPromiseRef.current = null;
        }
      });
    workspaceInitPromiseRef.current = initPromise;
    await initPromise;
  }, []);

  const pushCircuitToCloud = useCallback(
    async (docToSync: CircuitDocument, options?: { force?: boolean }) => {
      const user = cloudUserRef.current;
      if (!user) return;
      if (inFlightCircuitUploadsRef.current.has(docToSync.id)) return;

      const decision = shouldUploadCircuit(
        docToSync,
        syncedCircuitFpRef.current,
        starterFingerprintsRef.current!,
        knownCloudCircuitIdsRef.current,
      );
      if (!options?.force && !decision.upload) {
        return;
      }

      inFlightCircuitUploadsRef.current.add(docToSync.id);
      try {
        setCloudSyncStatus('syncing');
        await ensureCloudWorkspaceReady(user);
        const known = knownCloudCircuitIdsRef.current.has(docToSync.id);
        await upsertCloudCircuit(user.uid, docToSync, known);
        knownCloudCircuitIdsRef.current.add(docToSync.id);
        syncedCircuitFpRef.current.set(docToSync.id, decision.fingerprint);
        pendingCloudCircuitIdsRef.current.delete(docToSync.id);
        setCloudSyncStatus('synced');
        setCloudSyncError(null);
        setLastCloudSyncedAt(Date.now());
      } catch (err) {
        setCloudSyncStatus('error');
        setCloudSyncError(
          err instanceof Error ? 'クラウド同期に失敗しました' : '同期エラー',
        );
      } finally {
        inFlightCircuitUploadsRef.current.delete(docToSync.id);
      }
    },
    [ensureCloudWorkspaceReady],
  );

  const flushPendingCloudSync = useCallback(async () => {
    if (cloudSyncTimerRef.current !== null) {
      window.clearTimeout(cloudSyncTimerRef.current);
      cloudSyncTimerRef.current = null;
    }
    const user = cloudUserRef.current;
    if (!user || pendingCloudCircuitIdsRef.current.size === 0) return;

    const queuedIds = Array.from(pendingCloudCircuitIdsRef.current);
    pendingCloudCircuitIdsRef.current.clear();

    const docsToSync = queuedIds
      .map((id) => circuitsRef.current.find((c) => c.id === id))
      .filter((c): c is CircuitDocument => Boolean(c));

    if (docsToSync.length === 0) return;
    await Promise.all(docsToSync.map((docItem) => pushCircuitToCloud(docItem)));
  }, [pushCircuitToCloud]);

  const scheduleCloudCircuitSync = useCallback(
    (docToSync: CircuitDocument) => {
      if (!cloudUserRef.current) return;
      const decision = shouldUploadCircuit(
        docToSync,
        syncedCircuitFpRef.current,
        starterFingerprintsRef.current!,
        knownCloudCircuitIdsRef.current,
      );
      if (!decision.upload) {
        pendingCloudCircuitIdsRef.current.delete(docToSync.id);
        return;
      }
      pendingCloudCircuitIdsRef.current.add(docToSync.id);
      if (cloudSyncTimerRef.current !== null) {
        window.clearTimeout(cloudSyncTimerRef.current);
      }
      cloudSyncTimerRef.current = window.setTimeout(() => {
        cloudSyncTimerRef.current = null;
        void flushPendingCloudSync();
      }, CLOUD_SYNC_DEBOUNCE_MS);
    },
    [flushPendingCloudSync],
  );

  const removeCircuitFromCloud = useCallback(async (circuitId: string) => {
    const user = cloudUserRef.current;
    if (!user) return;
    pendingCloudCircuitIdsRef.current.delete(circuitId);
    try {
      setCloudSyncStatus('syncing');
      await deleteCloudCircuit(user.uid, circuitId);
      knownCloudCircuitIdsRef.current.delete(circuitId);
      syncedCircuitFpRef.current.delete(circuitId);
      setCloudSyncStatus('synced');
      setCloudSyncError(null);
      setLastCloudSyncedAt(Date.now());
    } catch {
      setCloudSyncStatus('error');
      setCloudSyncError('クラウドからの削除に失敗しました');
    }
  }, []);

  const pushCustomBlockToCloud = useCallback(
    async (item: CustomBlockLibraryItem) => {
      const user = cloudUserRef.current;
      if (!user) return;
      const fp = computeCustomBlockFingerprint(item);
      if (syncedBlockFpRef.current.get(item.id) === fp) return;
      try {
        setCloudSyncStatus('syncing');
        await ensureCloudWorkspaceReady(user);
        const known = knownCloudBlockIdsRef.current.has(item.id);
        await upsertCloudCustomBlock(user.uid, item, known);
        knownCloudBlockIdsRef.current.add(item.id);
        syncedBlockFpRef.current.set(item.id, fp);
        setCloudSyncStatus('synced');
        setCloudSyncError(null);
        setLastCloudSyncedAt(Date.now());
      } catch {
        setCloudSyncStatus('error');
        setCloudSyncError('マイICのクラウド同期に失敗しました');
      }
    },
    [ensureCloudWorkspaceReady],
  );

  const removeCustomBlockFromCloud = useCallback(async (blockId: string) => {
    const user = cloudUserRef.current;
    if (!user) return;
    try {
      setCloudSyncStatus('syncing');
      await deleteCloudCustomBlock(user.uid, blockId);
      knownCloudBlockIdsRef.current.delete(blockId);
      syncedBlockFpRef.current.delete(blockId);
      setCloudSyncStatus('synced');
      setCloudSyncError(null);
      setLastCloudSyncedAt(Date.now());
    } catch {
      setCloudSyncStatus('error');
      setCloudSyncError('マイICの削除同期に失敗しました');
    }
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        const profile: CloudUserProfile = {
          uid: fbUser.uid,
          displayName: fbUser.displayName,
          email: fbUser.email,
          photoURL: fbUser.photoURL,
          emailVerified: fbUser.emailVerified,
        };
        cloudUserRef.current = profile;
        setCloudUser(profile);
      } else {
        if (cloudSyncTimerRef.current !== null) {
          window.clearTimeout(cloudSyncTimerRef.current);
          cloudSyncTimerRef.current = null;
        }
        cloudUserRef.current = null;
        workspaceReadyUidRef.current = null;
        workspaceInitPromiseRef.current = null;
        knownCloudCircuitIdsRef.current = new Set();
        knownCloudBlockIdsRef.current = new Set();
        inFlightCircuitUploadsRef.current.clear();
        inFlightBlockUploadsRef.current.clear();
        syncedCircuitFpRef.current.clear();
        syncedBlockFpRef.current.clear();
        pendingCloudCircuitIdsRef.current.clear();
        setCloudUser(null);
        setCloudSyncStatus('disconnected');
        setCloudSyncError(null);
      }
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  // Real-time Firestore synchronization when signed in (subscribes once per uid)
  useEffect(() => {
    if (!cloudUser) return;
    let cancelled = false;
    let unsubCircuits: (() => void) | null = null;
    let unsubBlocks: (() => void) | null = null;

    const startSync = async () => {
      setCloudSyncStatus('syncing');
      setCloudSyncError(null);
      try {
        await ensureCloudWorkspaceReady(cloudUser);
        if (cancelled) return;

        unsubCircuits = subscribeUserCircuits(
          cloudUser.uid,
          (cloudDocs, cloudIds, meta) => {
            if (cancelled) return;
            knownCloudCircuitIdsRef.current = new Set(cloudIds);

            // Record confirmed server fingerprints so unchanged echoes never re-upload
            if (!meta.hasPendingWrites) {
              for (const cDoc of cloudDocs) {
                syncedCircuitFpRef.current.set(
                  cDoc.id,
                  computeCircuitFingerprint(cDoc),
                );
              }
            }

            const { merged, toUpload } = mergeCloudAndLocalCircuits(
              circuitsRef.current,
              cloudDocs,
            );

            circuitsRef.current = merged;
            setCircuits(merged);
            persistCircuits(merged);

            // Resolve a direct /project/<id> route once cloud circuits arrive
            if (pendingRouteCircuitIdRef.current) {
              const targetId = pendingRouteCircuitIdRef.current;
              const matched = merged.find((c) => c.id === targetId);
              if (matched) {
                pendingRouteCircuitIdRef.current = null;
                activeIdRef.current = matched.id;
                setActiveId(matched.id);
                const nextState: CircuitState = {
                  nodes: matched.nodes,
                  wires: matched.wires,
                  ...(matched.groups && matched.groups.length > 0
                    ? { groups: matched.groups }
                    : {}),
                };
                presentRef.current = nextState;
                setPresent(nextState);
                setPast([]);
                setFuture([]);
                setSelectedNodeIds(new Set());
                setSelectedWireIds(new Set());
                setSelectedGroupId(null);
                setPendingConnection(null);
                pendingFitViewRef.current = true;
                setActiveView('editor');
                syncUrl(getCircuitPath(matched.id), true);
              } else if (!meta.fromCache) {
                pendingRouteCircuitIdRef.current = null;
                syncUrl(HOME_PATH, true);
              }
            }

            // Refresh active canvas if remote version is strictly newer and no local unsaved edits exist
            const remoteActive = cloudDocs.find((c) => c.id === activeIdRef.current);
            if (
              remoteActive &&
              !isDirtyRef.current &&
              !pendingCloudCircuitIdsRef.current.has(remoteActive.id)
            ) {
              const localActive = circuitsRef.current.find(
                (c) => c.id === activeIdRef.current,
              );
              if (localActive && remoteActive.updatedAt >= localActive.updatedAt) {
                const nextState: CircuitState = {
                  nodes: remoteActive.nodes,
                  wires: remoteActive.wires,
                  ...(remoteActive.groups && remoteActive.groups.length > 0
                    ? { groups: remoteActive.groups }
                    : {}),
                };
                presentRef.current = nextState;
                setPresent(nextState);
              }
            }

            // Skip auto-upload on local cache / latency-compensated snapshots
            if (meta.fromCache || meta.hasPendingWrites) {
              return;
            }

            // Diff-plan uploads: skips unchanged docs & untouched built-in starter samples
            const plannedUploads = planCircuitUploads(
              toUpload,
              syncedCircuitFpRef.current,
              starterFingerprintsRef.current!,
              cloudIds,
            ).filter((item) => !inFlightCircuitUploadsRef.current.has(item.doc.id));

            if (plannedUploads.length > 0) {
              for (const item of plannedUploads) {
                inFlightCircuitUploadsRef.current.add(item.doc.id);
              }
              void Promise.all(
                plannedUploads.map((item) =>
                  upsertCloudCircuit(
                    cloudUser.uid,
                    item.doc,
                    cloudIds.has(item.doc.id),
                  )
                    .then(() => {
                      knownCloudCircuitIdsRef.current.add(item.doc.id);
                      syncedCircuitFpRef.current.set(item.doc.id, item.fingerprint);
                      pendingCloudCircuitIdsRef.current.delete(item.doc.id);
                    })
                    .finally(() => {
                      inFlightCircuitUploadsRef.current.delete(item.doc.id);
                    }),
                ),
              )
                .then(() => {
                  if (!cancelled) {
                    setCloudSyncStatus('synced');
                    setCloudSyncError(null);
                    setLastCloudSyncedAt(Date.now());
                  }
                })
                .catch(() => {
                  if (!cancelled) {
                    setCloudSyncStatus('error');
                    setCloudSyncError('ローカル回路のアップロードに失敗しました');
                  }
                });
            } else {
              setCloudSyncStatus('synced');
              setCloudSyncError(null);
              setLastCloudSyncedAt(Date.now());
            }
          },
          () => {
            if (!cancelled) {
              setCloudSyncStatus('error');
              setCloudSyncError('クラウド回路の読み込みに失敗しました');
            }
          },
        );

        unsubBlocks = subscribeUserCustomBlocks(
          cloudUser.uid,
          (cloudBlocks, blockIds, meta) => {
            if (cancelled) return;
            knownCloudBlockIdsRef.current = new Set(blockIds);

            if (!meta.hasPendingWrites) {
              for (const bItem of cloudBlocks) {
                syncedBlockFpRef.current.set(
                  bItem.id,
                  computeCustomBlockFingerprint(bItem),
                );
              }
            }

            const { merged, toUpload } = mergeCloudAndLocalBlocks(
              customLibraryRef.current,
              cloudBlocks,
            );
            customLibraryRef.current = merged;
            setCustomLibrary(merged);
            saveCustomBlockLibrary(merged);

            if (meta.fromCache || meta.hasPendingWrites) {
              return;
            }

            const plannedBlocks = planCustomBlockUploads(
              toUpload,
              syncedBlockFpRef.current,
            ).filter((entry) => !inFlightBlockUploadsRef.current.has(entry.item.id));

            if (plannedBlocks.length > 0) {
              for (const entry of plannedBlocks) {
                inFlightBlockUploadsRef.current.add(entry.item.id);
              }
              void Promise.all(
                plannedBlocks.map((entry) =>
                  upsertCloudCustomBlock(
                    cloudUser.uid,
                    entry.item,
                    blockIds.has(entry.item.id),
                  )
                    .then(() => {
                      knownCloudBlockIdsRef.current.add(entry.item.id);
                      syncedBlockFpRef.current.set(entry.item.id, entry.fingerprint);
                    })
                    .finally(() => {
                      inFlightBlockUploadsRef.current.delete(entry.item.id);
                    }),
                ),
              ).catch(() => {
                if (!cancelled) {
                  setCloudSyncStatus('error');
                  setCloudSyncError('マイICのアップロードに失敗しました');
                }
              });
            }
          },
          () => {
            if (!cancelled) {
              setCloudSyncStatus('error');
              setCloudSyncError('マイICの同期に失敗しました');
            }
          },
        );
      } catch {
        if (!cancelled) {
          setCloudSyncStatus('error');
          setCloudSyncError('クラウドワークスペースの初期化に失敗しました');
        }
      }
    };

    void startSync();

    return () => {
      cancelled = true;
      unsubCircuits?.();
      unsubBlocks?.();
    };
  }, [cloudUser, ensureCloudWorkspaceReady]);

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
    (options?: { forceWrite?: boolean; immediateCloud?: boolean }): CircuitDocument[] => {
      if (autosaveTimerRef.current !== null) {
        window.clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }

      const currentId = activeIdRef.current;
      const latestState = presentRef.current;
      const currentList = circuitsRef.current;

      if (!isDirtyRef.current && !options?.forceWrite) {
        if (options?.immediateCloud) {
          void flushPendingCloudSync();
        }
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
      const updatedActive = nextList.find((c) => c.id === currentId);
      if (updatedActive && cloudUserRef.current) {
        if (options?.immediateCloud || options?.forceWrite) {
          pendingCloudCircuitIdsRef.current.add(updatedActive.id);
          void flushPendingCloudSync();
        } else {
          scheduleCloudCircuitSync(updatedActive);
        }
      }
      return nextList;
    },
    [flushPendingCloudSync, persistWorkspace, scheduleCloudCircuitSync],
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
        flushActiveCircuit({ immediateCloud: true });
      } else if (pendingCloudCircuitIdsRef.current.size > 0) {
        void flushPendingCloudSync();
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
      if (cloudSyncTimerRef.current !== null) {
        window.clearTimeout(cloudSyncTimerRef.current);
      }
    };
  }, [flushActiveCircuit, flushPendingCloudSync]);

  useEffect(() => {
    saveSettings(settings);
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = settings.theme;
    }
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
    const width = el?.clientWidth || window.innerWidth;
    const height = el?.clientHeight || window.innerHeight - 112;

    const currentState = presentRef.current;
    if (currentState.nodes.length === 0 && (currentState.groups?.length ?? 0) === 0) {
      setViewport({ x: 40, y: 40, zoom: 1 });
      return;
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const n of currentState.nodes) {
      const def = getNodeDefinition(n);
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + def.width);
      maxY = Math.max(maxY, n.y + def.height);
    }
    for (const g of currentState.groups ?? []) {
      minX = Math.min(minX, g.x);
      minY = Math.min(minY, g.y);
      maxX = Math.max(maxX, g.x + g.width);
      maxY = Math.max(maxY, g.y + g.height);
    }

    const contentW = Math.max(120, maxX - minX);
    const contentH = Math.max(100, maxY - minY);
    const sidePad = 64;
    const topPad = 48;
    const bottomPad = settings.showMinimap && width >= 640 ? 136 : 84;
    const usableW = Math.max(200, width - sidePad * 2);
    const usableH = Math.max(180, height - topPad - bottomPad);
    const zoom = Math.min(
      1.18,
      Math.max(0.22, Math.min(usableW / contentW, usableH / contentH)),
    );
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const targetCenterY = topPad + usableH / 2;

    setViewport({
      zoom,
      x: width / 2 - cx * zoom,
      y: targetCenterY - cy * zoom,
    });
  }, [settings.showMinimap]);

  // Fit the circuit synchronously before the first painted frame on project open/switch
  // so there is zero 1-frame jump during the smooth opening animation.
  useLayoutEffect(() => {
    if (activeView === 'editor' && pendingFitViewRef.current) {
      pendingFitViewRef.current = false;
      handleFitView();
    }
  }, [activeView, activeId, editorOpenSeq, circuitSwitchSeq, handleFitView]);

  const handleFocusNode = useCallback(
    (nodeId: string) => {
      const target = present.nodes.find((n) => n.id === nodeId);
      if (!target) return;
      const el = document.querySelector('[data-testid="circuit-canvas"]');
      const rect = el?.getBoundingClientRect();
      const width = rect?.width || window.innerWidth;
      const height = rect?.height || window.innerHeight - 112;
      const def = getNodeDefinition(target);
      const cx = target.x + def.width / 2;
      const cy = target.y + def.height / 2;
      const nextZoom = Math.max(0.85, Math.min(1.35, viewport.zoom));
      setViewport({
        zoom: nextZoom,
        x: width / 2 - cx * nextZoom,
        y: height / 2 - cy * nextZoom,
      });
      setSelectedNodeIds(new Set([nodeId]));
      setSelectedWireIds(new Set());
      setSelectedGroupId(null);
      setInspectorDismissed(shouldAutoDismissInspector(target.type));
    },
    [present.nodes, viewport.zoom],
  );

  const handleFocusGroup = useCallback(
    (groupId: string) => {
      const group = (present.groups ?? []).find((g) => g.id === groupId);
      if (!group) return;
      const el = document.querySelector('[data-testid="circuit-canvas"]');
      const rect = el?.getBoundingClientRect();
      const width = rect?.width || window.innerWidth;
      const height = rect?.height || window.innerHeight - 112;
      const cx = group.x + group.width / 2;
      const cy = group.y + group.height / 2;
      const nextZoom = Math.min(
        1.1,
        Math.max(0.45, Math.min((width - 100) / group.width, (height - 100) / group.height)),
      );
      setViewport({
        zoom: nextZoom,
        x: width / 2 - cx * nextZoom,
        y: height / 2 - cy * nextZoom,
      });
      setSelectedGroupId(groupId);
      setSelectedNodeIds(new Set());
      setSelectedWireIds(new Set());
      setInspectorDismissed(shouldAutoDismissInspector());
    },
    [present.groups],
  );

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

  const handleInsertRerouteOnWire = useCallback(
    (wireId: string, worldX: number, worldY: number) => {
      const res = insertRerouteOnWire(
        presentRef.current,
        wireId,
        worldX,
        worldY,
        settings.snapToGrid,
      );
      if (!res.inserted || !res.rerouteNode) return;
      commitState(res.state);
      setSelectedNodeIds(new Set([res.rerouteNode.id]));
      setSelectedWireIds(new Set());
      setSelectedGroupId(null);
      setPendingConnection(null);
      setInspectorDismissed(shouldAutoDismissInspector('REROUTE'));
      showToast('中継点を追加しました');
    },
    [commitState, settings.snapToGrid, showToast],
  );

  const handleInsertRerouteOnSelectedWire = useCallback(() => {
    const wireId = Array.from(selectedWireIds)[0];
    if (!wireId) return;
    const wire = presentRef.current.wires.find((w) => w.id === wireId);
    if (!wire) return;
    const fromNode = presentRef.current.nodes.find((n) => n.id === wire.fromNodeId);
    const toNode = presentRef.current.nodes.find((n) => n.id === wire.toNodeId);
    if (!fromNode || !toNode) return;
    const p1 = getPortWorldPosition(fromNode, wire.fromPortId);
    const p2 = getPortWorldPosition(toNode, wire.toPortId);
    if (!p1 || !p2) return;
    const mid = evaluateWirePoint(p1.x, p1.y, p2.x, p2.y, 0.5, settings.wireStyle);
    handleInsertRerouteOnWire(wire.id, mid.x, mid.y);
  }, [handleInsertRerouteOnWire, selectedWireIds, settings.wireStyle]);

  const handleBranchFromReroute = useCallback((nodeId: string) => {
    const node = presentRef.current.nodes.find(
      (n) => n.id === nodeId && n.type === 'REROUTE',
    );
    if (!node) return;
    setSelectedNodeIds(new Set([nodeId]));
    setSelectedWireIds(new Set());
    setSelectedGroupId(null);
    setPendingConnection({
      anchorPort: { nodeId, portId: 'out0', direction: 'out' },
    });
  }, []);

  const handleDissolveReroute = useCallback(
    (nodeId: string) => {
      const res = dissolveRerouteNode(presentRef.current, nodeId);
      if (!res.dissolved) return;
      commitState(res.state);
      setSelectedNodeIds(new Set());
      setSelectedWireIds(new Set());
      setSelectedGroupId(null);
      setPendingConnection(null);
      showToast(
        res.reconnectedCount > 0
          ? '中継点を解除して配線を直結しました'
          : '中継点を削除しました',
      );
    },
    [commitState, showToast],
  );

  const handleDropGateAt = useCallback(
    (type: GateType, worldX: number, worldY: number) => {
      if (type === 'REROUTE') {
        const nearbyWire = findWireNearPoint(
          presentRef.current.nodes,
          presentRef.current.wires,
          worldX,
          worldY,
          settings.wireStyle,
          24,
        );
        if (nearbyWire) {
          handleInsertRerouteOnWire(nearbyWire.id, worldX, worldY);
          setDraggingPaletteGate(null);
          return;
        }
      }
      const newNode = createNode(type, worldX, worldY, settings.snapToGrid);
      commitState({
        nodes: [...present.nodes, newNode],
        wires: present.wires,
        ...(present.groups ? { groups: present.groups } : {}),
      });
      setSelectedNodeIds(new Set([newNode.id]));
      setSelectedWireIds(new Set());
      setSelectedGroupId(null);
      setInspectorDismissed(shouldAutoDismissInspector(type));
      setDraggingPaletteGate(null);
    },
    [
      commitState,
      handleInsertRerouteOnWire,
      present.groups,
      present.nodes,
      present.wires,
      settings.snapToGrid,
      settings.wireStyle,
    ],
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
    setInspectorDismissed(shouldAutoDismissInspector(andGate.type));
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
      setInspectorDismissed(shouldAutoDismissInspector());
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
      setInspectorDismissed(shouldAutoDismissInspector());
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
      setInspectorDismissed(shouldAutoDismissInspector('CUSTOM'));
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

  const handleSaveCustomToLibrary = useCallback(
    (nodeId: string) => {
      const target = present.nodes.find((n) => n.id === nodeId);
      if (!target || target.type !== 'CUSTOM' || !target.custom) return;

      const item: CustomBlockLibraryItem = {
        id: generateId('ic'),
        title: target.custom.title || 'カスタムIC',
        ...(target.custom.memo ? { memo: target.custom.memo } : {}),
        block: {
          title: target.custom.title || 'カスタムIC',
          ...(target.custom.memo ? { memo: target.custom.memo } : {}),
          nodes: target.custom.nodes.map((n) => cloneNode(n)),
          wires: target.custom.wires.map((w) => ({ ...w })),
          inputs: target.custom.inputs.map((m) => ({
            ...m,
            ...(m.extraTargets
              ? { extraTargets: m.extraTargets.map((t) => ({ ...t })) }
              : {}),
          })),
          outputs: target.custom.outputs.map((m) => ({
            ...m,
            ...(m.extraTargets
              ? { extraTargets: m.extraTargets.map((t) => ({ ...t })) }
              : {}),
          })),
        },
        updatedAt: Date.now(),
      };

      const nextLib = [item, ...customLibraryRef.current];
      customLibraryRef.current = nextLib;
      setCustomLibrary(nextLib);
      saveCustomBlockLibrary(nextLib);
      if (cloudUserRef.current) {
        void pushCustomBlockToCloud(item);
      }
      showToast(`「${item.title}」をマイICライブラリに登録しました`);
    },
    [present.nodes, pushCustomBlockToCloud, showToast],
  );

  const handleAddCustomBlockFromLibrary = useCallback(
    (item: CustomBlockLibraryItem) => {
      const el = document.querySelector('[data-testid="circuit-canvas"]');
      const rect = el?.getBoundingClientRect();
      const width = rect?.width || window.innerWidth;
      const height = rect?.height || window.innerHeight - 112;
      const centerX = (width / 2 - viewport.x) / viewport.zoom;
      const centerY = (height / 2 - viewport.y) / viewport.zoom;

      const newNode = instantiateCustomBlockNode(
        item,
        centerX,
        centerY,
        settings.snapToGrid,
      );
      commitState({
        nodes: [...present.nodes, newNode],
        wires: present.wires,
        ...(present.groups ? { groups: present.groups } : {}),
      });
      setSelectedNodeIds(new Set([newNode.id]));
      setSelectedWireIds(new Set());
      setSelectedGroupId(null);
      setInspectorDismissed(shouldAutoDismissInspector('CUSTOM'));
      showToast(`マイIC「${item.title}」を配置しました`);
    },
    [commitState, present.groups, present.nodes, present.wires, settings.snapToGrid, showToast, viewport],
  );

  const handleReplaceGate = useCallback(
    (nodeId: string, nextType: GateType) => {
      const current = present.nodes.find((n) => n.id === nodeId);
      if (!current) return;
      const res = replaceGateType(present, nodeId, nextType, settings.snapToGrid);
      if (!res.replaced) return;
      commitState(res.state);
      const fromLabel = GATE_DEFINITIONS[current.type].label;
      const toLabel = GATE_DEFINITIONS[nextType].label;
      if (res.droppedWires > 0) {
        showToast(
          `${fromLabel} → ${toLabel} に置き換えました（余剰配線${res.droppedWires}本を解除）`,
        );
      } else {
        showToast(`${fromLabel} → ${toLabel} に置き換えました`);
      }
    },
    [commitState, present, settings.snapToGrid, showToast],
  );

  const handleDeleteCustomBlock = useCallback(
    (blockId: string) => {
      const nextLib = customLibraryRef.current.filter((b) => b.id !== blockId);
      customLibraryRef.current = nextLib;
      setCustomLibrary(nextLib);
      saveCustomBlockLibrary(nextLib);
      if (cloudUserRef.current) {
        void removeCustomBlockFromCloud(blockId);
      }
      showToast('マイICを削除しました');
    },
    [removeCustomBlockFromCloud, showToast],
  );

  const handleAlignNodes = useCallback(
    (alignment: NodeAlignment) => {
      const next = alignSelectedNodes(
        present,
        selectedNodeIds,
        alignment,
        settings.snapToGrid,
      );
      if (next !== present) {
        commitState(next);
        showToast('選択した部品を整列しました');
      }
    },
    [commitState, present, selectedNodeIds, settings.snapToGrid, showToast],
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

  const handlePeelWire = useCallback(
    (wireId: string) => {
      if (!present.wires.some((w) => w.id === wireId)) return;
      const next = deleteNodesAndWires(present, new Set(), new Set([wireId]));
      commitState(next);
      setSelectedWireIds(new Set());
      showToast('配線を引きはがしました');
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

  // Keyboard shortcuts for desktop users (only active in circuit editor)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isSettingsOpen || isCircuitsOpen || isAccountOpen || isHelpOpen || isSearchOpen) {
          e.preventDefault();
          setIsSettingsOpen(false);
          setIsCircuitsOpen(false);
          setIsAccountOpen(false);
          setIsHelpOpen(false);
          setIsSearchOpen(false);
          return;
        }
      }

      if (activeView !== 'editor') return;

      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      } else if (mod && e.key.toLowerCase() === 'z') {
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
        setIsSearchOpen(false);
        setPendingConnection(null);
        setSelectedNodeIds(new Set());
        setSelectedWireIds(new Set());
        setSelectedGroupId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeView,
    isAccountOpen,
    isCircuitsOpen,
    isHelpOpen,
    isSearchOpen,
    isSettingsOpen,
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

  const recordCircuitOpened = useCallback((id: string) => {
    setOpenedAtMap((prev) => {
      const next = { ...prev, [id]: Date.now() };
      saveOpenedTimestamps(next);
      return next;
    });
  }, []);

  const handleSetMainCircuit = useCallback(
    (id: string | null) => {
      setMainCircuitId(id);
      saveMainCircuitId(id);
      if (id) {
        const target = circuitsRef.current.find((c) => c.id === id);
        showToast(
          target ? `「${target.name}」をメイン回路に設定しました` : 'メイン回路に設定しました',
        );
      } else {
        showToast('メイン回路の設定を解除しました');
      }
    },
    [showToast],
  );

  // Circuit document actions (always flush pending edits first so nothing is lost)
  const switchToCircuit = useCallback(
    (doc: CircuitDocument) => {
      activeIdRef.current = doc.id;
      setActiveId(doc.id);
      recordCircuitOpened(doc.id);
      prevSimValuesRef.current = {};
      prevSeqStateRef.current = {};
      setClockRunning(false);
      setClockLevel(0);
      setClockStepSeq((s) => s + 1);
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
      pendingFitViewRef.current = true;
      if (activeViewRef.current === 'editor') {
        setCircuitSwitchSeq((s) => s + 1);
      }
    },
    [recordCircuitOpened, storageHealth.localStorageOk],
  );

  const openEditorWithAnimation = useCallback(() => {
    pendingFitViewRef.current = true;
    setCircuitSwitchSeq(0);
    setEditorOpenSeq((s) => s + 1);
    setActiveView('editor');
  }, []);

  const handleCreateNewCircuit = useCallback(
    (options?: { replaceUrl?: boolean }) => {
      const latestList = flushActiveCircuit({ immediateCloud: true });
      const userCount = latestList.filter((c) => !c.id.startsWith('sample_')).length;
      const newDoc: CircuitDocument = {
        id: generateId('circuit'),
        name: `無題の回路 ${userCount + 1}`,
        updatedAt: Date.now(),
        nodes: [],
        wires: [],
      };
      const nextList = [newDoc, ...latestList];
      circuitsRef.current = nextList;
      setCircuits(nextList);
      switchToCircuit(newDoc);
      if (activeViewRef.current !== 'editor') {
        openEditorWithAnimation();
      }
      persistWorkspace(nextList, trashRef.current, snapshotsRef.current, newDoc.id);
      syncUrl(getCircuitPath(newDoc.id), Boolean(options?.replaceUrl));
      if (cloudUserRef.current) void pushCircuitToCloud(newDoc);
    },
    [
      flushActiveCircuit,
      openEditorWithAnimation,
      persistWorkspace,
      pushCircuitToCloud,
      switchToCircuit,
      syncUrl,
    ],
  );

  const handleOpenCircuitFromHome = useCallback(
    (id: string) => {
      const found = circuitsRef.current.find((c) => c.id === id);
      if (!found) return;
      if (found.id !== activeIdRef.current) {
        switchToCircuit(found);
        persistWorkspace(
          circuitsRef.current,
          trashRef.current,
          snapshotsRef.current,
          found.id,
        );
      } else {
        recordCircuitOpened(found.id);
      }
      openEditorWithAnimation();
      syncUrl(getCircuitPath(found.id));
    },
    [
      openEditorWithAnimation,
      persistWorkspace,
      recordCircuitOpened,
      switchToCircuit,
      syncUrl,
    ],
  );

  const handleGoHome = useCallback(() => {
    const savedName = activeDoc?.name ?? '無題の回路';
    flushActiveCircuit({ immediateCloud: true });
    setClockRunning(false);
    setPendingConnection(null);
    setContextMenuTarget(null);
    setHomeAnimateEnter(true);
    setActiveView('home');
    syncUrl(HOME_PATH);
    showToast(`「${savedName}」を保存しました`, {
      description: cloudUserRef.current
        ? '端末とクラウドに同期しました'
        : '端末に自動保存しました',
      tone: 'success',
      duration: 3600,
    });
  }, [activeDoc?.name, flushActiveCircuit, showToast, syncUrl]);

  // If auth resolves while signed out and an unknown /project/<id> URL was requested, return cleanly to /
  useEffect(() => {
    if (!authLoading && !cloudUser && pendingRouteCircuitIdRef.current) {
      pendingRouteCircuitIdRef.current = null;
      syncUrl(HOME_PATH, true);
    }
  }, [authLoading, cloudUser, syncUrl]);

  // Keep browser tab title synchronized with the current route and circuit name
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (activeView === 'editor' && activeDoc?.name) {
      document.title = `LogiGrid｜${activeDoc.name}`;
    } else {
      document.title = 'LogiGrid｜論理回路';
    }
  }, [activeDoc?.name, activeView]);

  // Browser Back / Forward navigation support
  useEffect(() => {
    const handlePopState = () => {
      const route = parseAppRoute(window.location.pathname);
      if (route.kind === 'home') {
        if (activeViewRef.current === 'editor') {
          flushActiveCircuit({ immediateCloud: true });
          setClockRunning(false);
          setPendingConnection(null);
          setContextMenuTarget(null);
          setIsCircuitsOpen(false);
          setIsSearchOpen(false);
          setHomeAnimateEnter(true);
          setActiveView('home');
        }
        return;
      }

      if (route.kind === 'new') {
        handleCreateNewCircuit({ replaceUrl: true });
        return;
      }

      const matched = circuitsRef.current.find((c) => c.id === route.circuitId);
      if (!matched) {
        setActiveView('home');
        syncUrl(HOME_PATH, true);
        return;
      }

      if (activeViewRef.current === 'editor') {
        flushActiveCircuit({ immediateCloud: true });
      }
      if (matched.id !== activeIdRef.current) {
        switchToCircuit(matched);
        persistWorkspace(
          circuitsRef.current,
          trashRef.current,
          snapshotsRef.current,
          matched.id,
        );
      } else {
        recordCircuitOpened(matched.id);
      }
      setIsCircuitsOpen(false);
      setIsSearchOpen(false);
      setContextMenuTarget(null);
      if (activeViewRef.current !== 'editor') {
        openEditorWithAnimation();
      }
      const canonical = getCircuitPath(matched.id);
      if (window.location.pathname !== canonical) {
        syncUrl(canonical, true);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [
    flushActiveCircuit,
    handleCreateNewCircuit,
    openEditorWithAnimation,
    persistWorkspace,
    recordCircuitOpened,
    switchToCircuit,
    syncUrl,
  ]);

  const handleSaveAsNew = (name: string) => {
    const latestList = flushActiveCircuit({ immediateCloud: true });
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
    recordCircuitOpened(newDoc.id);
    isDirtyRef.current = false;
    clearActiveDraft();
    const res = persistWorkspace(
      nextList,
      trashRef.current,
      snapshotsRef.current,
      newDoc.id,
    );
    if (activeViewRef.current === 'editor') {
      syncUrl(getCircuitPath(newDoc.id));
    }
    if (cloudUserRef.current) void pushCircuitToCloud(newDoc);
    if (res.ok) {
      showToast(`「${name}」として保存しました`);
    }
  };

  const handleRenameCircuitById = (id: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const latestList = flushActiveCircuit({ immediateCloud: true });
    const nextList = latestList.map((c) =>
      c.id === id ? { ...c, name: trimmed, updatedAt: Date.now() } : c,
    );
    circuitsRef.current = nextList;
    setCircuits(nextList);
    const res = persistWorkspace(
      nextList,
      trashRef.current,
      snapshotsRef.current,
      activeIdRef.current,
    );
    const renamed = nextList.find((c) => c.id === id);
    if (renamed && cloudUserRef.current) void pushCircuitToCloud(renamed);
    if (res.ok) {
      showToast('回路名を更新しました');
    }
  };

  const handleRenameActive = (name: string) => {
    if (!activeDoc) return;
    handleRenameCircuitById(activeDoc.id, name);
  };

  const handleLoadCircuit = (id: string) => {
    if (id === activeIdRef.current) return;
    const latestList = flushActiveCircuit({ immediateCloud: true });
    const found = latestList.find((c) => c.id === id);
    if (found) {
      switchToCircuit(found);
      persistWorkspace(latestList, trashRef.current, snapshotsRef.current, found.id);
      if (activeViewRef.current === 'editor') {
        syncUrl(getCircuitPath(found.id));
      }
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
    setRecentlyDuplicatedId(copyDoc.id);
    if (duplicateAnimTimerRef.current !== null) {
      window.clearTimeout(duplicateAnimTimerRef.current);
    }
    duplicateAnimTimerRef.current = window.setTimeout(() => {
      setRecentlyDuplicatedId(null);
      duplicateAnimTimerRef.current = null;
    }, 900);
    const res = persistWorkspace(
      nextList,
      trashRef.current,
      snapshotsRef.current,
      activeIdRef.current,
    );
    if (cloudUserRef.current) void pushCircuitToCloud(copyDoc);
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
      if (activeViewRef.current === 'editor') {
        syncUrl(getCircuitPath(res.restored.id));
      }
      if (cloudUserRef.current) void pushCircuitToCloud(res.restored);
      showToast(`「${res.restored.name}」を復元しました`);
    },
    [
      flushActiveCircuit,
      persistWorkspace,
      pushCircuitToCloud,
      showToast,
      switchToCircuit,
      syncUrl,
    ],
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
    if (id.startsWith('sample_')) return;
    const latestList = flushActiveCircuit();
    if (latestList.length <= 1) return;
    const moved = moveCircuitToTrash(latestList, trashRef.current, id);
    if (!moved.removed) return;

    circuitsRef.current = moved.nextCircuits;
    trashRef.current = moved.nextTrash;
    setCircuits(moved.nextCircuits);
    setTrash(moved.nextTrash);

    if (id === mainCircuitId) {
      setMainCircuitId(null);
      saveMainCircuitId(null);
    }

    let nextActive = activeIdRef.current;
    if (id === activeIdRef.current && moved.nextCircuits[0]) {
      switchToCircuit(moved.nextCircuits[0]);
      nextActive = moved.nextCircuits[0].id;
      if (activeViewRef.current === 'editor') {
        syncUrl(getCircuitPath(nextActive), true);
      }
    }

    persistWorkspace(
      moved.nextCircuits,
      moved.nextTrash,
      snapshotsRef.current,
      nextActive,
    );
    if (cloudUserRef.current) void removeCircuitFromCloud(id);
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
      if (activeViewRef.current === 'editor') {
        syncUrl(getCircuitPath(importedDocs[0].id));
      }
      if (cloudUserRef.current) {
        importedDocs.forEach((d) => void pushCircuitToCloud(d));
      }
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
    if (activeViewRef.current === 'editor') {
      syncUrl(getCircuitPath(importedDoc.id));
    }
    if (cloudUserRef.current) void pushCircuitToCloud(importedDoc);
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
      if (cloudUserRef.current) {
        missing.forEach((m) => void pushCircuitToCloud(m));
      }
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
      if (cloudUserRef.current) void pushCircuitToCloud(freshCopy);
    }
  };

  const handleSignIn = async () => {
    setCloudSyncError(null);
    try {
      await signInWithGoogleAccount();
      showToast('Google アカウントでログインしました');
    } catch (err) {
      const code = (err as { code?: string })?.code;
      const message = err instanceof Error ? err.message : String(err);
      if (auth.currentUser) {
        // Firebase Auth popup race can reject after sign-in already succeeded
        showToast('Google アカウントでログインしました');
        return;
      }
      if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        message.includes('Pending promise was never set')
      ) {
        return;
      }
      setCloudSyncError('ログインに失敗しました。ポップアップの許可を確認して再度お試しください。');
    }
  };

  const handleSignOut = async () => {
    flushActiveCircuit({ immediateCloud: true });
    await flushPendingCloudSync();
    try {
      await signOutAccount();
      showToast('ログアウトしました（ローカルデータは保持されます）');
    } catch {
      setCloudSyncError('ログアウトに失敗しました');
    }
  };

  const handleSyncNow = async () => {
    const user = cloudUserRef.current;
    if (!user) return;
    const latestList = flushActiveCircuit({ forceWrite: false });
    const plannedCircuits = planCircuitUploads(
      latestList,
      syncedCircuitFpRef.current,
      starterFingerprintsRef.current!,
      knownCloudCircuitIdsRef.current,
    );
    const plannedBlocks = planCustomBlockUploads(
      customLibraryRef.current,
      syncedBlockFpRef.current,
    );

    if (plannedCircuits.length === 0 && plannedBlocks.length === 0) {
      setCloudSyncStatus('synced');
      setLastCloudSyncedAt(Date.now());
      showToast('すべて最新の状態です');
      return;
    }

    setCloudSyncStatus('syncing');
    setCloudSyncError(null);
    try {
      await ensureCloudWorkspaceReady(user);
      await Promise.all([
        ...plannedCircuits.map(({ doc: docItem, fingerprint }) =>
          upsertCloudCircuit(
            user.uid,
            docItem,
            knownCloudCircuitIdsRef.current.has(docItem.id),
          ).then(() => {
            knownCloudCircuitIdsRef.current.add(docItem.id);
            syncedCircuitFpRef.current.set(docItem.id, fingerprint);
            pendingCloudCircuitIdsRef.current.delete(docItem.id);
          }),
        ),
        ...plannedBlocks.map(({ item: blockItem, fingerprint }) =>
          upsertCloudCustomBlock(
            user.uid,
            blockItem,
            knownCloudBlockIdsRef.current.has(blockItem.id),
          ).then(() => {
            knownCloudBlockIdsRef.current.add(blockItem.id);
            syncedBlockFpRef.current.set(blockItem.id, fingerprint);
          }),
        ),
      ]);
      setCloudSyncStatus('synced');
      setLastCloudSyncedAt(Date.now());
      showToast('クラウド同期が完了しました');
    } catch {
      setCloudSyncStatus('error');
      setCloudSyncError('同期に失敗しました。通信環境を確認してください。');
    }
  };

  const selectedSingleNode = useMemo(() => {
    if (selectedNodeIds.size !== 1) return null;
    const onlyId = Array.from(selectedNodeIds)[0];
    return present.nodes.find((n) => n.id === onlyId) ?? null;
  }, [present.nodes, selectedNodeIds]);

  const singleSelectedNode = inspectorDismissed ? null : selectedSingleNode;

  const selectedGroup = useMemo(() => {
    if (!selectedGroupId || singleSelectedNode || inspectorDismissed) return null;
    return (present.groups ?? []).find((g) => g.id === selectedGroupId) ?? null;
  }, [inspectorDismissed, present.groups, selectedGroupId, singleSelectedNode]);

  const selectedGroupInsideCount = useMemo(() => {
    if (!selectedGroup) return 0;
    return getNodesInsideGroup(selectedGroup, present.nodes).length;
  }, [present.nodes, selectedGroup]);

  return (
    <div className="h-[100dvh] w-screen flex flex-col overflow-hidden bg-[var(--surface-canvas)] text-[var(--text-primary)]">
      {activeView === 'home' ? (
        <HomeScreen
          circuits={circuits}
          activeCircuitId={activeId}
          openedAtMap={openedAtMap}
          mainCircuitId={mainCircuitId}
          cloudUser={cloudUser}
          cloudSyncStatus={cloudSyncStatus}
          theme={settings.theme}
          recentlyDuplicatedId={recentlyDuplicatedId}
          animateEnter={homeAnimateEnter}
          onToggleTheme={() =>
            setSettings((prev) => ({
              ...prev,
              theme: prev.theme === 'dark' ? 'light' : 'dark',
            }))
          }
          onOpenCircuit={handleOpenCircuitFromHome}
          onCreateNew={handleCreateNewCircuit}
          onRenameCircuit={handleRenameCircuitById}
          onDuplicateCircuit={handleDuplicateCircuit}
          onDeleteCircuit={handleDeleteCircuit}
          onSetMainCircuit={handleSetMainCircuit}
          onImportJson={(jsonText) => {
            const res = handleImportJson(jsonText);
            if (res.ok) {
              openEditorWithAnimation();
              syncUrl(getCircuitPath(activeIdRef.current));
            }
            return res;
          }}
          onOpenAccount={() => setIsAccountOpen(true)}
          onOpenSettings={() => setIsSettingsOpen(true)}
        />
      ) : (
        <>
          <div
            key={`editor-topbar-${editorOpenSeq}`}
            className="animate-editor-topbar shrink-0"
          >
            <TopBar
              circuitName={activeDoc?.name ?? '無題の回路'}
              saveStatus={saveStatus}
              saveError={storageHealth.errorMessage}
              canUndo={past.length > 0}
              canRedo={future.length > 0}
              cloudUser={cloudUser}
              cloudSyncStatus={cloudSyncStatus}
              theme={settings.theme}
              onGoHome={handleGoHome}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onSave={handleSaveCurrent}
              onOpenCircuits={() => {
                flushActiveCircuit();
                setIsCircuitsOpen(true);
              }}
              onOpenSearch={() => setIsSearchOpen(true)}
              onOpenAccount={() => setIsAccountOpen(true)}
              onOpenSettings={() => setIsSettingsOpen(true)}
            />
          </div>

          <main
            key={`editor-stage-${editorOpenSeq}-${circuitSwitchSeq}`}
            className={`relative flex-1 flex flex-col overflow-hidden ${
              circuitSwitchSeq > 0 ? 'animate-circuit-switch' : 'animate-editor-canvas'
            }`}
          >
            <SelectionToolbar
              selectedNodeCount={selectedNodeIds.size}
              selectedWireCount={selectedWireIds.size}
              selectedGroupId={selectedGroupId}
              selectedSingleNodeType={selectedSingleNode?.type ?? null}
              isSingleCustomSelected={selectedSingleNode?.type === 'CUSTOM'}
              canEditSelectedNode={selectedSingleNode !== null}
              isInspectorOpen={singleSelectedNode !== null}
              hasClipboard={clipboard !== null && clipboard.nodes.length > 0}
              theme={settings.theme}
              onToggleInspector={() => setInspectorDismissed((prev) => !prev)}
              onReplaceSelectedGate={(nextType) => {
                if (selectedSingleNode) {
                  handleReplaceGate(selectedSingleNode.id, nextType);
                }
              }}
              onCopy={() => handleCopySelection()}
              onPaste={() => handlePaste()}
              onDuplicate={() => handleDuplicateSelection()}
              onDelete={() => handleDeleteSelection()}
              onGroupSelection={() => handleCreateGroupFromNodes()}
              onBundleSelection={() => handleBundleNodes(selectedNodeIds)}
              onUnpackSelectedCustom={() => {
                if (selectedSingleNode?.type === 'CUSTOM') {
                  handleUnpackCustom(selectedSingleNode.id);
                }
              }}
              onBundleSelectedGroup={() => {
                if (selectedGroupId) handleBundleGroup(selectedGroupId);
              }}
              onDeleteSelectedGroup={() => {
                if (selectedGroupId) handleDeleteGroupOnly(selectedGroupId);
              }}
              onAlignNodes={handleAlignNodes}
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
              onInsertRerouteOnSelectedWire={handleInsertRerouteOnSelectedWire}
              onBranchFromSelectedReroute={() => {
                if (selectedSingleNode?.type === 'REROUTE') {
                  handleBranchFromReroute(selectedSingleNode.id);
                }
              }}
              onDissolveSelectedReroute={() => {
                if (selectedSingleNode?.type === 'REROUTE') {
                  handleDissolveReroute(selectedSingleNode.id);
                }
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
              wireStyle={settings.wireStyle}
              showMinimap={settings.showMinimap}
              theme={settings.theme}
              clockLevel={clockLevel}
              clockRunning={clockRunning}
              clockHz={clockHz}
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
                if (nodeIds.size === 1) {
                  const onlyId = Array.from(nodeIds)[0];
                  const target = present.nodes.find((n) => n.id === onlyId);
                  setInspectorDismissed(shouldAutoDismissInspector(target?.type));
                } else {
                  setInspectorDismissed(shouldAutoDismissInspector());
                }
              }}
              onSelectGroup={(groupId) => {
                setSelectedGroupId(groupId);
                if (groupId) {
                  setSelectedNodeIds(new Set());
                  setSelectedWireIds(new Set());
                  setInspectorDismissed(shouldAutoDismissInspector());
                }
              }}
              onToggleInput={handleToggleInput}
              onToggleClockRunning={handleToggleClockRunning}
              onStepClock={handleStepClock}
              onCycleClockHz={handleCycleClockHz}
              onResetSequential={handleResetSequential}
              onMoveNodesPreview={handleMoveNodesPreview}
              onMoveNodesCommit={handleMoveNodesCommit}
              onMoveGroupPreview={handleMoveGroupPreview}
              onMoveGroupCommit={handleMoveGroupCommit}
              onResizeGroupPreview={handleResizeGroupPreview}
              onResizeGroupCommit={handleResizeGroupCommit}
              onPendingConnectionChange={setPendingConnection}
              onConnectPorts={handleConnectPorts}
              onRewirePorts={handleRewirePorts}
              onPeelWire={handlePeelWire}
              onDropGateAt={handleDropGateAt}
              onOpenContextMenu={setContextMenuTarget}
              onFitView={handleFitView}
              onDeleteWire={(wireId) =>
                handleDeleteSelection(new Set(), new Set([wireId]))
              }
              onInsertRerouteOnWire={handleInsertRerouteOnWire}
              onCreateStarterAndCircuit={handleCreateStarterAndCircuit}
              onOpenHelp={() => setIsHelpOpen(true)}
            />

            {singleSelectedNode && (
              <GateInspector
                node={singleSelectedNode}
                value={simulation.nodeValues[singleSelectedNode.id] ?? 0}
                portValues={simulation.portValues[singleSelectedNode.id] ?? {}}
                theme={settings.theme}
                onToggleInput={handleToggleInput}
                onStepClock={handleStepClock}
                onUpdateLabel={handleUpdateNodeLabel}
                onReplaceGate={handleReplaceGate}
                onUpdateCustomMeta={handleUpdateCustomMeta}
                onSaveCustomToLibrary={handleSaveCustomToLibrary}
                onUnpackCustom={handleUnpackCustom}
                onBranchFromReroute={handleBranchFromReroute}
                onDissolveReroute={handleDissolveReroute}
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
          </main>

          <div
            key={`editor-palette-${editorOpenSeq}`}
            className="animate-editor-palette shrink-0"
          >
            <ComponentPalette
              customLibrary={customLibrary}
              theme={settings.theme}
              onAddGate={(type) => {
                handleAddGateAtViewportCenter(type);
                setInspectorDismissed(shouldAutoDismissInspector(type));
              }}
              onAddCustomBlock={handleAddCustomBlockFromLibrary}
              onDeleteCustomBlock={handleDeleteCustomBlock}
              onDragStartGate={setDraggingPaletteGate}
              onPointerDropGate={handlePointerDropGate}
            />
          </div>

          <ContextMenu
            target={contextMenuTarget}
            targetNodeType={
              contextMenuTarget?.type === 'node' && contextMenuTarget.nodeId
                ? (present.nodes.find((n) => n.id === contextMenuTarget.nodeId)?.type ?? null)
                : null
            }
            hasClipboard={clipboard !== null && clipboard.nodes.length > 0}
            selectedNodeCount={selectedNodeIds.size}
            onClose={() => setContextMenuTarget(null)}
            onEditNode={(nodeId) => {
              setSelectedNodeIds(new Set([nodeId]));
              setSelectedWireIds(new Set());
              setSelectedGroupId(null);
              setInspectorDismissed(false);
            }}
            onReplaceNode={handleReplaceGate}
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
            onAddRerouteAt={(wx, wy) => handleDropGateAt('REROUTE', wx, wy)}
            onInsertRerouteOnWire={handleInsertRerouteOnWire}
            onBranchFromReroute={handleBranchFromReroute}
            onDissolveReroute={handleDissolveReroute}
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
        </>
      )}

      {/* SwipeToast feedback notification (visible on both Home & Editor) */}
      {toastState && (
        <div data-testid="app-swipe-toast" data-home-interactive="true">
          <SwipeToast
            key={toastState.id}
            title={toastState.title}
            description={toastState.description ?? ''}
            icon={
              toastState.tone === 'success' ? (
                <Check
                  className={
                    settings.theme === 'dark' ? 'text-emerald-400' : 'text-emerald-600'
                  }
                  strokeWidth={2.4}
                />
              ) : (
                <Info
                  className={
                    settings.theme === 'dark' ? 'text-amber-400' : 'text-amber-600'
                  }
                  strokeWidth={2.2}
                />
              )
            }
            actionLabel={toastState.actionLabel ?? ''}
            onAction={toastState.onAction}
            onClose={() => {
              const closedId = toastState.id;
              setToastState((prev) => (prev?.id === closedId ? null : prev));
            }}
            background={settings.theme === 'dark' ? '#1E1E22' : '#FFFFFF'}
            color={settings.theme === 'dark' ? '#F4F4F5' : '#18181B'}
            fuseColor={
              toastState.tone === 'success'
                ? settings.theme === 'dark'
                  ? '#10B981'
                  : '#059669'
                : settings.theme === 'dark'
                  ? '#F59E0B'
                  : '#D97706'
            }
            width={364}
            radius={12}
            duration={toastState.duration}
            fuse="bottom"
            pauseOnHover
            closeButton
            dismissible
            className={
              activeView === 'editor'
                ? 'data-[inline=false]:!right-3 data-[inline=false]:!bottom-[calc(178px+env(safe-area-inset-bottom,0px))] max-[600px]:data-[inline=false]:!right-3 max-[600px]:data-[inline=false]:!bottom-[calc(172px+env(safe-area-inset-bottom,0px))] [&_[role=status]]:border [&_[role=status]]:border-[var(--border-strong)] [&_[role=status]]:shadow-[var(--shadow-floating)]'
                : '[&_[role=status]]:border [&_[role=status]]:border-[var(--border-strong)] [&_[role=status]]:shadow-[var(--shadow-floating)]'
            }
          />
        </div>
      )}

      <CircuitsModal
        key={`${activeId}-${isCircuitsOpen}`}
        isOpen={isCircuitsOpen}
        circuits={circuits}
        trash={trash}
        activeSnapshots={snapshots[activeId] ?? []}
        storageHealth={storageHealth}
        cloudUser={cloudUser}
        cloudSyncStatus={cloudSyncStatus}
        activeCircuitId={activeId}
        activeCircuitName={activeDoc?.name ?? '無題の回路'}
        openedAtMap={openedAtMap}
        mainCircuitId={mainCircuitId}
        recentlyDuplicatedId={recentlyDuplicatedId}
        theme={settings.theme}
        onClose={() => setIsCircuitsOpen(false)}
        onOpenAccount={() => {
          setIsCircuitsOpen(false);
          setIsAccountOpen(true);
        }}
        onSetMainCircuit={handleSetMainCircuit}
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

      <CircuitSearchModal
        isOpen={isSearchOpen}
        nodes={present.nodes}
        wires={present.wires}
        groups={present.groups ?? []}
        nodeValues={simulation.nodeValues}
        onSelectNode={handleFocusNode}
        onSelectGroup={handleFocusGroup}
        onClose={() => setIsSearchOpen(false)}
      />

      <AccountModal
        isOpen={isAccountOpen}
        user={cloudUser}
        authLoading={authLoading}
        syncStatus={cloudSyncStatus}
        syncError={cloudSyncError}
        lastSyncedAt={lastCloudSyncedAt}
        circuitCount={circuits.length}
        customBlockCount={customLibrary.length}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onSyncNow={handleSyncNow}
        onClose={() => setIsAccountOpen(false)}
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
        theme={settings.theme}
        onClose={() => setIsHelpOpen(false)}
      />
    </div>
  );
}
