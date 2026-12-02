import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CIRCUITS_BACKUP_KEY,
  CIRCUITS_STORAGE_KEY,
  loadCircuitsWithRecovery,
  moveCircuitToTrash,
  persistCircuits,
  pushCircuitSnapshot,
  reconcileDraftRecovery,
  restoreCircuitFromTrash,
  saveActiveDraft,
  loadActiveDraft,
  type StorageLike,
} from './storage';
import type { CircuitDocument } from '../types/circuit';

class MemoryStorage implements StorageLike {
  map = new Map<string, string>();
  throwQuotaOnKey: string | null = null;

  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    if (this.throwQuotaOnKey === key) {
      const err = new Error('QuotaExceededError');
      err.name = 'QuotaExceededError';
      throw err;
    }
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

function makeDoc(id: string, name: string, updatedAt = 1000): CircuitDocument {
  return {
    id,
    name,
    updatedAt,
    nodes: [
      { id: `${id}_in`, type: 'INPUT', x: 40, y: 40, value: 1 },
      { id: `${id}_out`, type: 'OUTPUT', x: 200, y: 40 },
    ],
    wires: [
      {
        id: `${id}_w`,
        fromNodeId: `${id}_in`,
        fromPortId: 'out0',
        toNodeId: `${id}_out`,
        toPortId: 'in0',
      },
    ],
  };
}

test('persistCircuits writes primary and backup and recovers when primary is corrupted', () => {
  const storage = new MemoryStorage();
  const docs = [makeDoc('c1', '自作回路A', 5000)];
  const writeRes = persistCircuits(docs, storage);
  assert.equal(writeRes.ok, true);
  assert.equal(writeRes.backupOk, true);

  // Corrupt primary storage
  storage.setItem(CIRCUITS_STORAGE_KEY, '{broken-json');

  const recovered = loadCircuitsWithRecovery(storage);
  assert.equal(recovered.recoveredFromBackup, true);
  assert.equal(recovered.circuits.length, 1);
  assert.equal(recovered.circuits[0].id, 'c1');
  assert.equal(recovered.circuits[0].name, '自作回路A');
  // Primary should also be repaired automatically
  assert.ok(storage.getItem(CIRCUITS_STORAGE_KEY)?.includes('自作回路A'));
});

test('persistCircuits surfaces quota error instead of failing silently', () => {
  const storage = new MemoryStorage();
  storage.throwQuotaOnKey = CIRCUITS_STORAGE_KEY;

  const res = persistCircuits([makeDoc('c1', '大容量テスト')], storage);
  assert.equal(res.ok, false);
  assert.equal(res.quotaExceeded, true);
  assert.equal(res.backupOk, true);
  assert.ok(res.error);
});

test('reconcileDraftRecovery restores newer unsaved draft edits after crash or tab close', () => {
  const storage = new MemoryStorage();
  const saved = [makeDoc('c1', 'テスト', 1000)];

  saveActiveDraft(
    {
      circuitId: 'c1',
      name: 'テスト',
      nodes: [
        { id: 'c1_in', type: 'INPUT', x: 40, y: 40, value: 0 },
        { id: 'c1_not', type: 'NOT', x: 140, y: 40 },
        { id: 'c1_out', type: 'OUTPUT', x: 260, y: 40 },
      ],
      wires: [],
      updatedAt: 2000,
    },
    storage,
  );

  const loadedDraft = loadActiveDraft(storage);
  assert.ok(loadedDraft);
  const reconciled = reconcileDraftRecovery(saved, loadedDraft);
  assert.equal(reconciled.restoredDraftCircuitId, 'c1');
  assert.equal(reconciled.circuits[0].nodes.length, 3);
  assert.equal(reconciled.circuits[0].updatedAt, 2000);
});

test('trash soft-delete and restore preserves deleted circuits safely', () => {
  const c1 = makeDoc('c1', '回路1', 1000);
  const c2 = makeDoc('c2', '回路2', 2000);

  const deleted = moveCircuitToTrash([c1, c2], [], 'c2', 3000);
  assert.equal(deleted.nextCircuits.length, 1);
  assert.equal(deleted.nextTrash.length, 1);
  assert.equal(deleted.removed?.id, 'c2');

  // Cannot delete the very last remaining circuit
  const blocked = moveCircuitToTrash(deleted.nextCircuits, deleted.nextTrash, 'c1', 4000);
  assert.equal(blocked.removed, null);
  assert.equal(blocked.nextCircuits.length, 1);

  const restored = restoreCircuitFromTrash(deleted.nextCircuits, deleted.nextTrash, 'c2');
  assert.equal(restored.nextCircuits.length, 2);
  assert.equal(restored.nextTrash.length, 0);
  assert.equal(restored.restored?.name, '回路2');
});

test('pushCircuitSnapshot deduplicates identical state and caps history at 5', () => {
  const doc = makeDoc('c1', '履歴テスト');
  let snaps = pushCircuitSnapshot({}, 'c1', doc.nodes, doc.wires, 1000);
  assert.equal(snaps['c1'].length, 1);

  // Identical state does not create duplicate entry
  snaps = pushCircuitSnapshot(snaps, 'c1', doc.nodes, doc.wires, 2000);
  assert.equal(snaps['c1'].length, 1);

  for (let i = 1; i <= 6; i++) {
    snaps = pushCircuitSnapshot(
      snaps,
      'c1',
      [{ ...doc.nodes[0], x: 40 + i * 20 }, doc.nodes[1]],
      doc.wires,
      2000 + i * 100,
    );
  }
  assert.equal(snaps['c1'].length, 5);
  assert.equal(snaps['c1'][0].savedAt, 2600);
});

test('loadCircuitsWithRecovery discards corrupted items and invalid backup gracefully', () => {
  const storage = new MemoryStorage();
  const valid = makeDoc('valid1', '正常回路', 1000);
  storage.setItem(
    CIRCUITS_STORAGE_KEY,
    JSON.stringify([valid, { id: 'bad', type: 'UNKNOWN', nodes: 'oops' }]),
  );
  storage.setItem(CIRCUITS_BACKUP_KEY, JSON.stringify([valid]));

  const res = loadCircuitsWithRecovery(storage);
  assert.equal(res.circuits.length, 1);
  assert.equal(res.repairedCount, 1);
  assert.equal(res.circuits[0].id, 'valid1');
});
