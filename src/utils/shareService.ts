import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type { CircuitGroup, CircuitNode, CircuitWire } from '../types/circuit';
import {
  SHARE_LIMITS,
  type SharedCircuitRecord,
  type ShareLinkMap,
  type ShareVisibility,
} from '../types/share';
import { sanitizeCircuitDocument } from './circuitOps';
import { isFirestoreSafeId } from './cloudSync';
import { clampShareText, generateShareId } from './shareCodec';

const LOCAL_SHARE_LINKS_KEY = 'logigrid.share.links.v1';
const LOCAL_AUTHOR_NAME_KEY = 'logigrid.share.authorName.v1';

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      return value;
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function toEpochMs(value: unknown, fallback = Date.now()): number {
  if (value instanceof Timestamp) {
    return value.toMillis();
  }
  if (
    value &&
    typeof value === 'object' &&
    'toMillis' in value &&
    typeof (value as { toMillis?: unknown }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  return fallback;
}

function mapDocToSharedCircuit(
  id: string,
  raw: Record<string, unknown>,
): SharedCircuitRecord | null {
  const title = clampShareText(
    typeof raw.title === 'string' ? raw.title : '',
    SHARE_LIMITS.MAX_TITLE,
  );
  if (!title) return null;

  const sanitized = sanitizeCircuitDocument({
    id,
    name: title,
    nodes: raw.nodes,
    wires: raw.wires,
    groups: raw.groups,
    updatedAt: toEpochMs(raw.updatedAt),
  });
  if (!sanitized) return null;

  const visibility: ShareVisibility =
    raw.visibility === 'public' ? 'public' : 'unlisted';
  const description = clampShareText(
    typeof raw.description === 'string' ? raw.description : '',
    SHARE_LIMITS.MAX_DESCRIPTION,
  );
  const authorName =
    clampShareText(
      typeof raw.authorName === 'string' ? raw.authorName : '',
      SHARE_LIMITS.MAX_AUTHOR,
    ) || 'ユーザー';

  const likesCount =
    typeof raw.likesCount === 'number' && Number.isFinite(raw.likesCount)
      ? Math.max(0, Math.floor(raw.likesCount))
      : 0;
  const forkCount =
    typeof raw.forkCount === 'number' && Number.isFinite(raw.forkCount)
      ? Math.max(0, Math.floor(raw.forkCount))
      : 0;

  return {
    id,
    source: 'cloud',
    ownerId: typeof raw.ownerId === 'string' ? raw.ownerId : null,
    sourceCircuitId:
      typeof raw.sourceCircuitId === 'string' ? raw.sourceCircuitId : null,
    visibility,
    title: sanitized.name,
    description,
    authorName,
    nodes: sanitized.nodes,
    wires: sanitized.wires,
    groups: sanitized.groups,
    gateCount: sanitized.nodes.length,
    wireCount: sanitized.wires.length,
    likesCount,
    forkCount,
    createdAt: toEpochMs(raw.createdAt),
    updatedAt: toEpochMs(raw.updatedAt),
  };
}

export function loadLocalShareLinks(): ShareLinkMap {
  try {
    const raw = window.localStorage.getItem(LOCAL_SHARE_LINKS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const out: ShareLinkMap = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof k === 'string' && typeof v === 'string' && isFirestoreSafeId(v)) {
        out[k] = v;
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function saveLocalShareLink(sourceCircuitId: string, shareId: string): void {
  try {
    const current = loadLocalShareLinks();
    current[sourceCircuitId] = shareId;
    window.localStorage.setItem(LOCAL_SHARE_LINKS_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage quota errors
  }
}

export function removeLocalShareLink(sourceCircuitId: string): void {
  try {
    const current = loadLocalShareLinks();
    if (sourceCircuitId in current) {
      delete current[sourceCircuitId];
      window.localStorage.setItem(LOCAL_SHARE_LINKS_KEY, JSON.stringify(current));
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadSavedAuthorName(): string {
  try {
    return clampShareText(
      window.localStorage.getItem(LOCAL_AUTHOR_NAME_KEY) ?? '',
      SHARE_LIMITS.MAX_AUTHOR,
    );
  } catch {
    return '';
  }
}

export function saveAuthorName(name: string): void {
  try {
    const cleaned = clampShareText(name, SHARE_LIMITS.MAX_AUTHOR);
    if (cleaned) {
      window.localStorage.setItem(LOCAL_AUTHOR_NAME_KEY, cleaned);
    }
  } catch {
    // Ignore storage errors
  }
}

export async function publishCloudSharedCircuit(params: {
  uid: string;
  sourceCircuitId: string;
  title: string;
  description: string;
  authorName: string;
  visibility: ShareVisibility;
  nodes: CircuitNode[];
  wires: CircuitWire[];
  groups?: CircuitGroup[];
}): Promise<SharedCircuitRecord> {
  const shareId = generateShareId(11);
  if (!isFirestoreSafeId(params.uid) || !isFirestoreSafeId(shareId)) {
    throw new Error('Invalid identifier');
  }
  const safeSourceId = isFirestoreSafeId(params.sourceCircuitId)
    ? params.sourceCircuitId
    : `src_${generateShareId(8)}`;

  const cleanTitle =
    clampShareText(params.title, SHARE_LIMITS.MAX_TITLE) || '無題の回路';
  const cleanDescription = clampShareText(
    params.description,
    SHARE_LIMITS.MAX_DESCRIPTION,
  );
  const cleanAuthor =
    clampShareText(params.authorName, SHARE_LIMITS.MAX_AUTHOR) || 'ユーザー';
  const cleanNodes = stripUndefinedDeep(params.nodes.slice(0, SHARE_LIMITS.MAX_NODES));
  const cleanWires = stripUndefinedDeep(params.wires.slice(0, SHARE_LIMITS.MAX_WIRES));
  const cleanGroups = stripUndefinedDeep(
    (params.groups ?? []).slice(0, SHARE_LIMITS.MAX_GROUPS),
  );
  const visibility: ShareVisibility =
    params.visibility === 'public' ? 'public' : 'unlisted';

  const path = `sharedCircuits/${shareId}`;
  const ref = doc(db, 'sharedCircuits', shareId);

  try {
    await setDoc(ref, {
      id: shareId,
      ownerId: params.uid,
      sourceCircuitId: safeSourceId,
      visibility,
      title: cleanTitle,
      description: cleanDescription,
      authorName: cleanAuthor,
      nodes: cleanNodes,
      wires: cleanWires,
      groups: cleanGroups,
      gateCount: cleanNodes.length,
      wireCount: cleanWires.length,
      likesCount: 0,
      forkCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  saveLocalShareLink(safeSourceId, shareId);
  saveAuthorName(cleanAuthor);

  const now = Date.now();
  return {
    id: shareId,
    source: 'cloud',
    ownerId: params.uid,
    sourceCircuitId: safeSourceId,
    visibility,
    title: cleanTitle,
    description: cleanDescription,
    authorName: cleanAuthor,
    nodes: cleanNodes,
    wires: cleanWires,
    groups: cleanGroups,
    gateCount: cleanNodes.length,
    wireCount: cleanWires.length,
    likesCount: 0,
    forkCount: 0,
    createdAt: now,
    updatedAt: now,
  };
}

export async function updateCloudSharedCircuit(params: {
  shareId: string;
  title: string;
  description: string;
  authorName: string;
  visibility: ShareVisibility;
  nodes: CircuitNode[];
  wires: CircuitWire[];
  groups?: CircuitGroup[];
}): Promise<void> {
  if (!isFirestoreSafeId(params.shareId)) {
    throw new Error('Invalid shareId');
  }
  const cleanTitle =
    clampShareText(params.title, SHARE_LIMITS.MAX_TITLE) || '無題の回路';
  const cleanDescription = clampShareText(
    params.description,
    SHARE_LIMITS.MAX_DESCRIPTION,
  );
  const cleanAuthor =
    clampShareText(params.authorName, SHARE_LIMITS.MAX_AUTHOR) || 'ユーザー';
  const cleanNodes = stripUndefinedDeep(params.nodes.slice(0, SHARE_LIMITS.MAX_NODES));
  const cleanWires = stripUndefinedDeep(params.wires.slice(0, SHARE_LIMITS.MAX_WIRES));
  const cleanGroups = stripUndefinedDeep(
    (params.groups ?? []).slice(0, SHARE_LIMITS.MAX_GROUPS),
  );
  const visibility: ShareVisibility =
    params.visibility === 'public' ? 'public' : 'unlisted';

  const path = `sharedCircuits/${params.shareId}`;
  const ref = doc(db, 'sharedCircuits', params.shareId);

  try {
    await updateDoc(ref, {
      visibility,
      title: cleanTitle,
      description: cleanDescription,
      authorName: cleanAuthor,
      nodes: cleanNodes,
      wires: cleanWires,
      groups: cleanGroups,
      gateCount: cleanNodes.length,
      wireCount: cleanWires.length,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  saveAuthorName(cleanAuthor);
}

export async function unpublishCloudSharedCircuit(
  shareId: string,
  sourceCircuitId?: string | null,
): Promise<void> {
  if (!isFirestoreSafeId(shareId)) return;
  const path = `sharedCircuits/${shareId}`;
  try {
    await deleteDoc(doc(db, 'sharedCircuits', shareId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
  if (sourceCircuitId) {
    removeLocalShareLink(sourceCircuitId);
  }
}

export async function fetchCloudSharedCircuit(
  shareId: string,
): Promise<SharedCircuitRecord | null> {
  if (!isFirestoreSafeId(shareId)) return null;
  const path = `sharedCircuits/${shareId}`;
  try {
    const snap = await getDoc(doc(db, 'sharedCircuits', shareId));
    if (!snap.exists()) return null;
    return mapDocToSharedCircuit(snap.id, snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchPublicSharedCircuits(
  maxItems = 60,
): Promise<SharedCircuitRecord[]> {
  const path = 'sharedCircuits';
  const q = query(
    collection(db, 'sharedCircuits'),
    where('visibility', '==', 'public'),
    limit(maxItems),
  );
  try {
    const snap = await getDocs(q);
    const results: SharedCircuitRecord[] = [];
    for (const d of snap.docs) {
      const mapped = mapDocToSharedCircuit(d.id, d.data());
      if (mapped) results.push(mapped);
    }
    results.sort((a, b) => b.updatedAt - a.updatedAt);
    return results;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchMySharedCircuits(
  uid: string,
): Promise<SharedCircuitRecord[]> {
  if (!isFirestoreSafeId(uid)) return [];
  const path = 'sharedCircuits';
  const q = query(
    collection(db, 'sharedCircuits'),
    where('ownerId', '==', uid),
    limit(100),
  );
  try {
    const snap = await getDocs(q);
    const results: SharedCircuitRecord[] = [];
    for (const d of snap.docs) {
      const mapped = mapDocToSharedCircuit(d.id, d.data());
      if (mapped) results.push(mapped);
    }
    results.sort((a, b) => b.updatedAt - a.updatedAt);
    return results;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchUserLikedStatus(
  shareIds: string[],
  uid: string,
): Promise<Set<string>> {
  const liked = new Set<string>();
  if (!isFirestoreSafeId(uid) || shareIds.length === 0) return liked;

  const uniqueIds = Array.from(new Set(shareIds)).filter(isFirestoreSafeId).slice(0, 40);
  const checks = await Promise.all(
    uniqueIds.map(async (shareId) => {
      try {
        const snap = await getDoc(
          doc(db, 'sharedCircuits', shareId, 'likes', uid),
        );
        return snap.exists() ? shareId : null;
      } catch {
        return null;
      }
    }),
  );

  for (const id of checks) {
    if (id) liked.add(id);
  }
  return liked;
}

/**
 * Atomically toggles a user's like on a cloud-shared circuit using writeBatch
 * (paired with Firestore rules `existsAfter` / `getAfter` invariants).
 */
export async function toggleSharedCircuitLike(
  shareId: string,
  uid: string,
  currentlyLiked: boolean,
): Promise<boolean> {
  if (!isFirestoreSafeId(shareId) || !isFirestoreSafeId(uid)) {
    throw new Error('Invalid shareId or uid');
  }

  const shareRef = doc(db, 'sharedCircuits', shareId);
  const likeRef = doc(db, 'sharedCircuits', shareId, 'likes', uid);
  const path = `sharedCircuits/${shareId}/likes/${uid}`;
  const batch = writeBatch(db);

  if (currentlyLiked) {
    batch.delete(likeRef);
    batch.update(shareRef, { likesCount: increment(-1) });
  } else {
    batch.set(likeRef, {
      shareId,
      userId: uid,
      createdAt: serverTimestamp(),
    });
    batch.update(shareRef, { likesCount: increment(1) });
  }

  try {
    await batch.commit();
    return !currentlyLiked;
  } catch (error) {
    handleFirestoreError(
      error,
      currentlyLiked ? OperationType.DELETE : OperationType.CREATE,
      path,
    );
  }
}

/**
 * Increments the cloud fork/copy counter when an authenticated user forks a shared circuit.
 * Non-blocking: returns true if incremented, false if skipped (e.g. guest user).
 */
export async function incrementSharedCircuitForkCount(
  shareId: string,
): Promise<boolean> {
  if (!isFirestoreSafeId(shareId)) return false;
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;
  try {
    await updateDoc(doc(db, 'sharedCircuits', shareId), {
      forkCount: increment(1),
    });
    return true;
  } catch {
    // Non-blocking: local fork always succeeds even if remote counter fails
    return false;
  }
}
