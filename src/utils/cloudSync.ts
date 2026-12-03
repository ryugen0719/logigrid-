import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  ChallengeProgressMap,
  ChallengeProgressRecord,
} from '../types/challenge';
import type {
  CircuitDocument,
  CustomBlockLibraryItem,
  WireStyle,
} from '../types/circuit';
import { sanitizeChallengeProgressRecord } from './challengeStorage';
import {
  sanitizeCircuitDocument,
  sanitizeCustomBlockLibraryItem,
} from './circuitOps';

const VALID_DOC_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

export interface SnapshotSyncMeta {
  fromCache: boolean;
  hasPendingWrites: boolean;
}

export function isFirestoreSafeId(id: string): boolean {
  return VALID_DOC_ID_RE.test(id);
}

/**
 * Recursively strips `undefined` properties so Firestore never rejects payloads,
 * while preserving Firestore FieldValue sentinels (e.g., serverTimestamp()).
 */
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

function getFirestoreErrorCode(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error) {
    return String((error as { code?: unknown }).code ?? '');
  }
  return '';
}

/**
 * Ensures the parent `/users/{uid}` workspace document exists with minimal reads/writes.
 * If the document already exists and displayName is unchanged, performs 0 writes.
 */
export async function ensureUserWorkspace(
  uid: string,
  options: {
    displayName?: string | null;
    activeCircuitId?: string;
    wireStyle?: WireStyle;
  },
): Promise<void> {
  if (!isFirestoreSafeId(uid)) return;
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  const safeDisplayName = (options.displayName ?? '').trim().slice(0, 80);
  const safeActiveId =
    options.activeCircuitId && isFirestoreSafeId(options.activeCircuitId)
      ? options.activeCircuitId
      : '';
  const safeWireStyle: WireStyle =
    options.wireStyle === 'straight' ? 'straight' : 'bezier';

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        displayName: safeDisplayName,
        activeCircuitId: safeActiveId,
        wireStyle: safeWireStyle,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const existing = snap.data();
    const needsProfileUpdate =
      safeDisplayName.length > 0 && existing.displayName !== safeDisplayName;
    if (needsProfileUpdate) {
      await updateDoc(ref, {
        displayName: safeDisplayName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Writes a circuit document using direct updateDoc/setDoc (0 reads + 1 write)
 * instead of a read-before-write transaction, with safe fallback if existence changed.
 */
export async function upsertCloudCircuit(
  uid: string,
  circuit: CircuitDocument,
  existsInCloud?: boolean,
): Promise<void> {
  if (!isFirestoreSafeId(uid) || !isFirestoreSafeId(circuit.id)) return;
  const path = `users/${uid}/circuits/${circuit.id}`;
  const ref = doc(db, 'users', uid, 'circuits', circuit.id);

  const cleanName = (circuit.name || '無題の回路').trim().slice(0, 80) || '無題の回路';
  const cleanNodes = stripUndefinedDeep(circuit.nodes.slice(0, 600));
  const cleanWires = stripUndefinedDeep(circuit.wires.slice(0, 1500));
  const cleanGroups = stripUndefinedDeep((circuit.groups ?? []).slice(0, 100));
  const clientUpdatedAt =
    typeof circuit.updatedAt === 'number' &&
    Number.isFinite(circuit.updatedAt) &&
    circuit.updatedAt >= 0
      ? circuit.updatedAt
      : Date.now();

  const updatePayload = {
    name: cleanName,
    nodes: cleanNodes,
    wires: cleanWires,
    groups: cleanGroups,
    clientUpdatedAt,
    updatedAt: serverTimestamp(),
  };

  const createPayload = {
    id: circuit.id,
    ownerId: uid,
    ...updatePayload,
    createdAt: serverTimestamp(),
  };

  if (existsInCloud) {
    try {
      await updateDoc(ref, updatePayload);
      return;
    } catch (error) {
      const code = getFirestoreErrorCode(error);
      if (code === 'not-found') {
        try {
          await setDoc(ref, createPayload);
          return;
        } catch (createErr) {
          handleFirestoreError(createErr, OperationType.CREATE, path);
        }
      }
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
    return;
  }

  try {
    await setDoc(ref, createPayload);
  } catch (error) {
    const code = getFirestoreErrorCode(error);
    // If document already existed remotely, `setDoc` fails update rule because createdAt != existing.createdAt
    if (code === 'permission-denied' || code === 'already-exists') {
      try {
        await updateDoc(ref, updatePayload);
        return;
      } catch (updateErr) {
        handleFirestoreError(updateErr, OperationType.UPDATE, path);
      }
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudCircuit(
  uid: string,
  circuitId: string,
): Promise<void> {
  if (!isFirestoreSafeId(uid) || !isFirestoreSafeId(circuitId)) return;
  const path = `users/${uid}/circuits/${circuitId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'circuits', circuitId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Writes a custom IC library item using direct updateDoc/setDoc (0 reads + 1 write)
 * with safe existence fallback.
 */
export async function upsertCloudCustomBlock(
  uid: string,
  item: CustomBlockLibraryItem,
  existsInCloud?: boolean,
): Promise<void> {
  if (!isFirestoreSafeId(uid) || !isFirestoreSafeId(item.id)) return;
  const path = `users/${uid}/customBlocks/${item.id}`;
  const ref = doc(db, 'users', uid, 'customBlocks', item.id);

  const cleanTitle = (item.title || 'カスタムIC').trim().slice(0, 48) || 'カスタムIC';
  const cleanMemo = (item.memo ?? item.block.memo ?? '').trim().slice(0, 300);
  const cleanBlock = stripUndefinedDeep({
    title: cleanTitle,
    memo: cleanMemo,
    nodes: item.block.nodes.slice(0, 250),
    wires: item.block.wires.slice(0, 600),
    inputs: item.block.inputs.slice(0, 32),
    outputs: item.block.outputs.slice(0, 32),
  });
  const clientUpdatedAt =
    typeof item.updatedAt === 'number' &&
    Number.isFinite(item.updatedAt) &&
    item.updatedAt >= 0
      ? item.updatedAt
      : Date.now();

  const updatePayload = {
    title: cleanTitle,
    memo: cleanMemo,
    block: cleanBlock,
    clientUpdatedAt,
    updatedAt: serverTimestamp(),
  };

  const createPayload = {
    id: item.id,
    ownerId: uid,
    ...updatePayload,
    createdAt: serverTimestamp(),
  };

  if (existsInCloud) {
    try {
      await updateDoc(ref, updatePayload);
      return;
    } catch (error) {
      const code = getFirestoreErrorCode(error);
      if (code === 'not-found') {
        try {
          await setDoc(ref, createPayload);
          return;
        } catch (createErr) {
          handleFirestoreError(createErr, OperationType.CREATE, path);
        }
      }
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
    return;
  }

  try {
    await setDoc(ref, createPayload);
  } catch (error) {
    const code = getFirestoreErrorCode(error);
    if (code === 'permission-denied' || code === 'already-exists') {
      try {
        await updateDoc(ref, updatePayload);
        return;
      } catch (updateErr) {
        handleFirestoreError(updateErr, OperationType.UPDATE, path);
      }
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudCustomBlock(
  uid: string,
  blockId: string,
): Promise<void> {
  if (!isFirestoreSafeId(uid) || !isFirestoreSafeId(blockId)) return;
  const path = `users/${uid}/customBlocks/${blockId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'customBlocks', blockId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeUserCircuits(
  uid: string,
  onData: (
    circuits: CircuitDocument[],
    cloudIds: Set<string>,
    meta: SnapshotSyncMeta,
  ) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `users/${uid}/circuits`;
  const q = query(
    collection(db, 'users', uid, 'circuits'),
    where('ownerId', '==', uid),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const docs: CircuitDocument[] = [];
      const ids = new Set<string>();
      for (const docSnap of snapshot.docs) {
        ids.add(docSnap.id);
        const raw = docSnap.data();
        const sanitized = sanitizeCircuitDocument({
          id: docSnap.id,
          name: raw.name,
          nodes: raw.nodes,
          wires: raw.wires,
          groups: raw.groups,
          updatedAt:
            typeof raw.clientUpdatedAt === 'number'
              ? raw.clientUpdatedAt
              : Date.now(),
        });
        if (sanitized) docs.push(sanitized);
      }
      docs.sort((a, b) => b.updatedAt - a.updatedAt);
      onData(docs, ids, {
        fromCache: snapshot.metadata.fromCache,
        hasPendingWrites: snapshot.metadata.hasPendingWrites,
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeUserCustomBlocks(
  uid: string,
  onData: (
    blocks: CustomBlockLibraryItem[],
    cloudIds: Set<string>,
    meta: SnapshotSyncMeta,
  ) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `users/${uid}/customBlocks`;
  const q = query(
    collection(db, 'users', uid, 'customBlocks'),
    where('ownerId', '==', uid),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: CustomBlockLibraryItem[] = [];
      const ids = new Set<string>();
      for (const docSnap of snapshot.docs) {
        ids.add(docSnap.id);
        const raw = docSnap.data();
        const sanitized = sanitizeCustomBlockLibraryItem({
          id: docSnap.id,
          title: raw.title,
          memo: raw.memo,
          block: raw.block,
          updatedAt:
            typeof raw.clientUpdatedAt === 'number'
              ? raw.clientUpdatedAt
              : Date.now(),
        });
        if (sanitized) items.push(sanitized);
      }
      items.sort((a, b) => b.updatedAt - a.updatedAt);
      onData(items, ids, {
        fromCache: snapshot.metadata.fromCache,
        hasPendingWrites: snapshot.metadata.hasPendingWrites,
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

/**
 * Writes a challenge progress document using direct updateDoc/setDoc (0 reads + 1 write)
 * with defensive payload clamping matching firebase-blueprint.json & firestore.rules.
 */
export async function upsertCloudChallengeProgress(
  uid: string,
  record: ChallengeProgressRecord,
  existsInCloud?: boolean,
): Promise<void> {
  if (!isFirestoreSafeId(uid) || !isFirestoreSafeId(record.challengeId)) return;
  const path = `users/${uid}/challengeProgress/${record.challengeId}`;
  const ref = doc(db, 'users', uid, 'challengeProgress', record.challengeId);

  const cleanStatus =
    record.status === 'cleared'
      ? 'cleared'
      : record.status === 'in_progress'
        ? 'in_progress'
        : 'untouched';
  const cleanBestStars = Math.max(0, Math.min(3, Math.round(record.bestStars)));
  const cleanHints = Math.max(0, Math.min(2, Math.round(record.hintsRevealed)));
  const cleanDraftNodes = stripUndefinedDeep(record.draftNodes.slice(0, 250));
  const cleanDraftWires = stripUndefinedDeep(record.draftWires.slice(0, 600));
  const clientUpdatedAt =
    typeof record.updatedAt === 'number' &&
    Number.isFinite(record.updatedAt) &&
    record.updatedAt >= 0
      ? record.updatedAt
      : Date.now();

  const updatePayload: Record<string, unknown> = {
    status: cleanStatus,
    bestStars: cleanBestStars,
    hintsRevealed: cleanHints,
    draftNodes: cleanDraftNodes,
    draftWires: cleanDraftWires,
    clientUpdatedAt,
    updatedAt: serverTimestamp(),
  };

  if (
    typeof record.bestGateCount === 'number' &&
    Number.isFinite(record.bestGateCount) &&
    record.bestGateCount >= 0
  ) {
    updatePayload.bestGateCount = Math.min(600, Math.round(record.bestGateCount));
  }
  if (
    typeof record.clearedAt === 'number' &&
    Number.isFinite(record.clearedAt) &&
    record.clearedAt >= 0
  ) {
    updatePayload.clearedAt = record.clearedAt;
  }

  const createPayload = {
    challengeId: record.challengeId,
    ownerId: uid,
    ...updatePayload,
    createdAt: serverTimestamp(),
  };

  if (existsInCloud) {
    try {
      await updateDoc(ref, updatePayload);
      return;
    } catch (error) {
      const code = getFirestoreErrorCode(error);
      if (code === 'not-found') {
        try {
          await setDoc(ref, createPayload);
          return;
        } catch (createErr) {
          handleFirestoreError(createErr, OperationType.CREATE, path);
        }
      }
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
    return;
  }

  try {
    await setDoc(ref, createPayload);
  } catch (error) {
    const code = getFirestoreErrorCode(error);
    if (code === 'permission-denied' || code === 'already-exists') {
      try {
        await updateDoc(ref, updatePayload);
        return;
      } catch (updateErr) {
        handleFirestoreError(updateErr, OperationType.UPDATE, path);
      }
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeUserChallengeProgress(
  uid: string,
  onData: (
    progressMap: ChallengeProgressMap,
    cloudIds: Set<string>,
    meta: SnapshotSyncMeta,
  ) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `users/${uid}/challengeProgress`;
  const q = query(
    collection(db, 'users', uid, 'challengeProgress'),
    where('ownerId', '==', uid),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const map: ChallengeProgressMap = {};
      const ids = new Set<string>();
      for (const docSnap of snapshot.docs) {
        ids.add(docSnap.id);
        const raw = docSnap.data();
        const sanitized = sanitizeChallengeProgressRecord({
          challengeId: docSnap.id,
          status: raw.status,
          bestStars: raw.bestStars,
          bestGateCount:
            typeof raw.bestGateCount === 'number' ? raw.bestGateCount : null,
          hintsRevealed: raw.hintsRevealed,
          draftNodes: raw.draftNodes,
          draftWires: raw.draftWires,
          clearedAt: typeof raw.clearedAt === 'number' ? raw.clearedAt : null,
          updatedAt:
            typeof raw.clientUpdatedAt === 'number'
              ? raw.clientUpdatedAt
              : Date.now(),
        });
        if (sanitized) {
          map[sanitized.challengeId] = sanitized;
        }
      }
      onData(map, ids, {
        fromCache: snapshot.metadata.fromCache,
        hasPendingWrites: snapshot.metadata.hasPendingWrites,
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

