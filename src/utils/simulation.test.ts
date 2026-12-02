import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSevenSeg, evaluateGate } from './gates';
import { simulateCircuit } from './simulation';
import {
  bundleNodesIntoCustomBlock,
  connectPorts,
  copySelectionToClipboard,
  createGroupForNodes,
  deleteNodesAndWires,
  fitGroupToNodes,
  getNodesInsideGroup,
  parseCircuitJson,
  pasteFromClipboard,
  rewireConnection,
  sanitizeCircuitState,
  serializeAllCircuitsJson,
  serializeCircuitJson,
  unpackCustomBlock,
  validateConnection,
} from './circuitOps';
import { createStarterCircuits } from './storage';
import type { CircuitDocument, CircuitNode, CircuitWire, GateType } from '../types/circuit';

test('all 7 logic gates produce exact truth tables', () => {
  const cases: Record<
    Exclude<GateType, 'INPUT' | 'OUTPUT' | 'HEX7SEG' | 'CUSTOM'>,
    [number[], 0 | 1][]
  > = {
    AND: [
      [[0, 0], 0],
      [[0, 1], 0],
      [[1, 0], 0],
      [[1, 1], 1],
    ],
    OR: [
      [[0, 0], 0],
      [[0, 1], 1],
      [[1, 0], 1],
      [[1, 1], 1],
    ],
    NOT: [
      [[0], 1],
      [[1], 0],
    ],
    NAND: [
      [[0, 0], 1],
      [[0, 1], 1],
      [[1, 0], 1],
      [[1, 1], 0],
    ],
    NOR: [
      [[0, 0], 1],
      [[0, 1], 0],
      [[1, 0], 0],
      [[1, 1], 0],
    ],
    XOR: [
      [[0, 0], 0],
      [[0, 1], 1],
      [[1, 0], 1],
      [[1, 1], 0],
    ],
    XNOR: [
      [[0, 0], 1],
      [[0, 1], 0],
      [[1, 0], 0],
      [[1, 1], 1],
    ],
  };

  for (const [gate, rows] of Object.entries(cases)) {
    for (const [inputs, expected] of rows) {
      assert.equal(
        evaluateGate(gate as GateType, inputs as (0 | 1)[]),
        expected,
        `${gate}(${inputs.join(',')}) should equal ${expected}`,
      );
    }
  }
});

test('simulates chained half-adder with branching inputs', () => {
  const nodes: CircuitNode[] = [
    { id: 'a', type: 'INPUT', x: 0, y: 0, value: 1 },
    { id: 'b', type: 'INPUT', x: 0, y: 100, value: 1 },
    { id: 'xor1', type: 'XOR', x: 200, y: 0 },
    { id: 'and1', type: 'AND', x: 200, y: 100 },
    { id: 'sum', type: 'OUTPUT', x: 400, y: 0 },
    { id: 'carry', type: 'OUTPUT', x: 400, y: 100 },
  ];
  const wires: CircuitWire[] = [
    { id: 'w1', fromNodeId: 'a', fromPortId: 'out0', toNodeId: 'xor1', toPortId: 'in0' },
    { id: 'w2', fromNodeId: 'b', fromPortId: 'out0', toNodeId: 'xor1', toPortId: 'in1' },
    { id: 'w3', fromNodeId: 'a', fromPortId: 'out0', toNodeId: 'and1', toPortId: 'in0' },
    { id: 'w4', fromNodeId: 'b', fromPortId: 'out0', toNodeId: 'and1', toPortId: 'in1' },
    { id: 'w5', fromNodeId: 'xor1', fromPortId: 'out0', toNodeId: 'sum', toPortId: 'in0' },
    { id: 'w6', fromNodeId: 'and1', fromPortId: 'out0', toNodeId: 'carry', toPortId: 'in0' },
  ];

  const res11 = simulateCircuit(nodes, wires);
  assert.equal(res11.hasCycle, false);
  assert.equal(res11.nodeValues['sum'], 0);
  assert.equal(res11.nodeValues['carry'], 1);

  // Toggle input B to 0 -> Sum=1, Carry=0
  nodes[1] = { ...nodes[1], value: 0 };
  const res10 = simulateCircuit(nodes, wires);
  assert.equal(res10.nodeValues['sum'], 1);
  assert.equal(res10.nodeValues['carry'], 0);
});

test('prevents invalid connections and allows branching outputs', () => {
  const nodes: CircuitNode[] = [
    { id: 'in1', type: 'INPUT', x: 0, y: 0, value: 1 },
    { id: 'in2', type: 'INPUT', x: 0, y: 80, value: 0 },
    { id: 'and1', type: 'AND', x: 160, y: 40 },
    { id: 'not1', type: 'NOT', x: 160, y: 140 },
  ];
  const wires: CircuitWire[] = [];

  // Output to Output rejected
  const outToOut = validateConnection(
    nodes,
    wires,
    { nodeId: 'in1', portId: 'out0', direction: 'out' },
    { nodeId: 'in2', portId: 'out0', direction: 'out' },
  );
  assert.equal(outToOut.valid, false);

  // Input to Input rejected
  const inToIn = validateConnection(
    nodes,
    wires,
    { nodeId: 'and1', portId: 'in0', direction: 'in' },
    { nodeId: 'not1', portId: 'in0', direction: 'in' },
  );
  assert.equal(inToIn.valid, false);

  // Self-loop on same node rejected
  const selfLoop = validateConnection(
    nodes,
    wires,
    { nodeId: 'not1', portId: 'out0', direction: 'out' },
    { nodeId: 'not1', portId: 'in0', direction: 'in' },
  );
  assert.equal(selfLoop.valid, false);

  // Branching: in1 -> and1.in0 AND in1 -> not1.in0 both allowed
  const c1 = connectPorts(
    { nodes, wires },
    { nodeId: 'in1', portId: 'out0', direction: 'out' },
    { nodeId: 'and1', portId: 'in0', direction: 'in' },
  );
  assert.equal(c1.added, true);
  const c2 = connectPorts(
    c1.state,
    { nodeId: 'in1', portId: 'out0', direction: 'out' },
    { nodeId: 'not1', portId: 'in0', direction: 'in' },
  );
  assert.equal(c2.added, true);
  assert.equal(c2.state.wires.length, 2);

  // Connecting in2 to and1.in0 replaces old driver on and1.in0
  const c3 = connectPorts(
    c2.state,
    { nodeId: 'in2', portId: 'out0', direction: 'out' },
    { nodeId: 'and1', portId: 'in0', direction: 'in' },
  );
  assert.equal(c3.added, true);
  assert.equal(c3.state.wires.length, 2);
  assert.ok(c3.state.wires.some((w) => w.fromNodeId === 'in2' && w.toNodeId === 'and1'));
});

test('handles stable feedback loop (SR latch) and oscillating cycle safely', () => {
  // Stable SR NOR Latch: R=0, S=1 -> Q=1, nQ=0
  const srNodes: CircuitNode[] = [
    { id: 'r', type: 'INPUT', x: 0, y: 0, value: 0 },
    { id: 's', type: 'INPUT', x: 0, y: 100, value: 1 },
    { id: 'nor1', type: 'NOR', x: 200, y: 0 },
    { id: 'nor2', type: 'NOR', x: 200, y: 100 },
  ];
  const srWires: CircuitWire[] = [
    { id: 'w1', fromNodeId: 'r', fromPortId: 'out0', toNodeId: 'nor1', toPortId: 'in0' },
    { id: 'w2', fromNodeId: 's', fromPortId: 'out0', toNodeId: 'nor2', toPortId: 'in1' },
    { id: 'w3', fromNodeId: 'nor2', fromPortId: 'out0', toNodeId: 'nor1', toPortId: 'in1' },
    { id: 'w4', fromNodeId: 'nor1', fromPortId: 'out0', toNodeId: 'nor2', toPortId: 'in0' },
  ];

  const latchSet = simulateCircuit(srNodes, srWires);
  assert.equal(latchSet.hasCycle, false);
  assert.equal(latchSet.nodeValues['nor1'], 1);
  assert.equal(latchSet.nodeValues['nor2'], 0);

  // Release S=0 while R=0 -> holds memory Q=1, nQ=0 using previousNodeValues
  srNodes[1] = { ...srNodes[1], value: 0 };
  const latchHold = simulateCircuit(srNodes, srWires, latchSet.nodeValues);
  assert.equal(latchHold.hasCycle, false);
  assert.equal(latchHold.nodeValues['nor1'], 1);
  assert.equal(latchHold.nodeValues['nor2'], 0);

  // Oscillating odd-inverter loop: not1 -> not2 -> not3 -> not1
  const oscNodes: CircuitNode[] = [
    { id: 'n1', type: 'NOT', x: 0, y: 0 },
    { id: 'n2', type: 'NOT', x: 100, y: 0 },
    { id: 'n3', type: 'NOT', x: 200, y: 0 },
  ];
  const oscWires: CircuitWire[] = [
    { id: 'ow1', fromNodeId: 'n1', fromPortId: 'out0', toNodeId: 'n2', toPortId: 'in0' },
    { id: 'ow2', fromNodeId: 'n2', fromPortId: 'out0', toNodeId: 'n3', toPortId: 'in0' },
    { id: 'ow3', fromNodeId: 'n3', fromPortId: 'out0', toNodeId: 'n1', toPortId: 'in0' },
  ];
  const oscRes = simulateCircuit(oscNodes, oscWires);
  assert.equal(oscRes.hasCycle, true);
  assert.ok(oscRes.cycleNodeIds.length > 0);
});

test('copy and paste duplicates nodes and preserves internal wires with new IDs', () => {
  const state = {
    nodes: [
      { id: 'a', type: 'INPUT' as const, x: 40, y: 40, value: 1 as const },
      { id: 'not1', type: 'NOT' as const, x: 200, y: 40 },
      { id: 'out1', type: 'OUTPUT' as const, x: 360, y: 40 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'a', fromPortId: 'out0', toNodeId: 'not1', toPortId: 'in0' },
      { id: 'w2', fromNodeId: 'not1', fromPortId: 'out0', toNodeId: 'out1', toPortId: 'in0' },
    ],
  };

  // Copy only 'a' and 'not1' -> wire w1 is copied, w2 is excluded
  const clip = copySelectionToClipboard(state, new Set(['a', 'not1']));
  assert.ok(clip);
  assert.equal(clip.nodes.length, 2);
  assert.equal(clip.wires.length, 1);

  const pasted = pasteFromClipboard(state, clip, true);
  assert.equal(pasted.nextState.nodes.length, 5);
  assert.equal(pasted.nextState.wires.length, 3);
  assert.equal(pasted.pastedNodeIds.length, 2);
  assert.ok(!pasted.pastedNodeIds.includes('a'));
  assert.ok(!pasted.pastedNodeIds.includes('not1'));

  const deleted = deleteNodesAndWires(pasted.nextState, new Set(pasted.pastedNodeIds), new Set());
  assert.equal(deleted.nodes.length, 3);
  assert.equal(deleted.wires.length, 2);
});

test('JSON export and import round-trip validates schema and supports full backup bundles', () => {
  const doc: CircuitDocument = {
    id: 'c1',
    name: 'テスト回路',
    updatedAt: 1000,
    nodes: [
      { id: 'n1', type: 'INPUT', x: 20, y: 40, value: 1 },
      { id: 'n2', type: 'OUTPUT', x: 220, y: 40 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'n1', fromPortId: 'out0', toNodeId: 'n2', toPortId: 'in0' },
    ],
  };

  const json = serializeCircuitJson(doc);
  const parsed = parseCircuitJson(json);
  assert.equal(parsed.ok, true);
  if (parsed.ok && parsed.kind === 'single') {
    assert.equal(parsed.name, 'テスト回路');
    assert.equal(parsed.state.nodes.length, 2);
    assert.equal(parsed.state.wires.length, 1);
  } else {
    assert.fail('Expected single circuit import');
  }

  const bundleJson = serializeAllCircuitsJson([
    doc,
    { ...doc, id: 'c2', name: 'テスト回路2' },
  ]);
  const bundleParsed = parseCircuitJson(bundleJson);
  assert.equal(bundleParsed.ok, true);
  if (bundleParsed.ok && bundleParsed.kind === 'bundle') {
    assert.equal(bundleParsed.circuits.length, 2);
    assert.equal(bundleParsed.circuits[1].name, 'テスト回路2');
  } else {
    assert.fail('Expected bundle import');
  }

  const sanitized = sanitizeCircuitState(doc.nodes, [
    ...doc.wires,
    { id: 'w_dup', fromNodeId: 'n1', fromPortId: 'out0', toNodeId: 'n2', toPortId: 'in0' },
    { id: 'w_bad_port', fromNodeId: 'n1', fromPortId: 'out99', toNodeId: 'n2', toPortId: 'in0' },
  ]);
  assert.ok(sanitized);
  assert.equal(sanitized.repaired, true);
  assert.equal(sanitized.state.wires.length, 1);

  const invalid = parseCircuitJson('{"nodes": "not-an-array"}');
  assert.equal(invalid.ok, false);
});

test('4-bit 7-segment display decodes 0-F and simulates from 4 inputs', () => {
  // Verify hex digits 0, 5, A, F
  assert.equal(computeSevenSeg(0, 0, 0, 0).hex, '0');
  assert.deepEqual(computeSevenSeg(0, 0, 0, 0).segments, [
    true, true, true, true, true, true, false,
  ]);
  assert.equal(computeSevenSeg(0, 1, 0, 1).hex, '5');
  assert.equal(computeSevenSeg(1, 0, 1, 0).hex, 'A');
  assert.equal(computeSevenSeg(1, 1, 1, 1).hex, 'F');
  assert.equal(computeSevenSeg(1, 1, 1, 1).value, 15);

  const nodes: CircuitNode[] = [
    { id: 'b8', type: 'INPUT', x: 0, y: 0, value: 1 },
    { id: 'b4', type: 'INPUT', x: 0, y: 60, value: 0 },
    { id: 'b2', type: 'INPUT', x: 0, y: 120, value: 1 },
    { id: 'b1', type: 'INPUT', x: 0, y: 180, value: 1 },
    { id: 'seg', type: 'HEX7SEG', x: 200, y: 40 },
  ];
  const wires: CircuitWire[] = [
    { id: 'w8', fromNodeId: 'b8', fromPortId: 'out0', toNodeId: 'seg', toPortId: 'in3' },
    { id: 'w4', fromNodeId: 'b4', fromPortId: 'out0', toNodeId: 'seg', toPortId: 'in2' },
    { id: 'w2', fromNodeId: 'b2', fromPortId: 'out0', toNodeId: 'seg', toPortId: 'in1' },
    { id: 'w1', fromNodeId: 'b1', fromPortId: 'out0', toNodeId: 'seg', toPortId: 'in0' },
  ];
  const sim = simulateCircuit(nodes, wires);
  const segPorts = sim.portValues['seg'];
  const decoded = computeSevenSeg(
    segPorts['in3'],
    segPorts['in2'],
    segPorts['in1'],
    segPorts['in0'],
  );
  assert.equal(decoded.value, 11);
  assert.equal(decoded.hex, 'B');
});

test('rewireConnection moves either endpoint safely and rejects invalid targets', () => {
  const nodes: CircuitNode[] = [
    { id: 'inA', type: 'INPUT', x: 0, y: 0, value: 1 },
    { id: 'inB', type: 'INPUT', x: 0, y: 80, value: 0 },
    { id: 'and1', type: 'AND', x: 200, y: 0 },
    { id: 'or1', type: 'OR', x: 200, y: 100 },
  ];
  const wires: CircuitWire[] = [
    { id: 'w1', fromNodeId: 'inA', fromPortId: 'out0', toNodeId: 'and1', toPortId: 'in0' },
  ];

  // Move destination from and1.in0 -> or1.in1
  const r1 = rewireConnection(
    { nodes, wires },
    'w1',
    { nodeId: 'inA', portId: 'out0', direction: 'out' },
    { nodeId: 'or1', portId: 'in1', direction: 'in' },
  );
  assert.equal(r1.rewired, true);
  assert.equal(r1.state.wires.length, 1);
  assert.equal(r1.state.wires[0].toNodeId, 'or1');
  assert.equal(r1.state.wires[0].toPortId, 'in1');

  // Move source from inA.out0 -> inB.out0
  const r2 = rewireConnection(
    r1.state,
    'w1',
    { nodeId: 'or1', portId: 'in1', direction: 'in' },
    { nodeId: 'inB', portId: 'out0', direction: 'out' },
  );
  assert.equal(r2.rewired, true);
  assert.equal(r2.state.wires[0].fromNodeId, 'inB');
  assert.equal(r2.state.wires[0].toNodeId, 'or1');

  // Invalid reconnection (in -> in) leaves original wire untouched
  const rInvalid = rewireConnection(
    r2.state,
    'w1',
    { nodeId: 'or1', portId: 'in1', direction: 'in' },
    { nodeId: 'and1', portId: 'in0', direction: 'in' },
  );
  assert.equal(rInvalid.rewired, false);
  assert.equal(rInvalid.state.wires[0].fromNodeId, 'inB');
});

test('bundles half-adder gates into reusable CUSTOM block with multi-output simulation and unpacks cleanly', () => {
  const nodes: CircuitNode[] = [
    { id: 'a', type: 'INPUT', x: 40, y: 80, label: 'A', value: 0 },
    { id: 'b', type: 'INPUT', x: 40, y: 200, label: 'B', value: 0 },
    { id: 'xor1', type: 'XOR', x: 220, y: 80 },
    { id: 'and1', type: 'AND', x: 220, y: 200 },
    { id: 'sum', type: 'OUTPUT', x: 420, y: 80, label: 'SUM' },
    { id: 'carry', type: 'OUTPUT', x: 420, y: 200, label: 'CARRY' },
  ];
  const wires: CircuitWire[] = [
    { id: 'w1', fromNodeId: 'a', fromPortId: 'out0', toNodeId: 'xor1', toPortId: 'in0' },
    { id: 'w2', fromNodeId: 'b', fromPortId: 'out0', toNodeId: 'xor1', toPortId: 'in1' },
    { id: 'w3', fromNodeId: 'a', fromPortId: 'out0', toNodeId: 'and1', toPortId: 'in0' },
    { id: 'w4', fromNodeId: 'b', fromPortId: 'out0', toNodeId: 'and1', toPortId: 'in1' },
    { id: 'w5', fromNodeId: 'xor1', fromPortId: 'out0', toNodeId: 'sum', toPortId: 'in0' },
    { id: 'w6', fromNodeId: 'and1', fromPortId: 'out0', toNodeId: 'carry', toPortId: 'in0' },
  ];

  // Bundle XOR + AND into one custom block
  const bundled = bundleNodesIntoCustomBlock(
    { nodes, wires },
    new Set(['xor1', 'and1']),
    { title: '半加算器', memo: 'SUMとCARRYを計算' },
  );
  assert.equal(bundled.ok, true);
  if (!bundled.ok) assert.fail('Expected bundle to succeed');

  assert.equal(bundled.customNode.type, 'CUSTOM');
  assert.equal(bundled.customNode.custom?.inputs.length, 2);
  assert.equal(bundled.customNode.custom?.outputs.length, 2);
  assert.equal(bundled.customNode.custom?.inputs[0].label, 'A');
  assert.equal(bundled.customNode.custom?.inputs[1].label, 'B');
  assert.equal(bundled.customNode.custom?.outputs[0].label, 'SUM');
  assert.equal(bundled.customNode.custom?.outputs[1].label, 'CARRY');

  // Verify all 4 truth-table combinations on bundled CUSTOM block
  const combos: [0 | 1, 0 | 1, 0 | 1, 0 | 1][] = [
    [0, 0, 0, 0],
    [0, 1, 1, 0],
    [1, 0, 1, 0],
    [1, 1, 0, 1],
  ];
  for (const [va, vb, expectedSum, expectedCarry] of combos) {
    const testNodes = bundled.state.nodes.map((n) =>
      n.id === 'a' ? { ...n, value: va } : n.id === 'b' ? { ...n, value: vb } : n,
    );
    const sim = simulateCircuit(testNodes, bundled.state.wires);
    assert.equal(sim.nodeValues['sum'], expectedSum, `(${va},${vb}) SUM`);
    assert.equal(sim.nodeValues['carry'], expectedCarry, `(${va},${vb}) CARRY`);
  }

  // Unpack back into XOR + AND and re-verify (1,1) -> SUM=0, CARRY=1
  const unpacked = unpackCustomBlock(bundled.state, bundled.customNode.id);
  assert.equal(unpacked.ok, true);
  if (!unpacked.ok) assert.fail('Expected unpack to succeed');
  assert.equal(unpacked.unpackedNodeIds.length, 2);
  assert.ok(!unpacked.state.nodes.some((n) => n.type === 'CUSTOM'));

  const finalNodes = unpacked.state.nodes.map((n) =>
    n.id === 'a' || n.id === 'b' ? { ...n, value: 1 as const } : n,
  );
  const unpackedSim = simulateCircuit(finalNodes, unpacked.state.wires);
  assert.equal(unpackedSim.nodeValues['sum'], 0);
  assert.equal(unpackedSim.nodeValues['carry'], 1);
});

test('group frames enclose nodes, inherit title/memo on bundle, and round-trip through JSON', () => {
  const nodes: CircuitNode[] = [
    { id: 'in1', type: 'INPUT', x: 40, y: 100, value: 1 },
    { id: 'not1', type: 'NOT', x: 200, y: 100 },
    { id: 'not2', type: 'NOT', x: 360, y: 100 },
    { id: 'out1', type: 'OUTPUT', x: 540, y: 100 },
  ];
  const wires: CircuitWire[] = [
    { id: 'w1', fromNodeId: 'in1', fromPortId: 'out0', toNodeId: 'not1', toPortId: 'in0' },
    { id: 'w2', fromNodeId: 'not1', fromPortId: 'out0', toNodeId: 'not2', toPortId: 'in0' },
    { id: 'w3', fromNodeId: 'not2', fromPortId: 'out0', toNodeId: 'out1', toPortId: 'in0' },
  ];

  const group = createGroupForNodes(nodes, new Set(['not1', 'not2']), {
    title: '二重反転バッファ',
    memo: '信号を2回反転して元に戻すエリア',
    color: 'emerald',
  });
  assert.ok(group);

  const inside = getNodesInsideGroup(group, nodes);
  assert.deepEqual(
    inside.map((n) => n.id),
    ['not1', 'not2'],
  );

  // Move one node slightly out, expand/fit group to updated nodes
  const movedNodes = nodes.map((n) => (n.id === 'not2' ? { ...n, x: 380 } : n));
  const fitted = fitGroupToNodes(group, movedNodes);
  assert.ok(fitted.width > group.width);

  // JSON round-trip preserves groups AND custom blocks
  const bundled = bundleNodesIntoCustomBlock(
    { nodes, wires, groups: [group] },
    new Set(['not1', 'not2']),
  );
  assert.equal(bundled.ok, true);
  if (!bundled.ok) assert.fail('Expected bundle to succeed');
  // Should inherit group title & memo automatically
  assert.equal(bundled.customNode.custom?.title, '二重反転バッファ');
  assert.equal(bundled.customNode.custom?.memo, '信号を2回反転して元に戻すエリア');

  const doc: CircuitDocument = {
    id: 'doc_custom',
    name: 'カスタムテスト',
    updatedAt: 5000,
    nodes: bundled.state.nodes,
    wires: bundled.state.wires,
    groups: [group],
  };
  const parsed = parseCircuitJson(serializeCircuitJson(doc));
  assert.equal(parsed.ok, true);
  if (parsed.ok && parsed.kind === 'single') {
    assert.equal(parsed.state.groups?.length, 1);
    assert.equal(parsed.state.groups?.[0].memo, '信号を2回反転して元に戻すエリア');
    assert.ok(parsed.state.nodes.some((n) => n.type === 'CUSTOM'));
  } else {
    assert.fail('Expected single parsed doc');
  }
});

test('4-judge voting starter circuit uses minimal 8 gates and satisfies all 16 truth-table combinations', () => {
  const starter = createStarterCircuits().find((c) => c.id === 'sample_four_judges');
  assert.ok(starter, 'sample_four_judges should exist in starter circuits');

  const gates = starter.nodes.filter((n) => n.type !== 'INPUT' && n.type !== 'OUTPUT');
  assert.equal(gates.length, 8, 'Should use exactly 8 logic gates');
  assert.equal(starter.groups?.length, 3);

  for (let mask = 0; mask < 16; mask++) {
    const j1 = ((mask >> 0) & 1) as 0 | 1;
    const j2 = ((mask >> 1) & 1) as 0 | 1;
    const j3 = ((mask >> 2) & 1) as 0 | 1;
    const j4 = ((mask >> 3) & 1) as 0 | 1;
    const okCount = j1 + j2 + j3 + j4;
    const expectedHold = okCount === 2 ? 1 : 0;
    const expectedPass = okCount >= 3 ? 1 : 0;

    const testNodes = starter.nodes.map((n) => {
      if (n.id === 'fj_in1') return { ...n, value: j1 };
      if (n.id === 'fj_in2') return { ...n, value: j2 };
      if (n.id === 'fj_in3') return { ...n, value: j3 };
      if (n.id === 'fj_in4') return { ...n, value: j4 };
      return n;
    });

    const sim = simulateCircuit(testNodes, starter.wires);
    assert.equal(sim.hasCycle, false);
    assert.equal(
      sim.nodeValues['fj_out_hold'],
      expectedHold,
      `(${j1},${j2},${j3},${j4}) sum=${okCount} -> 保留 should be ${expectedHold}`,
    );
    assert.equal(
      sim.nodeValues['fj_out_pass'],
      expectedPass,
      `(${j1},${j2},${j3},${j4}) sum=${okCount} -> 合格 should be ${expectedPass}`,
    );
  }
});


