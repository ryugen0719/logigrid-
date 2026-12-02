import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStarterFingerprintMap,
  computeCircuitFingerprint,
  computeCustomBlockFingerprint,
  planCircuitUploads,
  planCustomBlockUploads,
  shouldUploadCircuit,
} from './syncDiff';
import type { CircuitDocument, CustomBlockLibraryItem } from '../types/circuit';

function makeCircuit(id: string, name: string, updatedAt = 1000): CircuitDocument {
  return {
    id,
    name,
    updatedAt,
    nodes: [
      { id: 'in1', type: 'INPUT', x: 40, y: 40, value: 0 },
      { id: 'out1', type: 'OUTPUT', x: 200, y: 40 },
    ],
    wires: [
      {
        id: 'w1',
        fromNodeId: 'in1',
        fromPortId: 'out0',
        toNodeId: 'out1',
        toPortId: 'in0',
      },
    ],
    groups: [],
  };
}

function makeBlock(id: string, title: string, updatedAt = 1000): CustomBlockLibraryItem {
  return {
    id,
    title,
    memo: 'テストIC',
    block: {
      title,
      memo: 'テストIC',
      nodes: [{ id: 'g1', type: 'NOT', x: 0, y: 0 }],
      wires: [],
      inputs: [{ portId: 'in0', direction: 'in', label: 'A', targetNodeId: 'g1', targetPortId: 'in0' }],
      outputs: [{ portId: 'out0', direction: 'out', label: 'Y', targetNodeId: 'g1', targetPortId: 'out0' }],
    },
    updatedAt,
  };
}

test('computeCircuitFingerprint ignores volatile updatedAt but detects real content edits', () => {
  const docA = makeCircuit('c1', '半加算器', 1000);
  const docB = makeCircuit('c1', '半加算器', 999999);
  assert.equal(computeCircuitFingerprint(docA), computeCircuitFingerprint(docB));

  const renamed = { ...docA, name: '全加算器' };
  assert.notEqual(computeCircuitFingerprint(docA), computeCircuitFingerprint(renamed));

  const movedNode = {
    ...docA,
    nodes: [{ ...docA.nodes[0], x: 60 }, docA.nodes[1]],
  };
  assert.notEqual(computeCircuitFingerprint(docA), computeCircuitFingerprint(movedNode));

  const switchedInput = {
    ...docA,
    nodes: [{ ...docA.nodes[0], value: 1 as const }, docA.nodes[1]],
  };
  assert.notEqual(computeCircuitFingerprint(docA), computeCircuitFingerprint(switchedInput));
});

test('shouldUploadCircuit skips already-synced docs and unmodified starter samples', () => {
  const starter = makeCircuit('sample_half_adder', '半加算器', 1000);
  const userCircuit = makeCircuit('circuit_user_1', 'マイ回路', 2000);
  const starterMap = buildStarterFingerprintMap([starter]);
  const syncedMap = new Map<string, string>();
  const knownCloudIds = new Set<string>();

  // Unmodified starter that isn't in cloud yet -> skip upload
  const starterDecision = shouldUploadCircuit(starter, syncedMap, starterMap, knownCloudIds);
  assert.equal(starterDecision.upload, false);

  // Modified starter -> upload
  const editedStarter = { ...starter, name: '半加算器 (カスタム)' };
  const editedStarterDecision = shouldUploadCircuit(editedStarter, syncedMap, starterMap, knownCloudIds);
  assert.equal(editedStarterDecision.upload, true);

  // New user circuit -> upload
  const userDecision = shouldUploadCircuit(userCircuit, syncedMap, starterMap, knownCloudIds);
  assert.equal(userDecision.upload, true);

  // Once marked synced -> skip upload even if updatedAt changes
  syncedMap.set(userCircuit.id, userDecision.fingerprint);
  knownCloudIds.add(userCircuit.id);
  const unchangedDecision = shouldUploadCircuit(
    { ...userCircuit, updatedAt: 50000 },
    syncedMap,
    starterMap,
    knownCloudIds,
  );
  assert.equal(unchangedDecision.upload, false);
});

test('planCircuitUploads and planCustomBlockUploads filter only changed items', () => {
  const starter = makeCircuit('sample_basic', '基本ゲート', 1000);
  const syncedUser = makeCircuit('c_synced', '同期済み', 2000);
  const dirtyUser = makeCircuit('c_dirty', '変更あり', 3000);

  const starterMap = buildStarterFingerprintMap([starter]);
  const syncedCircuitMap = new Map<string, string>([
    [syncedUser.id, computeCircuitFingerprint(syncedUser)],
  ]);
  const knownCloudIds = new Set<string>([syncedUser.id]);

  const planned = planCircuitUploads(
    [starter, syncedUser, dirtyUser],
    syncedCircuitMap,
    starterMap,
    knownCloudIds,
  );
  assert.deepEqual(
    planned.map((p) => p.doc.id),
    ['c_dirty'],
  );

  const syncedBlock = makeBlock('ic_1', '同期済みIC', 1000);
  const dirtyBlock = makeBlock('ic_2', '新規IC', 2000);
  const syncedBlockMap = new Map<string, string>([
    [syncedBlock.id, computeCustomBlockFingerprint(syncedBlock)],
  ]);
  const plannedBlocks = planCustomBlockUploads(
    [{ ...syncedBlock, updatedAt: 9999 }, dirtyBlock],
    syncedBlockMap,
  );
  assert.deepEqual(
    plannedBlocks.map((p) => p.item.id),
    ['ic_2'],
  );
});
