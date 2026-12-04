import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CIRCUITS_BACKUP_KEY,
  CIRCUITS_STORAGE_KEY,
  isSampleCircuitId,
  loadActiveDraft,
  loadCircuitsWithRecovery,
  loadCustomBlockLibrary,
  loadMainCircuitId,
  loadOpenedTimestamps,
  loadSettings,
  mergeCloudAndLocalBlocks,
  mergeCloudAndLocalCircuits,
  moveCircuitToTrash,
  persistCircuits,
  pushCircuitSnapshot,
  reconcileDraftRecovery,
  restoreCircuitFromTrash,
  saveActiveDraft,
  saveCustomBlockLibrary,
  saveMainCircuitId,
  saveOpenedTimestamps,
  SETTINGS_STORAGE_KEY,
  sortCircuitsByRecency,
  type StorageLike,
} from './storage';
import type { CircuitDocument, CustomBlockLibraryItem } from '../types/circuit';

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

test('custom IC library persists and reloads cleanly', () => {
  const storage = new MemoryStorage();
  const item: CustomBlockLibraryItem = {
    id: 'ic_test_1',
    title: '半加算器IC',
    memo: '再利用テスト',
    block: {
      title: '半加算器IC',
      memo: '再利用テスト',
      nodes: [{ id: 'x1', type: 'XOR', x: 0, y: 0 }],
      wires: [],
      inputs: [
        { portId: 'in0', direction: 'in', label: 'A', targetNodeId: 'x1', targetPortId: 'in0' },
        { portId: 'in1', direction: 'in', label: 'B', targetNodeId: 'x1', targetPortId: 'in1' },
      ],
      outputs: [
        { portId: 'out0', direction: 'out', label: 'S', targetNodeId: 'x1', targetPortId: 'out0' },
      ],
    },
    updatedAt: 5000,
  };

  assert.equal(saveCustomBlockLibrary([item], storage), true);
  const loaded = loadCustomBlockLibrary(storage);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].id, 'ic_test_1');
  assert.equal(loaded[0].title, '半加算器IC');
});

test('mergeCloudAndLocalCircuits & mergeCloudAndLocalBlocks reconcile newer versions and local-only items', () => {
  const localOnly = makeDoc('loc1', 'ローカルのみ', 3000);
  const localNewer = makeDoc('shared1', 'ローカル新しい', 8000);
  const localOlder = makeDoc('shared2', 'ローカル古い', 2000);

  const cloudOlder = makeDoc('shared1', 'クラウド古い', 4000);
  const cloudNewer = makeDoc('shared2', 'クラウド新しい', 9000);
  const cloudOnly = makeDoc('cld1', 'クラウドのみ', 5000);

  const { merged, toUpload } = mergeCloudAndLocalCircuits(
    [localOnly, localNewer, localOlder],
    [cloudOlder, cloudNewer, cloudOnly],
  );

  assert.equal(merged.length, 4);
  assert.equal(merged.find((c) => c.id === 'shared1')?.name, 'ローカル新しい');
  assert.equal(merged.find((c) => c.id === 'shared2')?.name, 'クラウド新しい');
  assert.deepEqual(
    toUpload.map((c) => c.id).sort(),
    ['loc1', 'shared1'],
  );

  const mkBlock = (id: string, title: string, updatedAt: number): CustomBlockLibraryItem => ({
    id,
    title,
    block: {
      title,
      nodes: [{ id: 'n', type: 'NOT', x: 0, y: 0 }],
      wires: [],
      inputs: [{ portId: 'in0', direction: 'in', label: 'A', targetNodeId: 'n', targetPortId: 'in0' }],
      outputs: [{ portId: 'out0', direction: 'out', label: 'Y', targetNodeId: 'n', targetPortId: 'out0' }],
    },
    updatedAt,
  });

  const blockMerge = mergeCloudAndLocalBlocks(
    [mkBlock('b1', 'ローカルIC', 6000)],
    [mkBlock('b2', 'クラウドIC', 7000)],
  );
  assert.equal(blockMerge.merged.length, 2);
  assert.deepEqual(blockMerge.toUpload.map((b) => b.id), ['b1']);
});

test('sortCircuitsByRecency pins active circuit first and sorts remaining by last opened time descending', () => {
  const docs = [
    makeDoc('c1', '古い回路', 1000),
    makeDoc('c2', '最近開いた回路', 1500),
    makeDoc('c3', '今開いている回路', 500),
    makeDoc('c4', '未開の新しい回路', 4000),
  ];
  const openedAtMap = {
    c1: 2000,
    c2: 9000,
    c3: 100, // older timestamp, yet active -> must still be #1
  };
  const sorted = sortCircuitsByRecency(docs, 'c3', openedAtMap);
  assert.deepEqual(
    sorted.map((d) => d.id),
    ['c3', 'c2', 'c4', 'c1'],
  );

  assert.equal(isSampleCircuitId('sample_half_adder'), true);
  assert.equal(isSampleCircuitId('circuit_123'), false);

  const storage = new MemoryStorage();
  saveOpenedTimestamps({ c1: 1234, c2: 5678 }, storage);
  assert.deepEqual(loadOpenedTimestamps(storage), { c1: 1234, c2: 5678 });

  saveMainCircuitId('c2', storage);
  assert.equal(loadMainCircuitId(storage), 'c2');
  saveMainCircuitId(null, storage);
  assert.equal(loadMainCircuitId(storage), null);
});

test('loadSettings migrates legacy orthogonal wireStyle to straight and preserves bezier/straight', () => {
  const storage = new MemoryStorage();
  storage.setItem(
    SETTINGS_STORAGE_KEY,
    JSON.stringify({ wireStyle: 'orthogonal', snapToGrid: false }),
  );
  const migrated = loadSettings(storage);
  assert.equal(migrated.wireStyle, 'straight');
  assert.equal(migrated.snapToGrid, false);

  storage.setItem(
    SETTINGS_STORAGE_KEY,
    JSON.stringify({ wireStyle: 'bezier' }),
  );
  assert.equal(loadSettings(storage).wireStyle, 'bezier');
});

test('loadSettings defaults showMinimap to false and theme to light, and persists dark mode cleanly', () => {
  const storage = new MemoryStorage();
  const initial = loadSettings(storage);
  assert.equal(initial.showMinimap, false);
  assert.equal(initial.theme, 'light');

  storage.setItem(
    SETTINGS_STORAGE_KEY,
    JSON.stringify({ showMinimap: true, theme: 'dark' }),
  );
  const updated = loadSettings(storage);
  assert.equal(updated.showMinimap, true);
  assert.equal(updated.theme, 'dark');

  // Invalid theme falls back safely to light
  storage.setItem(
    SETTINGS_STORAGE_KEY,
    JSON.stringify({ theme: 'neon-invalid' }),
  );
  assert.equal(loadSettings(storage).theme, 'light');
});


