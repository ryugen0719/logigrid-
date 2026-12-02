import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  CircuitDocument,
  CustomBlockLibraryItem,
  WireStyle,
} from '../types/circuit';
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
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        tx.set(ref, {
          uid,
          displayName: safeDisplayName,
          activeCircuitId: safeActiveId,
          wireStyle: safeWireStyle,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(ref, {
          displayName: safeDisplayName,
          activeCircuitId: safeActiveId,
          wireStyle: safeWireStyle,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertCloudCircuit(
  uid: string,
  circuit: CircuitDocument,
  _existsInCloud?: boolean,
): Promise<void> {
  if (!isFirestoreSafeId(uid) || !isFirestoreSafeId(circuit.id)) return;
  const path = `users/${uid}/circuits/${circuit.id}`;
  const ref = doc(db, 'users', uid, 'circuits', circuit.id);

  const cleanName = (circuit.name || '無題の回路').trim().slice(0, 80) || '無題の回路';
  const cleanNodes = stripUndefinedDeep(circuit.nodes.slice(0, 600));
  const cleanWires = stripUndefinedDeep(circuit.wires.slice(0, 1500));
  const cleanGroups = stripUndefinedDeep((circuit.groups ?? []).slice(0, 100));
  const clientUpdatedAt =
    typeof circuit.updatedAt === 'number' && Number.isFinite(circuit.updatedAt) && circuit.updatedAt >= 0
      ? circuit.updatedAt
      : Date.now();

  let attemptedOp = OperationType.WRITE;
  try {
    await runTransaction(db, async (tx) => {
      const existingSnap = await tx.get(ref);
      if (existingSnap.exists()) {
        attemptedOp = OperationType.UPDATE;
        tx.update(ref, {
          name: cleanName,
          nodes: cleanNodes,
          wires: cleanWires,
          groups: cleanGroups,
          clientUpdatedAt,
          updatedAt: serverTimestamp(),
        });
      } else {
        attemptedOp = OperationType.CREATE;
        tx.set(ref, {
          id: circuit.id,
          ownerId: uid,
          name: cleanName,
          nodes: cleanNodes,
          wires: cleanWires,
          groups: cleanGroups,
          clientUpdatedAt,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, attemptedOp, path);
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

export async function upsertCloudCustomBlock(
  uid: string,
  item: CustomBlockLibraryItem,
  _existsInCloud?: boolean,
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
    typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt) && item.updatedAt >= 0
      ? item.updatedAt
      : Date.now();

  let attemptedOp = OperationType.WRITE;
  try {
    await runTransaction(db, async (tx) => {
      const existingSnap = await tx.get(ref);
      if (existingSnap.exists()) {
        attemptedOp = OperationType.UPDATE;
        tx.update(ref, {
          title: cleanTitle,
          memo: cleanMemo,
          block: cleanBlock,
          clientUpdatedAt,
          updatedAt: serverTimestamp(),
        });
      } else {
        attemptedOp = OperationType.CREATE;
        tx.set(ref, {
          id: item.id,
          ownerId: uid,
          title: cleanTitle,
          memo: cleanMemo,
          block: cleanBlock,
          clientUpdatedAt,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, attemptedOp, path);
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
