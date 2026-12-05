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
import { ChallengePanel } from './components/ChallengePanel';
import {
  CircuitCanvas,
  type ContextMenuTarget,
  type InteractionMode,
} from './components/CircuitCanvas';
import { CircuitSearchModal } from './components/CircuitSearchModal';
import { CircuitsModal } from './components/CircuitsModal';
import { ComponentPalette } from './components/ComponentPalette';
import { ConfirmDeleteModal } from './components/ConfirmDeleteModal';
import { ContextMenu } from './components/ContextMenu';
import {
  CustomCircuitModal,
  type CustomCircuitModalSubmit,
} from './components/CustomCircuitModal';
import { GateInspector } from './components/GateInspector';
import { GroupInspector } from './components/GroupInspector';
import { HelpModal } from './components/HelpModal';
import { HomeScreen } from './components/HomeScreen';
import { SelectionToolbar } from './components/SelectionToolbar';
import { SettingsModal } from './components/SettingsModal';
import { ShareCircuitModal } from './components/ShareCircuitModal';
import { SharedCircuitInfoCard } from './components/SharedCircuitInfoCard';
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
  clampZoom,
  computeFocusViewportForBounds,
  computeSelectionWorldBounds,
} from './utils/canvasInteraction';
import { getStageCode } from './utils/challengeCampaign';
import {
  bundleNodesIntoCustomBlock,
  cloneNode,
  connectPorts,
  copySelectionToClipboard,
  countLinkedCustomInstances,
  createEmptyGroupAt,
  createGroupForNodes,
  createNode,
  deleteNodesAndWires,
  dissolveRerouteNode,
  evaluateWirePoint,
  extractSubCircuitForEditing,
  findWireNearPoint,
  fitGroupToNodes,
  generateId,
  getNodesInsideGroup,
  getPortWorldPosition,
  insertRerouteOnWire,
  instantiateCustomBlockNode,
  parseCircuitJson,
  pasteFromClipboard,
  previewCustomBlockBundle,
  propagateCustomBlockUpdate,
  rebuildCustomBlockFromSubCircuit,
  replaceGateType,
  rewireConnection,
  serializeAllCircuitsJson,
  serializeCircuitJson,
  stripCustomBlockLibraryId,
  unpackCustomBlock,
  type CustomBlockBundlePreview,
} from './utils/circuitOps';
import type {
  ChallengeGradeResult,
  ChallengeProgressMap,
  ChallengeProgressRecord,
} from './types/challenge';
import {
  countChallengeLogicGates,
  createEmptyChallengeProgress,
  createInitialChallengeCircuit,
  ensureChallengeFixedPins,
  getChallengeById,
  getChallengeGateRestrictionReason,
  gradeChallengeCircuit,
  isFixedChallengeNode,
  isGateAllowedInChallenge,
  mergeChallengeProgressMaps,
} from './utils/challenges';
import {
  computeChallengeProgressFingerprint,
  loadChallengeProgress,
  saveChallengeProgress,
} from './utils/challengeStorage';
import {
  deleteCloudCircuit,
  deleteCloudCustomBlock,
  ensureUserWorkspace,
  subscribeUserChallengeProgress,
  subscribeUserCircuits,
  subscribeUserCustomBlocks,
  upsertCloudChallengeProgress,
  upsertCloudCircuit,
  upsertCloudCustomBlock,
} from './utils/cloudSync';
import {
  CUSTOM_IC_LIMITS,
  countLibraryUsageAcrossCircuits,
  detachDeletedLibraryIdInState,
  renameCustomLibraryItemInState,
  validateCustomBlockCandidate,
  wouldCreateCircularDependency,
} from './utils/customBlockValidation';
import { GATE_DEFINITIONS, getNodeDefinition } from './utils/gates';
import type { SharedCircuitRecord } from './types/share';
import {
  getChallengePath,
  getCircuitPath,
  getSharePath,
  HOME_PATH,
  parseAppRoute,
} from './utils/routes';
import {
  buildCloudShareUrl,
  decodeShareTokenToCircuit,
} from './utils/shareCodec';
import {
  fetchCloudSharedCircuit,
  fetchMySharedCircuits,
  fetchPublicSharedCircuits,
  fetchUserLikedStatus,
  incrementSharedCircuitForkCount,
  toggleSharedCircuitLike,
} from './utils/shareService';
import { simulateCircuit } from './utils/simulation';
import {
  clearActiveDraft,
  createStarterCircuits,
  healStarterCircuits,
  isSampleCircuitId,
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
  initialChallengeId: string | null;
  initialChallengeProgress: ChallengeProgressMap;
  initialShareRoute:
    | { kind: 'share'; shareId: string }
    | { kind: 'shareUrl'; token: string }
    | null;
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
  const rawDraft = loadActiveDraft();
  const draft = rawDraft && isSampleCircuitId(rawDraft.circuitId) ? null : rawDraft;
  if (rawDraft && isSampleCircuitId(rawDraft.circuitId)) {
    clearActiveDraft();
  }
  const reconciled = reconcileDraftRecovery(recovery.circuits, draft);
  const lastId = loadActiveCircuitId();
  const trash = loadTrash();

  // Always heal sample_* template circuits to their canonical definitions
  let circuits = healStarterCircuits(reconciled.circuits);
  let initialWriteOk = true;
  let initialWriteError: string | undefined;

  if (reconciled.restoredDraftCircuitId) {
    const res = persistCircuits(circuits);
    initialWriteOk = res.ok;
    initialWriteError = res.error;
    clearActiveDraft();
  } else {
    // Persist healed starter copies if any local sample had been altered previously
    persistCircuits(circuits);
  }

  let activeId =
    (reconciled.restoredDraftCircuitId &&
      circuits.some((c) => c.id === reconciled.restoredDraftCircuitId) &&
      reconciled.restoredDraftCircuitId) ||
    (lastId && circuits.some((c) => c.id === lastId) ? lastId : circuits[0]?.id ?? '');

  let initialView: 'home' | 'editor' = 'home';
  let initialChallengeId: string | null = null;
  let initialShareRoute:
    | { kind: 'share'; shareId: string }
    | { kind: 'shareUrl'; token: string }
    | null = null;
  let initialPendingRouteId: string | null = null;
  let initialUrlToReplace: string | null = null;
  const initialChallengeProgress = loadChallengeProgress();

  if (typeof window !== 'undefined') {
    const initialRoute = parseAppRoute(
      window.location.pathname,
      window.location.hash,
    );
    if (initialRoute.kind === 'share' || initialRoute.kind === 'shareUrl') {
      initialShareRoute = initialRoute;
      initialView = 'editor';
    } else if (initialRoute.kind === 'new') {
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
    } else if (initialRoute.kind === 'challenge') {
      const matchedChallenge = getChallengeById(initialRoute.challengeId);
      if (matchedChallenge) {
        initialChallengeId = matchedChallenge.id;
        initialView = 'editor';
        const canonical = getChallengePath(matchedChallenge.slug);
        if (window.location.pathname !== canonical) {
          initialUrlToReplace = canonical;
        }
      }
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
    initialChallengeId,
    initialChallengeProgress,
    initialShareRoute,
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
 * Keep the floating inspector dismissed by default when selecting or placing a gate
 * so the canvas stays clean and unobstructed. Users can open it on demand via the
 * toolbar "編集" button or right-click context menu.
 */
function shouldAutoDismissInspector(_nodeType?: GateType): boolean {
  return true;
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

  const [challengeProgress, setChallengeProgress] =
    useState<ChallengeProgressMap>(boot.initialChallengeProgress);
  const [activeChallengeId, setActiveChallengeId] = useState<string | null>(
    boot.initialChallengeId,
  );
  const [gradeResult, setGradeResult] = useState<ChallengeGradeResult | null>(
    null,
  );
  const [gradeRunSeq, setGradeRunSeq] = useState(0);
  const [isDirtySinceGrade, setIsDirtySinceGrade] = useState(false);

  const activeDoc = useMemo(
    () => circuits.find((c) => c.id === activeId) ?? circuits[0],
    [circuits, activeId],
  );

  const activeChallenge = useMemo(
    () => (activeChallengeId ? (getChallengeById(activeChallengeId) ?? null) : null),
    [activeChallengeId],
  );

  const [present, setPresent] = useState<CircuitState>(() => {
    if (boot.initialChallengeId) {
      const ch = getChallengeById(boot.initialChallengeId);
      if (ch) {
        const saved = boot.initialChallengeProgress[ch.id];
        if (saved && saved.draftNodes.length > 0) {
          const ensured = ensureChallengeFixedPins(
            ch,
            saved.draftNodes,
            saved.draftWires,
          );
          return { nodes: ensured.nodes, wires: ensured.wires };
        }
        return createInitialChallengeCircuit(ch);
      }
    }
    return {
      nodes: activeDoc?.nodes ?? [],
      wires: activeDoc?.wires ?? [],
      ...(activeDoc?.groups && activeDoc.groups.length > 0
        ? { groups: activeDoc.groups }
        : {}),
    };
  });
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
    if (`${window.location.pathname}${window.location.hash}` === path) return;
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
  const [pendingCustomBundle, setPendingCustomBundle] = useState<{
    targetNodeIds: Set<string>;
    preview: CustomBlockBundlePreview;
  } | null>(null);
  const [pendingDeleteCustomBlock, setPendingDeleteCustomBlock] =
    useState<CustomBlockLibraryItem | null>(null);
  const [subCircuitEdit, setSubCircuitEdit] = useState<{
    source: 'node' | 'library';
    nodeId?: string;
    libraryId?: string;
    title: string;
    memo?: string;
    parentPresent: CircuitState;
    parentPast: CircuitState[];
    parentFuture: CircuitState[];
    parentViewport: ViewportState;
    linkedInstanceCount: number;
  } | null>(null);
  const subCircuitEditRef = useRef(subCircuitEdit);
  subCircuitEditRef.current = subCircuitEdit;
  const [activeSharedRecord, setActiveSharedRecord] =
    useState<SharedCircuitRecord | null>(null);
  const activeSharedRecordRef = useRef<SharedCircuitRecord | null>(null);
  activeSharedRecordRef.current = activeSharedRecord;
  const [sharedRouteStatus, setSharedRouteStatus] = useState<
    'idle' | 'loading' | 'error'
  >(boot.initialShareRoute ? 'loading' : 'idle');
  const [sharedRouteError, setSharedRouteError] = useState<string | null>(null);
  const [sharedInfoOpen, setSharedInfoOpen] = useState(false);

  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [shareModalTargetCircuit, setShareModalTargetCircuit] =
    useState<CircuitDocument | null>(null);
  const [shareModalOverrideShare, setShareModalOverrideShare] =
    useState<SharedCircuitRecord | null>(null);

  const [communityCircuits, setCommunityCircuits] = useState<SharedCircuitRecord[]>([]);
  const [mySharedCircuits, setMySharedCircuits] = useState<SharedCircuitRecord[]>([]);
  const [likedShareIds, setLikedShareIds] = useState<Set<string>>(() => new Set());
  const [communityLoading, setCommunityLoading] = useState(false);
  const [communityError, setCommunityError] = useState<string | null>(null);

  const isReadOnlyTemplate =
    Boolean(activeSharedRecord) ||
    sharedRouteStatus !== 'idle' ||
    (!activeChallengeId && !subCircuitEdit && isSampleCircuitId(activeId));
  const isReadOnlyTemplateRef = useRef(isReadOnlyTemplate);
  isReadOnlyTemplateRef.current = isReadOnlyTemplate;
  const forkTemplateActionRef = useRef<() => void>(() => {});
  const [inspectorDismissed, setInspectorDismissed] = useState(true);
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
  const cloudChallengeSyncTimerRef = useRef<number | null>(null);
  const isDirtyRef = useRef(false);

  // Refs for synchronous flush / diff cloud sync without stale closures
  const circuitsRef = useRef(circuits);
  const activeIdRef = useRef(activeId);
  const activeChallengeIdRef = useRef<string | null>(activeChallengeId);
  const challengeProgressRef = useRef<ChallengeProgressMap>(challengeProgress);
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
  const knownCloudChallengeIdsRef = useRef<Set<string>>(new Set());
  const inFlightCircuitUploadsRef = useRef<Set<string>>(new Set());
  const inFlightBlockUploadsRef = useRef<Set<string>>(new Set());
  const inFlightChallengeUploadsRef = useRef<Set<string>>(new Set());
  const syncedCircuitFpRef = useRef<Map<string, string>>(new Map());
  const syncedBlockFpRef = useRef<Map<string, string>>(new Map());
  const syncedChallengeFpRef = useRef<Map<string, string>>(new Map());
  const pendingCloudCircuitIdsRef = useRef<Set<string>>(new Set());
  const pendingCloudChallengeIdsRef = useRef<Set<string>>(new Set());
  const starterFingerprintsRef = useRef<Map<string, string> | null>(null);
  if (!starterFingerprintsRef.current) {
    starterFingerprintsRef.current = buildStarterFingerprintMap(createStarterCircuits());
  }
  circuitsRef.current = circuits;
  activeIdRef.current = activeId;
  activeChallengeIdRef.current = activeChallengeId;
  challengeProgressRef.current = challengeProgress;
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

  const pushChallengeProgressToCloud = useCallback(
    async (record: ChallengeProgressRecord, options?: { force?: boolean }) => {
      const user = cloudUserRef.current;
      if (!user) return;
      if (inFlightChallengeUploadsRef.current.has(record.challengeId)) return;
      const fp = computeChallengeProgressFingerprint(record);
      if (
        !options?.force &&
        syncedChallengeFpRef.current.get(record.challengeId) === fp
      ) {
        return;
      }

      inFlightChallengeUploadsRef.current.add(record.challengeId);
      try {
        setCloudSyncStatus('syncing');
        await ensureCloudWorkspaceReady(user);
        const known = knownCloudChallengeIdsRef.current.has(record.challengeId);
        await upsertCloudChallengeProgress(user.uid, record, known);
        knownCloudChallengeIdsRef.current.add(record.challengeId);
        syncedChallengeFpRef.current.set(record.challengeId, fp);
        pendingCloudChallengeIdsRef.current.delete(record.challengeId);
        setCloudSyncStatus('synced');
        setCloudSyncError(null);
        setLastCloudSyncedAt(Date.now());
      } catch {
        setCloudSyncStatus('error');
        setCloudSyncError('課題の進捗同期に失敗しました');
      } finally {
        inFlightChallengeUploadsRef.current.delete(record.challengeId);
      }
    },
    [ensureCloudWorkspaceReady],
  );

  const flushPendingChallengeCloudSync = useCallback(async () => {
    if (cloudChallengeSyncTimerRef.current !== null) {
      window.clearTimeout(cloudChallengeSyncTimerRef.current);
      cloudChallengeSyncTimerRef.current = null;
    }
    const user = cloudUserRef.current;
    if (!user || pendingCloudChallengeIdsRef.current.size === 0) return;

    const queuedIds = Array.from(pendingCloudChallengeIdsRef.current);
    pendingCloudChallengeIdsRef.current.clear();

    const recordsToSync = queuedIds
      .map((id) => challengeProgressRef.current[id])
      .filter((r): r is ChallengeProgressRecord => Boolean(r));

    if (recordsToSync.length === 0) return;
    await Promise.all(
      recordsToSync.map((record) => pushChallengeProgressToCloud(record)),
    );
  }, [pushChallengeProgressToCloud]);

  const scheduleCloudChallengeSync = useCallback(
    (record: ChallengeProgressRecord) => {
      if (!cloudUserRef.current) return;
      const fp = computeChallengeProgressFingerprint(record);
      if (syncedChallengeFpRef.current.get(record.challengeId) === fp) {
        pendingCloudChallengeIdsRef.current.delete(record.challengeId);
        return;
      }
      pendingCloudChallengeIdsRef.current.add(record.challengeId);
      if (cloudChallengeSyncTimerRef.current !== null) {
        window.clearTimeout(cloudChallengeSyncTimerRef.current);
      }
      cloudChallengeSyncTimerRef.current = window.setTimeout(() => {
        cloudChallengeSyncTimerRef.current = null;
        void flushPendingChallengeCloudSync();
      }, CLOUD_SYNC_DEBOUNCE_MS);
    },
    [flushPendingChallengeCloudSync],
  );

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
        if (cloudChallengeSyncTimerRef.current !== null) {
          window.clearTimeout(cloudChallengeSyncTimerRef.current);
          cloudChallengeSyncTimerRef.current = null;
        }
        cloudUserRef.current = null;
        workspaceReadyUidRef.current = null;
        workspaceInitPromiseRef.current = null;
        knownCloudCircuitIdsRef.current = new Set();
        knownCloudBlockIdsRef.current = new Set();
        knownCloudChallengeIdsRef.current = new Set();
        inFlightCircuitUploadsRef.current.clear();
        inFlightBlockUploadsRef.current.clear();
        inFlightChallengeUploadsRef.current.clear();
        syncedCircuitFpRef.current.clear();
        syncedBlockFpRef.current.clear();
        syncedChallengeFpRef.current.clear();
        pendingCloudCircuitIdsRef.current.clear();
        pendingCloudChallengeIdsRef.current.clear();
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
    let unsubChallenges: (() => void) | null = null;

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

            const { merged: rawMerged, toUpload } = mergeCloudAndLocalCircuits(
              circuitsRef.current,
              cloudDocs,
            );
            const merged = healStarterCircuits(rawMerged);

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

        unsubChallenges = subscribeUserChallengeProgress(
          cloudUser.uid,
          (cloudProgressMap, challengeIds, meta) => {
            if (cancelled) return;
            knownCloudChallengeIdsRef.current = new Set(challengeIds);

            if (!meta.hasPendingWrites) {
              for (const rec of Object.values(cloudProgressMap)) {
                syncedChallengeFpRef.current.set(
                  rec.challengeId,
                  computeChallengeProgressFingerprint(rec),
                );
              }
            }

            const merged = mergeChallengeProgressMaps(
              challengeProgressRef.current,
              cloudProgressMap,
            );
            challengeProgressRef.current = merged;
            setChallengeProgress(merged);
            saveChallengeProgress(merged);

            if (meta.fromCache || meta.hasPendingWrites) {
              return;
            }

            const plannedChallenges = Object.values(merged).filter((rec) => {
              if (inFlightChallengeUploadsRef.current.has(rec.challengeId)) {
                return false;
              }
              const fp = computeChallengeProgressFingerprint(rec);
              if (syncedChallengeFpRef.current.get(rec.challengeId) === fp) {
                return false;
              }
              return (
                rec.status !== 'untouched' ||
                rec.hintsRevealed > 0 ||
                rec.draftWires.length > 0 ||
                challengeIds.has(rec.challengeId)
              );
            });

            if (plannedChallenges.length > 0) {
              for (const rec of plannedChallenges) {
                inFlightChallengeUploadsRef.current.add(rec.challengeId);
              }
              void Promise.all(
                plannedChallenges.map((rec) => {
                  const fp = computeChallengeProgressFingerprint(rec);
                  return upsertCloudChallengeProgress(
                    cloudUser.uid,
                    rec,
                    challengeIds.has(rec.challengeId),
                  )
                    .then(() => {
                      knownCloudChallengeIdsRef.current.add(rec.challengeId);
                      syncedChallengeFpRef.current.set(rec.challengeId, fp);
                      pendingCloudChallengeIdsRef.current.delete(rec.challengeId);
                    })
                    .finally(() => {
                      inFlightChallengeUploadsRef.current.delete(rec.challengeId);
                    });
                }),
              ).catch(() => {
                if (!cancelled) {
                  setCloudSyncStatus('error');
                  setCloudSyncError('課題進捗のアップロードに失敗しました');
                }
              });
            }
          },
          () => {
            if (!cancelled) {
              setCloudSyncStatus('error');
              setCloudSyncError('課題進捗の同期に失敗しました');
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
      unsubChallenges?.();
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
      if (subCircuitEditRef.current) {
        return circuitsRef.current;
      }
      if (autosaveTimerRef.current !== null) {
        window.clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }

      const activeChId = activeChallengeIdRef.current;
      if (activeChId) {
        const challenge = getChallengeById(activeChId);
        if (!challenge) return circuitsRef.current;

        if (!isDirtyRef.current && !options?.forceWrite) {
          if (options?.immediateCloud) {
            void flushPendingChallengeCloudSync();
          }
          return circuitsRef.current;
        }

        const latestState = presentRef.current;
        const ensured = ensureChallengeFixedPins(
          challenge,
          latestState.nodes,
          latestState.wires,
        );
        const base =
          challengeProgressRef.current[challenge.id] ??
          createEmptyChallengeProgress(challenge);
        const logicGateCount = countChallengeLogicGates(challenge, ensured.nodes);
        const hasProgress =
          logicGateCount > 0 ||
          ensured.wires.length > 0 ||
          base.hintsRevealed > 0;
        const nextStatus =
          base.status === 'cleared'
            ? 'cleared'
            : hasProgress
              ? 'in_progress'
              : 'untouched';

        const nextRecord: ChallengeProgressRecord = {
          ...base,
          status: nextStatus,
          draftNodes: ensured.nodes,
          draftWires: ensured.wires,
          updatedAt: Date.now(),
        };

        const nextMap: ChallengeProgressMap = {
          ...challengeProgressRef.current,
          [challenge.id]: nextRecord,
        };
        challengeProgressRef.current = nextMap;
        setChallengeProgress(nextMap);
        isDirtyRef.current = false;
        const savedOk = saveChallengeProgress(nextMap);
        setSaveStatus(savedOk ? 'saved' : 'error');

        if (
          cloudUserRef.current &&
          (nextRecord.status !== 'untouched' ||
            knownCloudChallengeIdsRef.current.has(challenge.id))
        ) {
          if (options?.immediateCloud || options?.forceWrite) {
            void pushChallengeProgressToCloud(nextRecord);
          } else {
            scheduleCloudChallengeSync(nextRecord);
          }
        }
        return circuitsRef.current;
      }

      const currentId = activeIdRef.current;
      const latestState = presentRef.current;
      const currentList = circuitsRef.current;

      // Never overwrite read-only sample_* template circuits
      if (isSampleCircuitId(currentId)) {
        isDirtyRef.current = false;
        clearActiveDraft();
        setSaveStatus('saved');
        return currentList;
      }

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
    [
      flushPendingChallengeCloudSync,
      flushPendingCloudSync,
      persistWorkspace,
      pushChallengeProgressToCloud,
      scheduleCloudChallengeSync,
      scheduleCloudCircuitSync,
    ],
  );

  const markDirtyAndScheduleAutosave = useCallback(
    (nextState: CircuitState) => {
      presentRef.current = nextState;
      if (subCircuitEditRef.current || isReadOnlyTemplateRef.current) {
        return;
      }
      isDirtyRef.current = true;
      setSaveStatus('saving');

      if (activeChallengeIdRef.current) {
        setIsDirtySinceGrade(true);
      } else {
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
      }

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
          const healedIdbCircuits = healStarterCircuits(idbData.circuits);
          circuitsRef.current = healedIdbCircuits;
          trashRef.current = idbData.trash;
          snapshotsRef.current = idbData.snapshots;
          setCircuits(healedIdbCircuits);
          setTrash(idbData.trash);
          setSnapshots(idbData.snapshots);

          const target =
            healedIdbCircuits.find((c) => c.id === idbData.activeId) ??
            healedIdbCircuits[0];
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
          persistCircuits(healedIdbCircuits);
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
      } else {
        if (pendingCloudCircuitIdsRef.current.size > 0) {
          void flushPendingCloudSync();
        }
        if (pendingCloudChallengeIdsRef.current.size > 0) {
          void flushPendingChallengeCloudSync();
        }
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
      if (cloudChallengeSyncTimerRef.current !== null) {
        window.clearTimeout(cloudChallengeSyncTimerRef.current);
      }
    };
  }, [flushActiveCircuit, flushPendingChallengeCloudSync, flushPendingCloudSync]);

  useEffect(() => {
    saveSettings(settings);
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = settings.theme;
      document.documentElement.classList.toggle('dark', settings.theme === 'dark');
      const themeColorMeta = document.querySelector('meta[name="theme-color"]');
      if (themeColorMeta) {
        themeColorMeta.setAttribute(
          'content',
          settings.theme === 'dark' ? '#171D2B' : '#F3F5FA',
        );
      }
    }
  }, [settings]);

  const notifyReadOnlyTemplate = useCallback(() => {
    showToast('テンプレートは閲覧専用です', {
      description: '自由に編集するにはマイ回路へ複製してください',
      actionLabel: '複製して編集',
      onAction: () => forkTemplateActionRef.current(),
      duration: 4200,
    });
  }, [showToast]);

  const commitState = useCallback(
    (next: CircuitState) => {
      if (isReadOnlyTemplateRef.current) {
        notifyReadOnlyTemplate();
        return;
      }
      setPast((prev) => [...prev.slice(-(MAX_HISTORY - 1)), present]);
      setFuture([]);
      setPresent(next);
      markDirtyAndScheduleAutosave(next);
    },
    [markDirtyAndScheduleAutosave, notifyReadOnlyTemplate, present],
  );

  const handleUndo = useCallback(() => {
    if (isReadOnlyTemplateRef.current || past.length === 0) return;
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
    if (isReadOnlyTemplateRef.current || future.length === 0) return;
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
    if (isReadOnlyTemplateRef.current) {
      notifyReadOnlyTemplate();
      return;
    }
    if (activeChallengeIdRef.current) {
      flushActiveCircuit({ forceWrite: true, immediateCloud: true });
      showToast('課題の解答ドラフトを保存しました');
      return;
    }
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
    const rightPad =
      activeChallengeIdRef.current && width >= 900 ? 376 : sidePad;
    const topPad = 48;
    const bottomPad = settings.showMinimap && width >= 640 ? 136 : 84;
    const usableW = Math.max(200, width - sidePad - rightPad);
    const usableH = Math.max(180, height - topPad - bottomPad);
    const zoom = Math.min(
      1.18,
      Math.max(0.22, Math.min(usableW / contentW, usableH / contentH)),
    );
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const targetCenterX = sidePad + usableW / 2;
    const targetCenterY = topPad + usableH / 2;

    setViewport({
      zoom,
      x: targetCenterX - cx * zoom,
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
  }, [
    activeView,
    activeId,
    activeChallengeId,
    editorOpenSeq,
    circuitSwitchSeq,
    subCircuitEdit,
    handleFitView,
  ]);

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

  const handleFocusSelection = useCallback(() => {
    const bounds = computeSelectionWorldBounds(
      present.nodes,
      present.wires,
      present.groups ?? [],
      selectedNodeIds,
      selectedWireIds,
      selectedGroupId,
    );
    if (!bounds) {
      handleFitView();
      return;
    }
    const el = document.querySelector('[data-testid="circuit-canvas"]');
    const rect = el?.getBoundingClientRect();
    const width = rect?.width || window.innerWidth;
    const height = rect?.height || window.innerHeight - 112;
    setViewport(
      computeFocusViewportForBounds(bounds, { width, height }, {
        paddingPx: 100,
        maxFocusZoom: 1.05,
        minFocusZoom: 0.55,
      }),
    );
  }, [
    handleFitView,
    present.groups,
    present.nodes,
    present.wires,
    selectedGroupId,
    selectedNodeIds,
    selectedWireIds,
  ]);

  const handleSetZoom = useCallback((targetZoom: number) => {
    const el = document.querySelector('[data-testid="circuit-canvas"]');
    const rect = el?.getBoundingClientRect();
    const cx = (rect?.width || window.innerWidth) / 2;
    const cy = (rect?.height || window.innerHeight - 112) / 2;
    const nextZoom = clampZoom(targetZoom);
    setViewport((prev) => {
      const worldX = (cx - prev.x) / prev.zoom;
      const worldY = (cy - prev.y) / prev.zoom;
      return {
        zoom: nextZoom,
        x: cx - worldX * nextZoom,
        y: cy - worldY * nextZoom,
      };
    });
  }, []);

  // Fit starter view on initial mount
  useEffect(() => {
    handleFitView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAddGateAtViewportCenter = useCallback(
    (type: GateType) => {
      if (activeChallengeIdRef.current) {
        const ch = getChallengeById(activeChallengeIdRef.current);
        if (ch && !isGateAllowedInChallenge(ch, type)) {
          showToast(
            getChallengeGateRestrictionReason(ch, type) ??
              'この課題ではこの部品は使用できません',
          );
          return;
        }
      }
      const el = document.querySelector('[data-testid="circuit-canvas"]');
      const rect = el?.getBoundingClientRect();
      const width = rect?.width || window.innerWidth;
      const height = rect?.height || window.innerHeight - 112;

      const usableCenterScreenX =
        activeChallengeIdRef.current && width >= 900
          ? (width - 360) / 2
          : width / 2;
      const baseCenterX = (usableCenterScreenX - viewport.x) / viewport.zoom;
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
    [
      commitState,
      present.groups,
      present.nodes,
      present.wires,
      settings.snapToGrid,
      showToast,
      viewport,
    ],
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
      if (activeChallengeIdRef.current) {
        const ch = getChallengeById(activeChallengeIdRef.current);
        if (ch && !isGateAllowedInChallenge(ch, type)) {
          setDraggingPaletteGate(null);
          showToast(
            getChallengeGateRestrictionReason(ch, type) ??
              'この課題ではこの部品は使用できません',
          );
          return;
        }
      }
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
      showToast,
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
      const nextState: CircuitState = {
        nodes: nextNodes,
        wires: present.wires,
        ...(present.groups ? { groups: present.groups } : {}),
      };
      // In read-only template mode, allow live ephemeral switch toggling without persisting edits
      if (isReadOnlyTemplateRef.current) {
        presentRef.current = nextState;
        setPresent(nextState);
        return;
      }
      commitState(nextState);
    },
    [commitState, present.groups, present.nodes, present.wires],
  );

  const handleUpdateNodeLabel = useCallback(
    (nodeId: string, label: string) => {
      if (activeChallengeIdRef.current) {
        const ch = getChallengeById(activeChallengeIdRef.current);
        if (ch && isFixedChallengeNode(ch, nodeId)) {
          showToast('課題の固定ピン名は変更できません');
          return;
        }
      }
      const nextNodes = present.nodes.map((n) =>
        n.id === nodeId ? { ...n, label } : n,
      );
      commitState({
        nodes: nextNodes,
        wires: present.wires,
        ...(present.groups ? { groups: present.groups } : {}),
      });
    },
    [commitState, present.groups, present.nodes, present.wires, showToast],
  );

  const handleUpdateNodeRomData = useCallback(
    (nodeId: string, romData: number[]) => {
      const nextNodes = present.nodes.map((n) =>
        n.id === nodeId && n.type === 'ROM16'
          ? { ...n, romData: romData.slice(0, 16).map((v) => v & 0xff) }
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

  const handleUpdateCustomPinLabel = useCallback(
    (
      nodeId: string,
      direction: 'in' | 'out',
      portId: string,
      label: string,
    ) => {
      const clean = label.slice(0, 6);
      const nextNodes = present.nodes.map((n) => {
        if (n.id !== nodeId || n.type !== 'CUSTOM' || !n.custom) return n;
        return {
          ...n,
          custom: {
            ...n.custom,
            inputs:
              direction === 'in'
                ? n.custom.inputs.map((p) =>
                    p.portId === portId ? { ...p, label: clean } : p,
                  )
                : n.custom.inputs,
            outputs:
              direction === 'out'
                ? n.custom.outputs.map((p) =>
                    p.portId === portId ? { ...p, label: clean } : p,
                  )
                : n.custom.outputs,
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

  const handleOpenCustomBundleModal = useCallback(
    (
      targetIds: Set<string>,
      options?: { title?: string; memo?: string },
    ) => {
      if (isReadOnlyTemplateRef.current) {
        notifyReadOnlyTemplate();
        return;
      }
      if (activeChallengeIdRef.current) {
        showToast('課題モードではオリジナル回路を作成できません');
        return;
      }
      const res = previewCustomBlockBundle(present, targetIds, options);
      if (!res.ok) {
        showToast(res.error);
        return;
      }
      setPendingCustomBundle({
        targetNodeIds: new Set(targetIds),
        preview: res.preview,
      });
    },
    [notifyReadOnlyTemplate, present, showToast],
  );

  const handleConfirmCustomBundle = useCallback(
    (submit: CustomCircuitModalSubmit) => {
      if (!pendingCustomBundle) return;
      const validation = validateCustomBlockCandidate({
        state: present,
        selectedNodeIds: pendingCustomBundle.targetNodeIds,
        customLibrary: customLibraryRef.current,
        editingLibraryId: subCircuitEditRef.current?.libraryId,
        inputOverrides: submit.inputOverrides,
        outputOverrides: submit.outputOverrides,
        title: submit.title,
      });
      if (!validation.canCreate) {
        showToast(
          validation.errors[0]?.message ?? 'この選択範囲はカスタムICにできません',
        );
        return;
      }
      const libraryId = submit.saveToLibrary ? generateId('ic') : undefined;
      const res = bundleNodesIntoCustomBlock(
        present,
        pendingCustomBundle.targetNodeIds,
        {
          title: submit.title.trim().slice(0, CUSTOM_IC_LIMITS.MAX_TITLE_LENGTH),
          memo: submit.memo?.trim().slice(0, CUSTOM_IC_LIMITS.MAX_MEMO_LENGTH),
          libraryId,
          inputOverrides: submit.inputOverrides,
          outputOverrides: submit.outputOverrides,
          snap: settings.snapToGrid,
        },
      );
      setPendingCustomBundle(null);
      if (!res.ok || !res.customNode.custom) {
        showToast(res.ok ? 'オリジナル回路の作成に失敗しました' : res.error);
        return;
      }

      commitState(res.state);
      setSelectedNodeIds(new Set([res.customNode.id]));
      setSelectedWireIds(new Set());
      setSelectedGroupId(null);
      setInspectorDismissed(shouldAutoDismissInspector('CUSTOM'));

      if (submit.saveToLibrary && libraryId) {
        const pureBlock = stripCustomBlockLibraryId(res.customNode.custom);
        const item: CustomBlockLibraryItem = {
          id: libraryId,
          title: pureBlock.title || 'オリジナル回路',
          ...(pureBlock.memo ? { memo: pureBlock.memo } : {}),
          block: pureBlock,
          updatedAt: Date.now(),
        };
        const nextLib = [item, ...customLibraryRef.current];
        customLibraryRef.current = nextLib;
        setCustomLibrary(nextLib);
        saveCustomBlockLibrary(nextLib);
        if (cloudUserRef.current) {
          void pushCustomBlockToCloud(item);
        }
        showToast(`「${item.title}」を作成し、マイICライブラリに登録しました`, {
          tone: 'success',
        });
      } else {
        showToast(`オリジナル回路「${res.customNode.custom.title}」を作成しました`, {
          tone: 'success',
        });
      }
    },
    [
      commitState,
      pendingCustomBundle,
      present,
      pushCustomBlockToCloud,
      settings.snapToGrid,
      showToast,
    ],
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
      handleOpenCustomBundleModal(new Set(inside.map((n) => n.id)), {
        title: group.title,
        memo: group.memo,
      });
    },
    [handleOpenCustomBundleModal, present.groups, present.nodes, showToast],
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

      const existingLibId = target.custom.libraryId;
      const existingMatch = existingLibId
        ? customLibraryRef.current.find((it) => it.id === existingLibId)
        : undefined;
      const itemId = existingMatch ? existingMatch.id : generateId('ic');
      const pureBlock = stripCustomBlockLibraryId(target.custom);

      const item: CustomBlockLibraryItem = {
        id: itemId,
        title: pureBlock.title || 'オリジナル回路',
        ...(pureBlock.memo ? { memo: pureBlock.memo } : {}),
        block: pureBlock,
        updatedAt: Date.now(),
      };

      const nextLib = existingMatch
        ? customLibraryRef.current.map((it) => (it.id === itemId ? item : it))
        : [item, ...customLibraryRef.current];
      customLibraryRef.current = nextLib;
      setCustomLibrary(nextLib);
      saveCustomBlockLibrary(nextLib);

      if (!existingLibId) {
        const linkedNodes = present.nodes.map((n) =>
          n.id === nodeId && n.custom
            ? { ...n, custom: { ...n.custom, libraryId: itemId } }
            : n,
        );
        commitState({
          nodes: linkedNodes,
          wires: present.wires,
          ...(present.groups ? { groups: present.groups } : {}),
        });
      }

      if (cloudUserRef.current) {
        void pushCustomBlockToCloud(item);
      }
      showToast(
        existingMatch
          ? `マイIC「${item.title}」を更新しました`
          : `「${item.title}」をマイICライブラリに登録しました`,
        { tone: 'success' },
      );
    },
    [commitState, present.groups, present.nodes, present.wires, pushCustomBlockToCloud, showToast],
  );

  const handleEnterSubCircuitEditFromNode = useCallback(
    (nodeId: string) => {
      if (subCircuitEditRef.current) return;
      const target = present.nodes.find((n) => n.id === nodeId);
      if (!target || target.type !== 'CUSTOM' || !target.custom) return;
      flushActiveCircuit();

      const extracted = extractSubCircuitForEditing(target.custom);
      const libId = target.custom.libraryId;
      const linkedCount = libId ? countLinkedCustomInstances(present, libId) : 1;

      const session = {
        source: 'node' as const,
        nodeId: target.id,
        libraryId: libId,
        title: target.custom.title || 'オリジナル回路',
        memo: target.custom.memo,
        parentPresent: present,
        parentPast: past,
        parentFuture: future,
        parentViewport: viewport,
        linkedInstanceCount: linkedCount,
      };
      subCircuitEditRef.current = session;
      setSubCircuitEdit(session);
      setPast([]);
      setFuture([]);
      setPresent(extracted);
      presentRef.current = extracted;
      setSelectedNodeIds(new Set());
      setSelectedWireIds(new Set());
      setSelectedGroupId(null);
      setPendingConnection(null);
      setInspectorDismissed(true);
      pendingFitViewRef.current = true;
      showToast(`「${session.title}」の内部回路を開きました`);
    },
    [flushActiveCircuit, future, past, present, showToast, viewport],
  );

  const handleEnterSubCircuitEditFromLibrary = useCallback(
    (item: CustomBlockLibraryItem) => {
      if (subCircuitEditRef.current || activeChallengeIdRef.current) return;
      flushActiveCircuit();

      const extracted = extractSubCircuitForEditing(item.block);
      const linkedCount = countLinkedCustomInstances(present, item.id);

      const session = {
        source: 'library' as const,
        libraryId: item.id,
        title: item.title,
        memo: item.memo,
        parentPresent: present,
        parentPast: past,
        parentFuture: future,
        parentViewport: viewport,
        linkedInstanceCount: Math.max(1, linkedCount),
      };
      subCircuitEditRef.current = session;
      setSubCircuitEdit(session);
      setPast([]);
      setFuture([]);
      setPresent(extracted);
      presentRef.current = extracted;
      setSelectedNodeIds(new Set());
      setSelectedWireIds(new Set());
      setSelectedGroupId(null);
      setPendingConnection(null);
      setInspectorDismissed(true);
      pendingFitViewRef.current = true;
      showToast(`マイIC「${item.title}」の内部回路を開きました`);
    },
    [flushActiveCircuit, future, past, present, showToast, viewport],
  );

  const handleCancelSubCircuitEdit = useCallback(() => {
    const session = subCircuitEditRef.current;
    if (!session) return;
    subCircuitEditRef.current = null;
    setSubCircuitEdit(null);
    setPresent(session.parentPresent);
    presentRef.current = session.parentPresent;
    setPast(session.parentPast);
    setFuture(session.parentFuture);
    setViewport(session.parentViewport);
    setSelectedNodeIds(session.nodeId ? new Set([session.nodeId]) : new Set());
    setSelectedWireIds(new Set());
    setSelectedGroupId(null);
    setPendingConnection(null);
    setInspectorDismissed(true);
    showToast('親回路に戻りました');
  }, [showToast]);

  const handleRenameSubCircuitTitle = useCallback((nextTitle: string) => {
    const cleaned = nextTitle.trim().slice(0, CUSTOM_IC_LIMITS.MAX_TITLE_LENGTH);
    if (!cleaned || !subCircuitEditRef.current) return;
    const updated = { ...subCircuitEditRef.current, title: cleaned };
    subCircuitEditRef.current = updated;
    setSubCircuitEdit(updated);
  }, []);

  const handleCommitSubCircuitEdit = useCallback(
    (propagateToAll: boolean) => {
      const session = subCircuitEditRef.current;
      if (!session) return;

      const validation = validateCustomBlockCandidate({
        state: present,
        customLibrary: customLibraryRef.current,
        editingLibraryId: session.libraryId,
        title: session.title,
      });
      if (!validation.canCreate) {
        showToast(
          validation.errors[0]?.message ?? '内部回路の構成に問題があるため保存できません',
        );
        return;
      }

      const rebuilt = rebuildCustomBlockFromSubCircuit(present, {
        title: session.title,
        memo: session.memo,
        libraryId: propagateToAll ? session.libraryId : undefined,
      });
      if (!rebuilt.ok) {
        showToast(rebuilt.error);
        return;
      }

      const detachLink = !propagateToAll && session.source === 'node';
      const propRes = propagateCustomBlockUpdate(
        session.parentPresent,
        {
          nodeId: session.nodeId,
          libraryId: propagateToAll ? session.libraryId : undefined,
          detachLibraryLink: detachLink,
        },
        rebuilt.block,
      );

      // Update library item if linked and propagating (or editing directly from library)
      if (session.libraryId && (propagateToAll || session.source === 'library')) {
        const pureBlock = stripCustomBlockLibraryId(rebuilt.block);
        const existingLib = customLibraryRef.current.find(
          (it) => it.id === session.libraryId,
        );
        if (existingLib) {
          const updatedItem: CustomBlockLibraryItem = {
            ...existingLib,
            title: pureBlock.title,
            ...(pureBlock.memo ? { memo: pureBlock.memo } : {}),
            block: pureBlock,
            updatedAt: Date.now(),
          };
          const nextLib = customLibraryRef.current.map((it) =>
            it.id === updatedItem.id ? updatedItem : it,
          );
          customLibraryRef.current = nextLib;
          setCustomLibrary(nextLib);
          saveCustomBlockLibrary(nextLib);
          if (cloudUserRef.current) {
            void pushCustomBlockToCloud(updatedItem);
          }
        }
      }

      // Restore parent stack and push the updated parent state as a single undoable commit
      subCircuitEditRef.current = null;
      setSubCircuitEdit(null);
      setPast([
        ...session.parentPast.slice(-(MAX_HISTORY - 1)),
        session.parentPresent,
      ]);
      setFuture([]);
      setPresent(propRes.state);
      presentRef.current = propRes.state;
      setViewport(session.parentViewport);
      setSelectedNodeIds(session.nodeId ? new Set([session.nodeId]) : new Set());
      setSelectedWireIds(new Set());
      setSelectedGroupId(null);
      setPendingConnection(null);
      setInspectorDismissed(true);
      markDirtyAndScheduleAutosave(propRes.state);

      if (propRes.updatedCount > 1) {
        showToast(
          `「${session.title}」を更新し、${propRes.updatedCount}箇所とマイICへ反映しました`,
          { tone: 'success' },
        );
      } else {
        showToast(`「${session.title}」の内部変更を保存しました`, {
          tone: 'success',
        });
      }
    },
    [markDirtyAndScheduleAutosave, present, pushCustomBlockToCloud, showToast],
  );

  const handleAddCustomBlockFromLibrary = useCallback(
    (item: CustomBlockLibraryItem) => {
      if (isReadOnlyTemplateRef.current) {
        notifyReadOnlyTemplate();
        return;
      }
      if (activeChallengeIdRef.current) {
        showToast('課題モードではマイICを使用できません');
        return;
      }
      if (
        subCircuitEditRef.current?.libraryId &&
        wouldCreateCircularDependency(
          subCircuitEditRef.current.libraryId,
          item.id,
          customLibraryRef.current,
        )
      ) {
        showToast('循環参照になるため、このマイICは内部に配置できません');
        return;
      }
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
    [
      commitState,
      notifyReadOnlyTemplate,
      present.groups,
      present.nodes,
      present.wires,
      settings.snapToGrid,
      showToast,
      viewport,
    ],
  );

  const handleDropCustomBlockAt = useCallback(
    (libraryId: string, worldX: number, worldY: number) => {
      if (isReadOnlyTemplateRef.current) {
        notifyReadOnlyTemplate();
        return;
      }
      if (activeChallengeIdRef.current) {
        showToast('課題モードではマイICを使用できません');
        return;
      }
      const item = customLibraryRef.current.find((it) => it.id === libraryId);
      if (!item) return;
      if (
        subCircuitEditRef.current?.libraryId &&
        wouldCreateCircularDependency(
          subCircuitEditRef.current.libraryId,
          item.id,
          customLibraryRef.current,
        )
      ) {
        showToast('循環参照になるため、このマイICは内部に配置できません');
        return;
      }
      const newNode = instantiateCustomBlockNode(
        item,
        worldX,
        worldY,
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
    [
      commitState,
      notifyReadOnlyTemplate,
      present.groups,
      present.nodes,
      present.wires,
      settings.snapToGrid,
      showToast,
    ],
  );

  const handleReplaceGate = useCallback(
    (nodeId: string, nextType: GateType) => {
      const current = present.nodes.find((n) => n.id === nodeId);
      if (!current) return;
      if (activeChallengeIdRef.current) {
        const ch = getChallengeById(activeChallengeIdRef.current);
        if (ch && isFixedChallengeNode(ch, nodeId)) {
          showToast('課題の固定ピンは変更できません');
          return;
        }
        if (ch && !isGateAllowedInChallenge(ch, nextType)) {
          showToast(
            getChallengeGateRestrictionReason(ch, nextType) ??
              'この課題ではこのゲートに置き換えできません',
          );
          return;
        }
      }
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

  const handleRenameCustomBlock = useCallback(
    (blockId: string, rawTitle: string) => {
      const cleaned = rawTitle.trim().slice(0, CUSTOM_IC_LIMITS.MAX_TITLE_LENGTH);
      if (!cleaned) {
        showToast('マイICの名前を入力してください');
        return;
      }
      const existing = customLibraryRef.current.find((b) => b.id === blockId);
      if (!existing) return;

      const updatedItem: CustomBlockLibraryItem = {
        ...existing,
        title: cleaned,
        block: { ...existing.block, title: cleaned },
        updatedAt: Date.now(),
      };
      const nextLib = customLibraryRef.current.map((b) =>
        b.id === blockId ? updatedItem : b,
      );
      customLibraryRef.current = nextLib;
      setCustomLibrary(nextLib);
      saveCustomBlockLibrary(nextLib);
      if (cloudUserRef.current) {
        void pushCustomBlockToCloud(updatedItem);
      }

      // Sync linked instances in current canvas
      const currentRenamed = renameCustomLibraryItemInState(
        presentRef.current,
        blockId,
        cleaned,
      );
      if (currentRenamed.updatedCount > 0) {
        presentRef.current = currentRenamed.state;
        setPresent(currentRenamed.state);
        if (!isReadOnlyTemplateRef.current && !subCircuitEditRef.current) {
          markDirtyAndScheduleAutosave(currentRenamed.state);
        }
      }

      // Sync linked instances across saved user circuits
      let updatedCircuitsCount = 0;
      const nextCircuits = circuitsRef.current.map((doc) => {
        if (isSampleCircuitId(doc.id)) return doc;
        const r = renameCustomLibraryItemInState(
          { nodes: doc.nodes, wires: doc.wires, groups: doc.groups },
          blockId,
          cleaned,
        );
        if (r.updatedCount === 0) return doc;
        updatedCircuitsCount += 1;
        return { ...doc, nodes: r.state.nodes, updatedAt: Date.now() };
      });
      if (updatedCircuitsCount > 0) {
        circuitsRef.current = nextCircuits;
        setCircuits(nextCircuits);
        persistWorkspace(
          nextCircuits,
          trashRef.current,
          snapshotsRef.current,
          activeIdRef.current,
        );
      }

      showToast(`マイIC名を「${cleaned}」に変更しました`, { tone: 'success' });
    },
    [markDirtyAndScheduleAutosave, persistWorkspace, pushCustomBlockToCloud, showToast],
  );

  const handleCommitCustomTitle = useCallback(
    (nodeId: string, rawTitle: string) => {
      if (isReadOnlyTemplateRef.current) return;
      const target = presentRef.current.nodes.find((n) => n.id === nodeId);
      if (!target || target.type !== 'CUSTOM' || !target.custom) return;
      const cleaned = rawTitle.trim().slice(0, CUSTOM_IC_LIMITS.MAX_TITLE_LENGTH);
      if (!cleaned) {
        // Restore fallback title so block never ends up blank
        const fallback =
          (target.custom.libraryId &&
            customLibraryRef.current.find((b) => b.id === target.custom?.libraryId)
              ?.title) ||
          'オリジナル回路';
        handleUpdateCustomMeta(nodeId, { title: fallback });
        return;
      }
      if (target.custom.libraryId) {
        handleRenameCustomBlock(target.custom.libraryId, cleaned);
      } else {
        handleUpdateCustomMeta(nodeId, { title: cleaned });
      }
    },
    [handleRenameCustomBlock, handleUpdateCustomMeta],
  );

  const handleRequestDeleteCustomBlock = useCallback((blockId: string) => {
    const target = customLibraryRef.current.find((b) => b.id === blockId);
    if (!target) return;
    setPendingDeleteCustomBlock(target);
  }, []);

  const handleConfirmDeleteCustomBlock = useCallback(() => {
    const target = pendingDeleteCustomBlock;
    if (!target) return;
    setPendingDeleteCustomBlock(null);

    const blockId = target.id;
    const nextLib = customLibraryRef.current.filter((b) => b.id !== blockId);
    customLibraryRef.current = nextLib;
    setCustomLibrary(nextLib);
    saveCustomBlockLibrary(nextLib);
    if (cloudUserRef.current) {
      void removeCustomBlockFromCloud(blockId);
    }

    // Detach libraryId from placed blocks in current canvas so they continue working standalone
    const detachedCurrent = detachDeletedLibraryIdInState(
      presentRef.current,
      blockId,
    );
    if (detachedCurrent.detachedCount > 0) {
      presentRef.current = detachedCurrent.state;
      setPresent(detachedCurrent.state);
      if (!isReadOnlyTemplateRef.current && !subCircuitEditRef.current) {
        markDirtyAndScheduleAutosave(detachedCurrent.state);
      }
    }

    // Detach libraryId across all saved user circuits
    let touchedDocs = 0;
    const nextCircuits = circuitsRef.current.map((doc) => {
      if (isSampleCircuitId(doc.id)) return doc;
      const detached = detachDeletedLibraryIdInState(
        { nodes: doc.nodes, wires: doc.wires, groups: doc.groups },
        blockId,
      );
      if (detached.detachedCount === 0) return doc;
      touchedDocs += 1;
      return { ...doc, nodes: detached.state.nodes, updatedAt: Date.now() };
    });
    if (touchedDocs > 0) {
      circuitsRef.current = nextCircuits;
      setCircuits(nextCircuits);
      persistWorkspace(
        nextCircuits,
        trashRef.current,
        snapshotsRef.current,
        activeIdRef.current,
      );
    }

    showToast(`マイIC「${target.title}」をライブラリから削除しました`);
  }, [
    markDirtyAndScheduleAutosave,
    pendingDeleteCustomBlock,
    persistWorkspace,
    removeCustomBlockFromCloud,
    showToast,
  ]);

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
      if (activeChallengeIdRef.current) {
        const ch = getChallengeById(activeChallengeIdRef.current);
        if (
          ch &&
          clipboard.nodes.some((n) => !isGateAllowedInChallenge(ch, n.type))
        ) {
          showToast('この課題では貼り付けできない部品が含まれています');
          return;
        }
      }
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
    [clipboard, commitState, present, settings.snapToGrid, showToast],
  );

  const handleDuplicateSelection = useCallback(
    (overrideNodeIds?: Set<string>) => {
      let targetIds = overrideNodeIds ?? selectedNodeIds;
      if (activeChallengeIdRef.current) {
        const ch = getChallengeById(activeChallengeIdRef.current);
        if (ch) {
          const allowedIds = new Set(
            Array.from(targetIds).filter((id) => !isFixedChallengeNode(ch, id)),
          );
          if (allowedIds.size === 0) {
            if (targetIds.size > 0) {
              showToast('課題の固定ピンは複製できません');
            }
            return;
          }
          targetIds = allowedIds;
        }
      }
      const clip = copySelectionToClipboard(present, targetIds);
      if (!clip) return;
      const res = pasteFromClipboard(present, clip, settings.snapToGrid);
      commitState(res.nextState);
      setSelectedNodeIds(new Set(res.pastedNodeIds));
      setSelectedWireIds(new Set());
      setSelectedGroupId(null);
    },
    [commitState, present, selectedNodeIds, settings.snapToGrid, showToast],
  );

  const handleDeleteSelection = useCallback(
    (nodeIds?: Set<string>, wireIds?: Set<string>, groupIds?: Set<string>) => {
      let nSet = nodeIds ?? selectedNodeIds;
      const wSet = wireIds ?? selectedWireIds;
      const gSet =
        groupIds ?? (selectedGroupId ? new Set([selectedGroupId]) : new Set<string>());
      if (nSet.size === 0 && wSet.size === 0 && gSet.size === 0) return;

      if (activeChallengeIdRef.current) {
        const ch = getChallengeById(activeChallengeIdRef.current);
        if (ch) {
          const removableNodes = new Set(
            Array.from(nSet).filter((id) => !isFixedChallengeNode(ch, id)),
          );
          if (
            removableNodes.size === 0 &&
            wSet.size === 0 &&
            gSet.size === 0 &&
            nSet.size > 0
          ) {
            showToast('課題の固定ピン（入力・出力）は削除できません');
            return;
          }
          nSet = removableNodes;
        }
      }

      if (nSet.size === 0 && wSet.size === 0 && gSet.size === 0) return;
      const next = deleteNodesAndWires(present, nSet, wSet, gSet);
      commitState(next);
      setSelectedNodeIds(new Set());
      setSelectedWireIds(new Set());
      setSelectedGroupId(null);
    },
    [commitState, present, selectedGroupId, selectedNodeIds, selectedWireIds, showToast],
  );

  // Keyboard shortcuts for desktop users (only active in circuit editor)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (
          isSettingsOpen ||
          isCircuitsOpen ||
          isAccountOpen ||
          isHelpOpen ||
          isSearchOpen ||
          isShareModalOpen
        ) {
          e.preventDefault();
          setIsSettingsOpen(false);
          setIsCircuitsOpen(false);
          setIsAccountOpen(false);
          setIsHelpOpen(false);
          setIsSearchOpen(false);
          setIsShareModalOpen(false);
          return;
        }
      }

      if (activeView !== 'editor') return;

      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const mod = e.metaKey || e.ctrlKey;
      const lower = e.key.toLowerCase();
      if (mod && lower === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      } else if (mod && lower === 'z') {
        if (isReadOnlyTemplateRef.current) return;
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if (mod && lower === 'y') {
        if (isReadOnlyTemplateRef.current) return;
        e.preventDefault();
        handleRedo();
      } else if (mod && lower === 's') {
        e.preventDefault();
        handleSaveCurrent();
      } else if (mod && lower === 'c') {
        if (isReadOnlyTemplateRef.current) return;
        e.preventDefault();
        handleCopySelection();
      } else if (mod && lower === 'v') {
        if (isReadOnlyTemplateRef.current) return;
        e.preventDefault();
        handlePaste();
      } else if (mod && lower === 'd') {
        if (isReadOnlyTemplateRef.current) return;
        e.preventDefault();
        handleDuplicateSelection();
      } else if (mod && lower === 'a') {
        e.preventDefault();
        setSelectedNodeIds(new Set(present.nodes.map((n) => n.id)));
      } else if (!mod && !e.altKey && lower === 'f') {
        e.preventDefault();
        handleFocusSelection();
      } else if (!mod && !e.altKey && e.key === '0') {
        e.preventDefault();
        handleFitView();
      } else if (!mod && !e.altKey && e.key === '1') {
        e.preventDefault();
        handleSetZoom(1);
      } else if (!mod && !e.altKey && (e.key === '+' || e.key === '=')) {
        e.preventDefault();
        handleSetZoom(viewport.zoom * 1.18);
      } else if (!mod && !e.altKey && (e.key === '-' || e.key === '_')) {
        e.preventDefault();
        handleSetZoom(viewport.zoom * 0.85);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (isReadOnlyTemplateRef.current) return;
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
    isShareModalOpen,
    handleCopySelection,
    handleDeleteSelection,
    handleDuplicateSelection,
    handleFitView,
    handleFocusSelection,
    handlePaste,
    handleRedo,
    handleSaveCurrent,
    handleSetZoom,
    handleUndo,
    present.nodes,
    selectedGroupId,
    selectedNodeIds.size,
    selectedWireIds.size,
    viewport.zoom,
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
      activeSharedRecordRef.current = null;
      setActiveSharedRecord(null);
      setSharedRouteStatus('idle');
      setSharedRouteError(null);
      setSharedInfoOpen(false);
      activeChallengeIdRef.current = null;
      setActiveChallengeId(null);
      setGradeResult(null);
      setIsDirtySinceGrade(false);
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
      if (
        activeChallengeIdRef.current !== null ||
        found.id !== activeIdRef.current
      ) {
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

  const handleOpenChallenge = useCallback(
    (challengeId: string, options?: { replaceUrl?: boolean }) => {
      const challenge = getChallengeById(challengeId);
      if (!challenge) return;
      activeSharedRecordRef.current = null;
      setActiveSharedRecord(null);
      setSharedRouteStatus('idle');
      setSharedRouteError(null);
      setSharedInfoOpen(false);

      if (activeViewRef.current === 'editor') {
        flushActiveCircuit({ immediateCloud: true });
      }

      const saved = challengeProgressRef.current[challenge.id];
      const nextState: CircuitState =
        saved && saved.draftNodes.length > 0
          ? (() => {
              const ensured = ensureChallengeFixedPins(
                challenge,
                saved.draftNodes,
                saved.draftWires,
              );
              return { nodes: ensured.nodes, wires: ensured.wires };
            })()
          : createInitialChallengeCircuit(challenge);

      activeChallengeIdRef.current = challenge.id;
      setActiveChallengeId(challenge.id);
      prevSimValuesRef.current = {};
      prevSeqStateRef.current = {};
      setClockRunning(false);
      setClockLevel(0);
      setClockStepSeq((s) => s + 1);
      presentRef.current = nextState;
      setPresent(nextState);
      setPast([]);
      setFuture([]);
      setSelectedNodeIds(new Set());
      setSelectedWireIds(new Set());
      setSelectedGroupId(null);
      setPendingConnection(null);
      setContextMenuTarget(null);
      setIsCircuitsOpen(false);
      setIsSearchOpen(false);
      setGradeResult(null);
      setIsDirtySinceGrade(false);
      isDirtyRef.current = false;
      setSaveStatus(storageHealth.localStorageOk ? 'saved' : 'error');
      pendingFitViewRef.current = true;

      if (activeViewRef.current !== 'editor') {
        openEditorWithAnimation();
      } else {
        setCircuitSwitchSeq((s) => s + 1);
      }
      syncUrl(getChallengePath(challenge.slug), Boolean(options?.replaceUrl));
    },
    [
      flushActiveCircuit,
      openEditorWithAnimation,
      storageHealth.localStorageOk,
      syncUrl,
    ],
  );

  const handleGradeChallenge = useCallback(() => {
    const chId = activeChallengeIdRef.current;
    if (!chId) return;
    const challenge = getChallengeById(chId);
    if (!challenge) return;

    const base =
      challengeProgressRef.current[challenge.id] ??
      createEmptyChallengeProgress(challenge);
    const ensured = ensureChallengeFixedPins(
      challenge,
      presentRef.current.nodes,
      presentRef.current.wires,
    );
    const result = gradeChallengeCircuit(
      challenge,
      ensured.nodes,
      ensured.wires,
      base.hintsRevealed,
    );

    setGradeResult(result);
    setGradeRunSeq((s) => s + 1);
    setIsDirtySinceGrade(false);

    const now = Date.now();
    const nextRecord: ChallengeProgressRecord = {
      ...base,
      status: result.passed
        ? 'cleared'
        : base.status === 'cleared'
          ? 'cleared'
          : 'in_progress',
      bestStars: result.passed
        ? (Math.max(base.bestStars, result.stars) as 0 | 1 | 2 | 3)
        : base.bestStars,
      bestGateCount: result.passed
        ? base.bestGateCount === null
          ? result.gateCount
          : Math.min(base.bestGateCount, result.gateCount)
        : base.bestGateCount,
      clearedAt: result.passed ? (base.clearedAt ?? now) : base.clearedAt,
      draftNodes: ensured.nodes,
      draftWires: ensured.wires,
      updatedAt: now,
    };

    const nextMap: ChallengeProgressMap = {
      ...challengeProgressRef.current,
      [challenge.id]: nextRecord,
    };
    challengeProgressRef.current = nextMap;
    setChallengeProgress(nextMap);
    isDirtyRef.current = false;
    saveChallengeProgress(nextMap);
    setSaveStatus('saved');

    if (cloudUserRef.current) {
      void pushChallengeProgressToCloud(nextRecord);
    }

    if (result.passed) {
      showToast(`課題クリア！ ★${result.stars}/3`, {
        description: `使用ゲート ${result.gateCount}個 · 全${result.totalCount}パターン一致`,
        tone: 'success',
        duration: 4200,
      });
    } else {
      showToast(result.summaryMessage || 'まだ条件を満たしていません', {
        description: '真理値表の不一致行をクリックすると入力を再現できます',
        duration: 3600,
      });
    }
  }, [pushChallengeProgressToCloud, showToast]);

  const handleRevealChallengeHint = useCallback(
    (level: 1 | 2) => {
      const chId = activeChallengeIdRef.current;
      if (!chId) return;
      const challenge = getChallengeById(chId);
      if (!challenge) return;

      const base =
        challengeProgressRef.current[challenge.id] ??
        createEmptyChallengeProgress(challenge);
      const nextHints = Math.max(base.hintsRevealed, level) as 0 | 1 | 2;
      if (nextHints === base.hintsRevealed) return;

      const ensured = ensureChallengeFixedPins(
        challenge,
        presentRef.current.nodes,
        presentRef.current.wires,
      );
      const nextRecord: ChallengeProgressRecord = {
        ...base,
        status: base.status === 'cleared' ? 'cleared' : 'in_progress',
        hintsRevealed: nextHints,
        draftNodes: ensured.nodes,
        draftWires: ensured.wires,
        updatedAt: Date.now(),
      };
      const nextMap: ChallengeProgressMap = {
        ...challengeProgressRef.current,
        [challenge.id]: nextRecord,
      };
      challengeProgressRef.current = nextMap;
      setChallengeProgress(nextMap);
      saveChallengeProgress(nextMap);
      if (cloudUserRef.current) {
        scheduleCloudChallengeSync(nextRecord);
      }
    },
    [scheduleCloudChallengeSync],
  );

  const handleApplyChallengeInputPattern = useCallback(
    (pattern: Record<string, 0 | 1>) => {
      const nextNodes = presentRef.current.nodes.map((n) => {
        if (n.type === 'INPUT' && pattern[n.id] !== undefined) {
          return { ...n, value: pattern[n.id] };
        }
        return n;
      });
      const nextState: CircuitState = {
        nodes: nextNodes,
        wires: presentRef.current.wires,
        ...(presentRef.current.groups ? { groups: presentRef.current.groups } : {}),
      };
      presentRef.current = nextState;
      setPresent(nextState);
    },
    [],
  );

  const handleResetChallenge = useCallback(() => {
    const chId = activeChallengeIdRef.current;
    if (!chId) return;
    const challenge = getChallengeById(chId);
    if (!challenge) return;

    const fresh = createInitialChallengeCircuit(challenge);
    setPast((prev) => [...prev.slice(-(MAX_HISTORY - 1)), presentRef.current]);
    setFuture([]);
    presentRef.current = fresh;
    setPresent(fresh);
    setSelectedNodeIds(new Set());
    setSelectedWireIds(new Set());
    setSelectedGroupId(null);
    setPendingConnection(null);
    setGradeResult(null);
    setIsDirtySinceGrade(false);
    isDirtyRef.current = true;
    flushActiveCircuit({ forceWrite: true });
    pendingFitViewRef.current = true;
    setCircuitSwitchSeq((s) => s + 1);
    showToast('課題を初期状態にリセットしました');
  }, [flushActiveCircuit, showToast]);

  const handleSaveChallengeAsMyCircuit = useCallback(() => {
    const chId = activeChallengeIdRef.current;
    if (!chId) return;
    const challenge = getChallengeById(chId);
    if (!challenge) return;

    flushActiveCircuit({ immediateCloud: true });
    const newDoc: CircuitDocument = {
      id: generateId('circuit'),
      name: `${challenge.title} (解答)`,
      updatedAt: Date.now(),
      nodes: presentRef.current.nodes.map((n) => cloneNode(n)),
      wires: presentRef.current.wires.map((w) => ({ ...w })),
    };
    const nextList = [newDoc, ...circuitsRef.current];
    circuitsRef.current = nextList;
    setCircuits(nextList);
    switchToCircuit(newDoc);
    persistWorkspace(nextList, trashRef.current, snapshotsRef.current, newDoc.id);
    syncUrl(getCircuitPath(newDoc.id));
    if (cloudUserRef.current) void pushCircuitToCloud(newDoc);
    showToast(`「${newDoc.name}」をマイ回路に保存しました`, {
      tone: 'success',
    });
  }, [
    flushActiveCircuit,
    persistWorkspace,
    pushCircuitToCloud,
    showToast,
    switchToCircuit,
    syncUrl,
  ]);

  const refreshCommunityGallery = useCallback(async () => {
    setCommunityLoading(true);
    setCommunityError(null);
    try {
      const user = cloudUserRef.current;
      const [publicList, mineList] = await Promise.all([
        fetchPublicSharedCircuits(60),
        user ? fetchMySharedCircuits(user.uid) : Promise.resolve([]),
      ]);
      setCommunityCircuits(publicList);
      setMySharedCircuits(mineList);
      if (user) {
        const allIds = [...publicList, ...mineList].map((item) => item.id);
        const liked = await fetchUserLikedStatus(allIds, user.uid);
        setLikedShareIds(liked);
      } else {
        setLikedShareIds(new Set());
      }
    } catch {
      setCommunityError('公開回路の読み込みに失敗しました。通信環境をご確認ください。');
    } finally {
      setCommunityLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshCommunityGallery();
  }, [cloudUser?.uid, refreshCommunityGallery]);

  const applyLoadedSharedRecord = useCallback(
    (record: SharedCircuitRecord, urlPath: string, replaceUrl = false) => {
      activeChallengeIdRef.current = null;
      setActiveChallengeId(null);
      setSubCircuitEdit(null);
      setGradeResult(null);
      setIsDirtySinceGrade(false);
      activeSharedRecordRef.current = record;
      setActiveSharedRecord(record);
      setSharedRouteStatus('idle');
      setSharedRouteError(null);
      setSharedInfoOpen(Boolean(record.description.trim()));

      prevSimValuesRef.current = {};
      prevSeqStateRef.current = {};
      setClockRunning(false);
      setClockLevel(0);
      setClockStepSeq((s) => s + 1);

      const nextState: CircuitState = {
        nodes: record.nodes.map((n) => cloneNode(n)),
        wires: record.wires.map((w) => ({ ...w })),
        ...(record.groups && record.groups.length > 0
          ? { groups: record.groups.map((g) => ({ ...g })) }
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
      setContextMenuTarget(null);
      setIsCircuitsOpen(false);
      setIsSearchOpen(false);
      pendingFitViewRef.current = true;
      if (activeViewRef.current !== 'editor') {
        openEditorWithAnimation();
      } else {
        setCircuitSwitchSeq((s) => s + 1);
      }
      syncUrl(urlPath, replaceUrl);
    },
    [openEditorWithAnimation, syncUrl],
  );

  const openCloudSharedCircuit = useCallback(
    async (shareId: string, options?: { replaceUrl?: boolean }) => {
      if (activeViewRef.current === 'editor' && !isReadOnlyTemplateRef.current) {
        flushActiveCircuit({ immediateCloud: true });
      }
      activeChallengeIdRef.current = null;
      setActiveChallengeId(null);
      setSubCircuitEdit(null);
      setSharedRouteStatus('loading');
      setSharedRouteError(null);
      if (activeViewRef.current !== 'editor') {
        setActiveView('editor');
      }
      const targetPath = getSharePath(shareId);
      syncUrl(targetPath, Boolean(options?.replaceUrl));

      try {
        const record = await fetchCloudSharedCircuit(shareId);
        if (!record) {
          activeSharedRecordRef.current = null;
          setActiveSharedRecord(null);
          setSharedRouteStatus('error');
          setSharedRouteError(
            'この共有回路は見つからないか、作成者によって公開が停止されています。',
          );
          return;
        }
        applyLoadedSharedRecord(record, targetPath, true);
        if (cloudUserRef.current) {
          const liked = await fetchUserLikedStatus([record.id], cloudUserRef.current.uid);
          setLikedShareIds((prev) => {
            const next = new Set(prev);
            if (liked.has(record.id)) next.add(record.id);
            else next.delete(record.id);
            return next;
          });
        }
      } catch {
        activeSharedRecordRef.current = null;
        setActiveSharedRecord(null);
        setSharedRouteStatus('error');
        setSharedRouteError('共有回路の読み込み中にエラーが発生しました。');
      }
    },
    [applyLoadedSharedRecord, flushActiveCircuit, syncUrl],
  );

  const openUrlSharedCircuit = useCallback(
    async (token: string, options?: { replaceUrl?: boolean }) => {
      if (activeViewRef.current === 'editor' && !isReadOnlyTemplateRef.current) {
        flushActiveCircuit({ immediateCloud: true });
      }
      activeChallengeIdRef.current = null;
      setActiveChallengeId(null);
      setSubCircuitEdit(null);
      setSharedRouteStatus('loading');
      setSharedRouteError(null);
      if (activeViewRef.current !== 'editor') {
        setActiveView('editor');
      }
      const targetPath = `/share#c=${encodeURIComponent(token)}`;
      syncUrl(targetPath, Boolean(options?.replaceUrl));

      const decoded = await decodeShareTokenToCircuit(token);
      if (!decoded.ok) {
        activeSharedRecordRef.current = null;
        setActiveSharedRecord(null);
        setSharedRouteStatus('error');
        setSharedRouteError(decoded.error);
        return;
      }
      applyLoadedSharedRecord(decoded.record, targetPath, true);
    },
    [applyLoadedSharedRecord, flushActiveCircuit, syncUrl],
  );

  // Load initial share route on cold mount if URL was /share/:id or /share#c=...
  const initialShareHandledRef = useRef(false);
  useEffect(() => {
    if (initialShareHandledRef.current) return;
    initialShareHandledRef.current = true;
    if (!boot.initialShareRoute) return;
    if (boot.initialShareRoute.kind === 'share') {
      void openCloudSharedCircuit(boot.initialShareRoute.shareId, { replaceUrl: true });
    } else {
      void openUrlSharedCircuit(boot.initialShareRoute.token, { replaceUrl: true });
    }
  }, [boot.initialShareRoute, openCloudSharedCircuit, openUrlSharedCircuit]);

  const handleToggleLikeShared = useCallback(
    async (record: SharedCircuitRecord) => {
      if (record.source !== 'cloud') return;
      const user = cloudUserRef.current;
      if (!user || !user.emailVerified) {
        showToast('いいねするにはGoogleログインが必要です', {
          description: 'ログインするとお気に入りの回路にいいねできます',
          actionLabel: 'ログイン',
          onAction: () => setIsAccountOpen(true),
          duration: 4200,
        });
        return;
      }

      const wasLiked = likedShareIds.has(record.id);
      const delta = wasLiked ? -1 : 1;

      const applyDelta = (d: number, nextLiked: boolean) => {
        setLikedShareIds((prev) => {
          const next = new Set(prev);
          if (nextLiked) next.add(record.id);
          else next.delete(record.id);
          return next;
        });
        setCommunityCircuits((prev) =>
          prev.map((item) =>
            item.id === record.id
              ? { ...item, likesCount: Math.max(0, item.likesCount + d) }
              : item,
          ),
        );
        setMySharedCircuits((prev) =>
          prev.map((item) =>
            item.id === record.id
              ? { ...item, likesCount: Math.max(0, item.likesCount + d) }
              : item,
          ),
        );
        setActiveSharedRecord((prev) =>
          prev && prev.id === record.id
            ? { ...prev, likesCount: Math.max(0, prev.likesCount + d) }
            : prev,
        );
      };

      applyDelta(delta, !wasLiked);

      try {
        await toggleSharedCircuitLike(record.id, user.uid, wasLiked);
      } catch {
        applyDelta(-delta, wasLiked);
        showToast('いいねの更新に失敗しました', {
          description: '通信環境をご確認のうえ再試行してください',
        });
      }
    },
    [likedShareIds, showToast],
  );

  const handleGoHome = useCallback(() => {
    const wasSharedOrSample =
      Boolean(activeSharedRecordRef.current) ||
      sharedRouteStatus !== 'idle' ||
      isReadOnlyTemplateRef.current;
    const activeCh = activeChallengeIdRef.current
      ? getChallengeById(activeChallengeIdRef.current)
      : null;
    const savedName = activeCh
      ? `課題「${activeCh.title}」`
      : `「${activeDoc?.name ?? '無題の回路'}」`;
    if (!wasSharedOrSample) {
      flushActiveCircuit({ immediateCloud: true });
    }
    activeSharedRecordRef.current = null;
    setActiveSharedRecord(null);
    setSharedRouteStatus('idle');
    setSharedRouteError(null);
    setSharedInfoOpen(false);
    activeChallengeIdRef.current = null;
    setActiveChallengeId(null);
    setGradeResult(null);
    setIsDirtySinceGrade(false);
    setClockRunning(false);
    setPendingConnection(null);
    setContextMenuTarget(null);
    setHomeAnimateEnter(true);
    setActiveView('home');
    syncUrl(HOME_PATH);
    if (!wasSharedOrSample) {
      showToast(`${savedName}を保存しました`, {
        description: cloudUserRef.current
          ? '端末とクラウドに同期しました'
          : '端末に自動保存しました',
        tone: 'success',
        duration: 3600,
      });
    }
  }, [activeDoc?.name, flushActiveCircuit, sharedRouteStatus, showToast, syncUrl]);

  // If auth resolves while signed out and an unknown /project/<id> URL was requested, return cleanly to /
  useEffect(() => {
    if (!authLoading && !cloudUser && pendingRouteCircuitIdRef.current) {
      pendingRouteCircuitIdRef.current = null;
      syncUrl(HOME_PATH, true);
    }
  }, [authLoading, cloudUser, syncUrl]);

  // Keep browser tab title synchronized with the current route and circuit/challenge name
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (activeView === 'editor' && activeSharedRecord) {
      document.title = `LogiGrid｜${activeSharedRecord.title}（共有）`;
    } else if (activeView === 'editor' && activeChallenge) {
      document.title = `LogiGrid｜課題：${activeChallenge.title}`;
    } else if (activeView === 'editor' && activeDoc?.name) {
      document.title = `LogiGrid｜${activeDoc.name}`;
    } else {
      document.title = 'LogiGrid｜論理回路';
    }
  }, [activeChallenge, activeDoc?.name, activeSharedRecord, activeView]);

  // Browser Back / Forward navigation support
  useEffect(() => {
    const handlePopState = () => {
      const route = parseAppRoute(window.location.pathname, window.location.hash);
      if (route.kind === 'share') {
        void openCloudSharedCircuit(route.shareId, { replaceUrl: true });
        return;
      }

      if (route.kind === 'shareUrl') {
        void openUrlSharedCircuit(route.token, { replaceUrl: true });
        return;
      }

      if (route.kind === 'home') {
        if (activeViewRef.current === 'editor') {
          if (!isReadOnlyTemplateRef.current) {
            flushActiveCircuit({ immediateCloud: true });
          }
          activeSharedRecordRef.current = null;
          setActiveSharedRecord(null);
          setSharedRouteStatus('idle');
          setSharedRouteError(null);
          setSharedInfoOpen(false);
          activeChallengeIdRef.current = null;
          setActiveChallengeId(null);
          setGradeResult(null);
          setIsDirtySinceGrade(false);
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

      if (route.kind === 'challenge') {
        handleOpenChallenge(route.challengeId, { replaceUrl: true });
        return;
      }

      const matched = circuitsRef.current.find((c) => c.id === route.circuitId);
      if (!matched) {
        activeSharedRecordRef.current = null;
        setActiveSharedRecord(null);
        setSharedRouteStatus('idle');
        setSharedRouteError(null);
        activeChallengeIdRef.current = null;
        setActiveChallengeId(null);
        setGradeResult(null);
        setActiveView('home');
        syncUrl(HOME_PATH, true);
        return;
      }

      if (activeViewRef.current === 'editor' && !isReadOnlyTemplateRef.current) {
        flushActiveCircuit({ immediateCloud: true });
      }
      if (
        activeSharedRecordRef.current !== null ||
        activeChallengeIdRef.current !== null ||
        matched.id !== activeIdRef.current
      ) {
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
    window.addEventListener('hashchange', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('hashchange', handlePopState);
    };
  }, [
    flushActiveCircuit,
    handleCreateNewCircuit,
    handleOpenChallenge,
    openCloudSharedCircuit,
    openEditorWithAnimation,
    openUrlSharedCircuit,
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

  const handleForkTemplateToMyCircuit = useCallback(() => {
    const shared = activeSharedRecordRef.current;
    const currentId = activeIdRef.current;
    const sourceDoc = shared
      ? null
      : circuitsRef.current.find((c) => c.id === currentId);
    if (!shared && !sourceDoc) return;

    const liveState = presentRef.current;
    const baseName = shared ? shared.title : sourceDoc!.name;
    const copyDoc: CircuitDocument = {
      id: generateId('circuit'),
      name: `${baseName} (コピー)`,
      updatedAt: Date.now(),
      nodes: liveState.nodes.map((n) => cloneNode(n)),
      wires: liveState.wires.map((w) => ({ ...w })),
      ...(liveState.groups && liveState.groups.length > 0
        ? { groups: liveState.groups.map((g) => ({ ...g })) }
        : {}),
    };

    if (shared && shared.source === 'cloud') {
      void incrementSharedCircuitForkCount(shared.id);
      setCommunityCircuits((prev) =>
        prev.map((item) =>
          item.id === shared.id ? { ...item, forkCount: item.forkCount + 1 } : item,
        ),
      );
      setMySharedCircuits((prev) =>
        prev.map((item) =>
          item.id === shared.id ? { ...item, forkCount: item.forkCount + 1 } : item,
        ),
      );
    }

    activeSharedRecordRef.current = null;
    setActiveSharedRecord(null);
    setSharedRouteStatus('idle');
    setSharedRouteError(null);
    setSharedInfoOpen(false);

    const nextList = [copyDoc, ...circuitsRef.current];
    circuitsRef.current = nextList;
    setCircuits(nextList);
    activeIdRef.current = copyDoc.id;
    setActiveId(copyDoc.id);
    setPast([]);
    setFuture([]);
    setSelectedNodeIds(new Set());
    setSelectedWireIds(new Set());
    setSelectedGroupId(null);
    setPendingConnection(null);
    setSaveStatus('saved');
    setOpenedAtMap((prev) => {
      const next = { ...prev, [copyDoc.id]: Date.now() };
      saveOpenedTimestamps(next);
      return next;
    });
    persistWorkspace(nextList, trashRef.current, snapshotsRef.current, copyDoc.id);
    if (cloudUserRef.current) void pushCircuitToCloud(copyDoc);
    if (activeViewRef.current === 'editor') {
      syncUrl(getCircuitPath(copyDoc.id));
    }
    showToast(`「${copyDoc.name}」をマイ回路に作成しました`, {
      description: 'ここからは自由に配線・編集できます',
      tone: 'success',
    });
  }, [persistWorkspace, pushCircuitToCloud, showToast, syncUrl]);
  forkTemplateActionRef.current = handleForkTemplateToMyCircuit;

  const handleResetTemplateRuntime = useCallback(() => {
    const shared = activeSharedRecordRef.current;
    if (shared) {
      const freshShared: CircuitState = {
        nodes: shared.nodes.map((n) => cloneNode(n)),
        wires: shared.wires.map((w) => ({ ...w })),
        ...(shared.groups && shared.groups.length > 0
          ? { groups: shared.groups.map((g) => ({ ...g })) }
          : {}),
      };
      setClockRunning(false);
      setClockLevel(0);
      prevSeqStateRef.current = {};
      prevSimValuesRef.current = {};
      presentRef.current = freshShared;
      setPresent(freshShared);
      setClockStepSeq((s) => s + 1);
      showToast('共有回路の状態を初期値に戻しました');
      return;
    }

    const currentId = activeIdRef.current;
    const canonical = createStarterCircuits().find((s) => s.id === currentId);
    if (!canonical) return;
    const freshState: CircuitState = {
      nodes: canonical.nodes.map((n) => cloneNode(n)),
      wires: canonical.wires.map((w) => ({ ...w })),
      ...(canonical.groups && canonical.groups.length > 0
        ? { groups: canonical.groups.map((g) => ({ ...g })) }
        : {}),
    };
    setClockRunning(false);
    setClockLevel(0);
    prevSeqStateRef.current = {};
    prevSimValuesRef.current = {};
    presentRef.current = freshState;
    setPresent(freshState);
    setClockStepSeq((s) => s + 1);
    showToast('テンプレートの状態を初期値に戻しました');
  }, [showToast]);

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
    await Promise.all([
      flushPendingCloudSync(),
      flushPendingChallengeCloudSync(),
    ]);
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
    const plannedChallenges = Object.values(challengeProgressRef.current)
      .filter((rec) => {
        const fp = computeChallengeProgressFingerprint(rec);
        if (syncedChallengeFpRef.current.get(rec.challengeId) === fp) return false;
        return (
          rec.status !== 'untouched' ||
          rec.hintsRevealed > 0 ||
          rec.draftWires.length > 0 ||
          knownCloudChallengeIdsRef.current.has(rec.challengeId)
        );
      })
      .map((rec) => ({
        record: rec,
        fingerprint: computeChallengeProgressFingerprint(rec),
      }));

    if (
      plannedCircuits.length === 0 &&
      plannedBlocks.length === 0 &&
      plannedChallenges.length === 0
    ) {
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
        ...plannedChallenges.map(({ record, fingerprint }) =>
          upsertCloudChallengeProgress(
            user.uid,
            record,
            knownCloudChallengeIdsRef.current.has(record.challengeId),
          ).then(() => {
            knownCloudChallengeIdsRef.current.add(record.challengeId);
            syncedChallengeFpRef.current.set(record.challengeId, fingerprint);
            pendingCloudChallengeIdsRef.current.delete(record.challengeId);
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

  const activeChallengeProgress = useMemo(() => {
    if (!activeChallenge) return null;
    return (
      challengeProgress[activeChallenge.id] ??
      createEmptyChallengeProgress(activeChallenge)
    );
  }, [activeChallenge, challengeProgress]);

  const activeChallengeGateCount = useMemo(() => {
    if (!activeChallenge) return 0;
    return countChallengeLogicGates(activeChallenge, present.nodes);
  }, [activeChallenge, present.nodes]);

  const activeChallengeInputPattern = useMemo(() => {
    const pattern: Record<string, 0 | 1> = {};
    if (!activeChallenge) return pattern;
    for (const pin of activeChallenge.inputs) {
      const node = present.nodes.find((n) => n.id === pin.id);
      pattern[pin.id] = node?.value === 1 ? 1 : 0;
    }
    return pattern;
  }, [activeChallenge, present.nodes]);

  return (
    <div className="h-[100dvh] w-full flex flex-col overflow-hidden bg-[var(--surface-canvas)] text-[var(--text-primary)]">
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
          challengeProgress={challengeProgress}
          communityCircuits={communityCircuits}
          mySharedCircuits={mySharedCircuits}
          likedShareIds={likedShareIds}
          communityLoading={communityLoading}
          communityError={communityError}
          onRefreshCommunity={() => {
            void refreshCommunityGallery();
          }}
          onOpenSharedCircuit={(shareId) => {
            void openCloudSharedCircuit(shareId);
          }}
          onToggleLikeShared={(record) => {
            void handleToggleLikeShared(record);
          }}
          onManageSharedCircuit={(record) => {
            const matchedLocal = record.sourceCircuitId
              ? circuits.find((c) => c.id === record.sourceCircuitId) ?? null
              : null;
            setShareModalTargetCircuit(
              matchedLocal ?? {
                id: record.sourceCircuitId ?? record.id,
                name: record.title,
                nodes: record.nodes,
                wires: record.wires,
                groups: record.groups,
                updatedAt: record.updatedAt,
              },
            );
            setShareModalOverrideShare(record);
            setIsShareModalOpen(true);
          }}
          onToggleTheme={() =>
            setSettings((prev) => ({
              ...prev,
              theme: prev.theme === 'dark' ? 'light' : 'dark',
            }))
          }
          onOpenCircuit={handleOpenCircuitFromHome}
          onOpenChallenge={(challengeId) => handleOpenChallenge(challengeId)}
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
        <div className="relative flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          <div
            key={`editor-topbar-${editorOpenSeq}`}
            className="animate-editor-topbar absolute top-0 inset-x-0 z-30"
          >
            <TopBar
              circuitName={
                activeSharedRecord?.title ?? activeDoc?.name ?? '無題の回路'
              }
              isReadOnlyTemplate={isReadOnlyTemplate}
              challengeContext={
                activeChallenge
                  ? {
                      level: activeChallenge.level,
                      stageCode: getStageCode(activeChallenge),
                      title: activeChallenge.title,
                    }
                  : null
              }
              sharedContext={
                activeSharedRecord
                  ? {
                      source: activeSharedRecord.source,
                      authorName: activeSharedRecord.authorName,
                      likesCount: activeSharedRecord.likesCount,
                      forkCount: activeSharedRecord.forkCount,
                      isLiked: likedShareIds.has(activeSharedRecord.id),
                      infoOpen: sharedInfoOpen,
                      onToggleInfo: () => setSharedInfoOpen((prev) => !prev),
                      onToggleLike:
                        activeSharedRecord.source === 'cloud'
                          ? () => {
                              void handleToggleLikeShared(activeSharedRecord);
                            }
                          : undefined,
                    }
                  : null
              }
              subCircuitContext={
                subCircuitEdit
                  ? {
                      title: subCircuitEdit.title,
                      hasLinkedInstances: Boolean(subCircuitEdit.libraryId),
                      linkedInstanceCount: subCircuitEdit.linkedInstanceCount,
                    }
                  : null
              }
              isCircuitShared={Boolean(
                !isReadOnlyTemplate &&
                  !activeChallenge &&
                  activeDoc &&
                  mySharedCircuits.some((s) => s.sourceCircuitId === activeDoc.id),
              )}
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
              onOpenShare={() => {
                flushActiveCircuit();
                setShareModalTargetCircuit(null);
                setShareModalOverrideShare(null);
                setIsShareModalOpen(true);
              }}
              onOpenAccount={() => setIsAccountOpen(true)}
              onOpenSettings={() => setIsSettingsOpen(true)}
              onForkTemplate={handleForkTemplateToMyCircuit}
              onResetTemplateRuntime={handleResetTemplateRuntime}
              onCancelSubCircuitEdit={handleCancelSubCircuitEdit}
              onCommitSubCircuitEdit={handleCommitSubCircuitEdit}
              onRenameSubCircuitTitle={handleRenameSubCircuitTitle}
            />
          </div>

          <div
            key={`editor-palette-${editorOpenSeq}`}
            className="animate-editor-palette order-2 lg:order-1 shrink-0 lg:h-full lg:pt-[var(--topbar-height)]"
          >
              <ComponentPalette
                customLibrary={customLibrary}
                theme={settings.theme}
                activeChallenge={activeChallenge}
                isEditingSubCircuit={Boolean(subCircuitEdit)}
                editingLibraryId={subCircuitEdit?.libraryId}
                readOnlyTemplate={isReadOnlyTemplate}
                onAddGate={(type) => {
                  handleAddGateAtViewportCenter(type);
                  setInspectorDismissed(shouldAutoDismissInspector(type));
                }}
                onAddCustomBlock={handleAddCustomBlockFromLibrary}
                onEditCustomBlock={handleEnterSubCircuitEditFromLibrary}
                onRenameCustomBlock={handleRenameCustomBlock}
                onDeleteCustomBlock={handleRequestDeleteCustomBlock}
                onDragStartGate={setDraggingPaletteGate}
                onPointerDropGate={handlePointerDropGate}
              />
            </div>

            <main
              key={`editor-stage-${editorOpenSeq}-${circuitSwitchSeq}`}
              className={`order-1 lg:order-2 relative flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden ${
                circuitSwitchSeq > 0 ? 'animate-circuit-switch' : 'animate-editor-canvas'
              }`}
            >
              {/* Shared Route Loading / Error Recovery Overlay */}
              {sharedRouteStatus === 'loading' && (
                <div
                  data-testid="shared-loading-overlay"
                  className="absolute inset-0 z-25 bg-[var(--surface-canvas)]/90 backdrop-blur-xs flex flex-col items-center justify-center gap-3 p-6"
                >
                  <div className="h-6 w-6 rounded-full border-2 border-[var(--brand-primary)] border-t-transparent animate-spin" />
                  <p className="text-xs font-medium text-[var(--text-secondary)]">
                    共有回路を読み込んでいます...
                  </p>
                </div>
              )}

              {sharedRouteStatus === 'error' && (
                <div
                  data-testid="shared-error-overlay"
                  className="absolute inset-0 z-25 bg-[var(--surface-canvas)]/95 backdrop-blur-xs flex items-center justify-center p-6"
                >
                  <div className="max-w-sm w-full surface-floating border border-[var(--border-strong)] rounded-xl p-5 text-center space-y-3.5">
                    <h2 className="text-sm font-bold text-[var(--text-primary)]">
                      共有回路を開けませんでした
                    </h2>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {sharedRouteError || 'URLが無効か、公開が停止されています。'}
                    </p>
                    <button
                      type="button"
                      onClick={handleGoHome}
                      className="h-9 px-4 rounded-md bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-text)] text-xs font-semibold transition-colors cursor-pointer"
                    >
                      ホームへ戻る
                    </button>
                  </div>
                </div>
              )}

              {/* Shared Circuit Info Card (Author & Description Memo) */}
              {activeSharedRecord && sharedInfoOpen && sharedRouteStatus === 'idle' && (
                <SharedCircuitInfoCard
                  record={activeSharedRecord}
                  isLiked={likedShareIds.has(activeSharedRecord.id)}
                  isOwner={Boolean(
                    cloudUser &&
                      activeSharedRecord.ownerId &&
                      activeSharedRecord.ownerId === cloudUser.uid,
                  )}
                  onToggleLike={
                    activeSharedRecord.source === 'cloud'
                      ? () => {
                          void handleToggleLikeShared(activeSharedRecord);
                        }
                      : undefined
                  }
                  onFork={handleForkTemplateToMyCircuit}
                  onCopyUrl={() => {
                    const url =
                      activeSharedRecord.source === 'cloud'
                        ? buildCloudShareUrl(
                            window.location.origin,
                            activeSharedRecord.id,
                          )
                        : window.location.href;
                    void navigator.clipboard.writeText(url).catch(() => {});
                    showToast('共有URLをコピーしました');
                  }}
                  onManageShare={() => {
                    const matchedLocal = activeSharedRecord.sourceCircuitId
                      ? circuits.find(
                          (c) => c.id === activeSharedRecord.sourceCircuitId,
                        ) ?? null
                      : null;
                    setShareModalTargetCircuit(
                      matchedLocal ?? {
                        id: activeSharedRecord.sourceCircuitId ?? activeSharedRecord.id,
                        name: activeSharedRecord.title,
                        nodes: activeSharedRecord.nodes,
                        wires: activeSharedRecord.wires,
                        groups: activeSharedRecord.groups,
                        updatedAt: activeSharedRecord.updatedAt,
                      },
                    );
                    setShareModalOverrideShare(activeSharedRecord);
                    setIsShareModalOpen(true);
                  }}
                  onClose={() => setSharedInfoOpen(false)}
                />
              )}
            <SelectionToolbar
              selectedNodeCount={selectedNodeIds.size}
              selectedWireCount={selectedWireIds.size}
              selectedGroupId={selectedGroupId}
              selectedSingleNodeType={selectedSingleNode?.type ?? null}
              readOnly={isReadOnlyTemplate}
              isSingleCustomSelected={selectedSingleNode?.type === 'CUSTOM'}
              canEditSelectedNode={selectedSingleNode !== null}
              isInspectorOpen={singleSelectedNode !== null || selectedGroup !== null}
              hasClipboard={clipboard !== null && clipboard.nodes.length > 0}
              theme={settings.theme}
              onToggleInspector={() => setInspectorDismissed((prev) => !prev)}
              onCopy={() => handleCopySelection()}
              onPaste={() => handlePaste()}
              onDuplicate={() => handleDuplicateSelection()}
              onDelete={() => handleDeleteSelection()}
              onGroupSelection={() => handleCreateGroupFromNodes()}
              onBundleSelection={() => handleOpenCustomBundleModal(selectedNodeIds)}
              onEditSelectedCustom={() => {
                if (selectedSingleNode?.type === 'CUSTOM') {
                  handleEnterSubCircuitEditFromNode(selectedSingleNode.id);
                }
              }}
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
              onFocusSelection={handleFocusSelection}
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
              onDropCustomBlockAt={handleDropCustomBlockAt}
              onOpenCustomNode={handleEnterSubCircuitEditFromNode}
              onOpenContextMenu={setContextMenuTarget}
              onFitView={handleFitView}
              onFocusSelection={handleFocusSelection}
              onFocusNode={handleFocusNode}
              onFocusGroup={handleFocusGroup}
              onSetZoom={handleSetZoom}
              onDeleteWire={(wireId) =>
                handleDeleteSelection(new Set(), new Set([wireId]))
              }
              onInsertRerouteOnWire={handleInsertRerouteOnWire}
              readOnly={isReadOnlyTemplate}
              onForkTemplate={handleForkTemplateToMyCircuit}
              onResetTemplateRuntime={handleResetTemplateRuntime}
              onCreateStarterAndCircuit={handleCreateStarterAndCircuit}
              onOpenHelp={() => setIsHelpOpen(true)}
            />

            {activeChallenge && activeChallengeProgress && (
              <ChallengePanel
                challenge={activeChallenge}
                progress={activeChallengeProgress}
                currentGateCount={activeChallengeGateCount}
                gradeResult={gradeResult}
                gradeRunId={gradeRunSeq}
                isDirtySinceGrade={isDirtySinceGrade}
                activeInputPattern={activeChallengeInputPattern}
                onGrade={handleGradeChallenge}
                onRevealHint={handleRevealChallengeHint}
                onApplyInputPattern={handleApplyChallengeInputPattern}
                onResetChallenge={handleResetChallenge}
                onSaveAsMyCircuit={handleSaveChallengeAsMyCircuit}
                onOpenNextChallenge={(nextId) => handleOpenChallenge(nextId)}
                onGoHome={handleGoHome}
              />
            )}

            {singleSelectedNode && (
              <GateInspector
                node={singleSelectedNode}
                value={simulation.nodeValues[singleSelectedNode.id] ?? 0}
                portValues={simulation.portValues[singleSelectedNode.id] ?? {}}
                theme={settings.theme}
                dockSide={activeChallenge ? 'left' : 'right'}
                readOnly={isReadOnlyTemplate}
                isLockedPin={Boolean(
                  activeChallenge &&
                    isFixedChallengeNode(activeChallenge, singleSelectedNode.id),
                )}
                onToggleInput={handleToggleInput}
                onStepClock={handleStepClock}
                onUpdateLabel={handleUpdateNodeLabel}
                onUpdateRomData={handleUpdateNodeRomData}
                onReplaceGate={
                  isReadOnlyTemplate ||
                  (activeChallenge &&
                    isFixedChallengeNode(activeChallenge, singleSelectedNode.id))
                    ? undefined
                    : handleReplaceGate
                }
                onUpdateCustomMeta={handleUpdateCustomMeta}
                onCommitCustomTitle={handleCommitCustomTitle}
                onUpdateCustomPinLabel={handleUpdateCustomPinLabel}
                onEditCustomInternals={handleEnterSubCircuitEditFromNode}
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
                dockSide={activeChallenge ? 'left' : 'right'}
                onUpdateGroup={handleUpdateGroup}
                onFitToNodes={handleFitGroupToNodes}
                onBundleGroup={handleBundleGroup}
                onDeleteGroupOnly={handleDeleteGroupOnly}
                onDismiss={() => setInspectorDismissed(true)}
              />
            )}
            </main>

          <ContextMenu
            target={contextMenuTarget}
            targetNodeType={
              contextMenuTarget?.type === 'node' && contextMenuTarget.nodeId
                ? (present.nodes.find((n) => n.id === contextMenuTarget.nodeId)?.type ?? null)
                : null
            }
            hasClipboard={clipboard !== null && clipboard.nodes.length > 0}
            selectedNodeCount={selectedNodeIds.size}
            readOnly={isReadOnlyTemplate}
            onForkTemplate={handleForkTemplateToMyCircuit}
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
              handleOpenCustomBundleModal(targetSet);
            }}
            onEditCustomInternals={(nodeId) => handleEnterSubCircuitEditFromNode(nodeId)}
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
        </div>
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
            background={settings.theme === 'dark' ? '#181F2E' : '#FFFFFF'}
            color={settings.theme === 'dark' ? '#F1F5F9' : '#1E293B'}
            fuseColor={
              toastState.tone === 'success'
                ? settings.theme === 'dark'
                  ? '#10B981'
                  : '#059669'
                : settings.theme === 'dark'
                  ? '#60A5FA'
                  : '#3B66E0'
            }
            width={364}
            radius={14}
            duration={toastState.duration}
            fuse="bottom"
            pauseOnHover
            closeButton
            dismissible
            className={
              activeView === 'editor'
                ? activeChallenge
                  ? 'data-[inline=false]:!left-[calc(0.75rem+var(--safe-left))] data-[inline=false]:!right-auto data-[inline=false]:!bottom-[calc(146px+var(--safe-bottom))] lg:data-[inline=false]:!left-[calc(254px+var(--safe-left))] lg:data-[inline=false]:!bottom-[calc(4rem+var(--safe-bottom))] max-[600px]:data-[inline=false]:!left-[calc(0.75rem+var(--safe-left))] max-[600px]:data-[inline=false]:!right-auto max-[600px]:data-[inline=false]:!bottom-[calc(172px+var(--safe-bottom))] [&_[role=status]]:border [&_[role=status]]:border-[var(--border-strong)] [&_[role=status]]:shadow-[var(--shadow-floating)]'
                  : 'data-[inline=false]:!right-[calc(0.75rem+var(--safe-right))] data-[inline=false]:!bottom-[calc(178px+var(--safe-bottom))] lg:data-[inline=false]:!bottom-[calc(4rem+var(--safe-bottom))] max-[600px]:data-[inline=false]:!right-[calc(0.75rem+var(--safe-right))] max-[600px]:data-[inline=false]:!bottom-[calc(172px+var(--safe-bottom))] [&_[role=status]]:border [&_[role=status]]:border-[var(--border-strong)] [&_[role=status]]:shadow-[var(--shadow-floating)]'
                : 'data-[inline=false]:!right-[calc(1rem+var(--safe-right))] data-[inline=false]:!bottom-[calc(1rem+var(--safe-bottom))] max-[600px]:data-[inline=false]:!left-[calc(0.75rem+var(--safe-left))] max-[600px]:data-[inline=false]:!right-[calc(0.75rem+var(--safe-right))] [&_[role=status]]:border [&_[role=status]]:border-[var(--border-strong)] [&_[role=status]]:shadow-[var(--shadow-floating)]'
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
        onForkTemplate={handleForkTemplateToMyCircuit}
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
        canClearCanvas={activeView === 'editor' && !isReadOnlyTemplate}
        cloudUser={cloudUser}
        cloudSyncStatus={cloudSyncStatus}
        onClose={() => setIsSettingsOpen(false)}
        onUpdateSettings={setSettings}
        onOpenAccount={() => setIsAccountOpen(true)}
        onOpenHelp={() => setIsHelpOpen(true)}
        onExportAllJson={handleExportAllJson}
        onImportJson={handleImportJson}
        onClearCanvas={() => {
          if (isReadOnlyTemplateRef.current) {
            handleResetTemplateRuntime();
            return;
          }
          if (activeChallengeIdRef.current) {
            handleResetChallenge();
            return;
          }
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

      <CustomCircuitModal
        open={pendingCustomBundle !== null}
        preview={pendingCustomBundle?.preview ?? null}
        sourceState={present}
        selectedNodeIds={pendingCustomBundle?.targetNodeIds ?? new Set()}
        customLibrary={customLibrary}
        editingLibraryId={subCircuitEdit?.libraryId}
        theme={settings.theme}
        onClose={() => setPendingCustomBundle(null)}
        onConfirm={handleConfirmCustomBundle}
      />

      <ConfirmDeleteModal
        isOpen={pendingDeleteCustomBlock !== null}
        circuitName={pendingDeleteCustomBlock?.title ?? ''}
        title="このマイICをライブラリから削除しますか？"
        description={(() => {
          if (!pendingDeleteCustomBlock) return '';
          const usage = countLibraryUsageAcrossCircuits(
            circuits,
            pendingDeleteCustomBlock.id,
          );
          if (usage.instanceCount > 0) {
            return `現在 ${usage.circuitCount}件の回路内で計${usage.instanceCount}個使用されています。削除しても配置済みのブロックは独立した回路としてそのまま動作し続けます。`;
          }
          return 'マイIC一覧から削除されます。すでにキャンバスへ配置済みのブロックがある場合は独立した回路として保持されます。';
        })()}
        confirmLabel="ライブラリから削除"
        onConfirm={handleConfirmDeleteCustomBlock}
        onCancel={() => setPendingDeleteCustomBlock(null)}
      />

      {(() => {
        const modalCircuit: CircuitDocument | null =
          shareModalTargetCircuit ??
          (activeDoc
            ? {
                ...activeDoc,
                nodes: present.nodes,
                wires: present.wires,
                groups: present.groups,
              }
            : null);
        if (!modalCircuit) return null;
        const existingShare =
          shareModalOverrideShare ??
          mySharedCircuits.find((s) => s.sourceCircuitId === modalCircuit.id) ??
          null;
        return (
          <ShareCircuitModal
            isOpen={isShareModalOpen}
            circuit={modalCircuit}
            cloudUser={cloudUser}
            existingShare={existingShare}
            onClose={() => {
              setIsShareModalOpen(false);
              setShareModalTargetCircuit(null);
              setShareModalOverrideShare(null);
            }}
            onSignIn={() => {
              setIsShareModalOpen(false);
              setIsAccountOpen(true);
            }}
            onPublished={(record) => {
              setMySharedCircuits((prev) => [
                record,
                ...prev.filter((item) => item.id !== record.id),
              ]);
              if (record.visibility === 'public') {
                setCommunityCircuits((prev) => [
                  record,
                  ...prev.filter((item) => item.id !== record.id),
                ]);
              }
              setShareModalOverrideShare(record);
            }}
            onUpdated={(record) => {
              setMySharedCircuits((prev) =>
                prev.map((item) => (item.id === record.id ? record : item)),
              );
              setCommunityCircuits((prev) => {
                const without = prev.filter((item) => item.id !== record.id);
                return record.visibility === 'public' ? [record, ...without] : without;
              });
              setActiveSharedRecord((prev) =>
                prev && prev.id === record.id ? record : prev,
              );
              setShareModalOverrideShare(record);
            }}
            onUnpublished={(shareId) => {
              setMySharedCircuits((prev) =>
                prev.filter((item) => item.id !== shareId),
              );
              setCommunityCircuits((prev) =>
                prev.filter((item) => item.id !== shareId),
              );
              setShareModalOverrideShare(null);
              if (activeSharedRecordRef.current?.id === shareId) {
                handleGoHome();
              }
            }}
            onOpenSharedPreview={(urlPath) => {
              const hashIdx = urlPath.indexOf('#');
              const pathname = hashIdx >= 0 ? urlPath.slice(0, hashIdx) : urlPath;
              const hash = hashIdx >= 0 ? urlPath.slice(hashIdx) : '';
              const parsed = parseAppRoute(pathname, hash);
              if (parsed.kind === 'share') {
                void openCloudSharedCircuit(parsed.shareId);
              } else if (parsed.kind === 'shareUrl') {
                void openUrlSharedCircuit(parsed.token);
              }
            }}
          />
        );
      })()}
    </div>
  );
}
