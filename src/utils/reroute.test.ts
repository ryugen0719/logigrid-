import assert from 'node:assert/strict';
import test from 'node:test';
import type { CircuitState } from '../types/circuit';
import {
  bundleNodesIntoCustomBlock,
  computeCircuitMetrics,
  connectPorts,
  dissolveRerouteNode,
  findWireNearPoint,
  insertRerouteOnWire,
  replaceGateType,
} from './circuitOps';
import { GATE_DEFINITIONS, GRID_SIZE } from './gates';
import { simulateCircuit } from './simulation';

test('REROUTE node aligns strictly to 20px grid with centered overlapping in/out ports', () => {
  const def = GATE_DEFINITIONS.REROUTE;
  assert.equal(def.width % GRID_SIZE, 0);
  assert.equal(def.height % GRID_SIZE, 0);
  assert.equal(def.ports.length, 2);
  const inPort = def.ports.find((p) => p.direction === 'in');
  const outPort = def.ports.find((p) => p.direction === 'out');
  assert.ok(inPort && outPort);
  assert.equal(inPort.dx, def.width / 2);
  assert.equal(inPort.dy, def.height / 2);
  assert.equal(outPort.dx, def.width / 2);
  assert.equal(outPort.dy, def.height / 2);
  assert.equal(inPort.dx % GRID_SIZE, 0);
  assert.equal(inPort.dy % GRID_SIZE, 0);
});

test('insertRerouteOnWire splits a wire cleanly and fans out signal to multiple targets', () => {
  const initial: CircuitState = {
    nodes: [
      { id: 'inA', type: 'INPUT', x: 60, y: 120, value: 1 },
      { id: 'out1', type: 'OUTPUT', x: 420, y: 60 },
      { id: 'out2', type: 'OUTPUT', x: 420, y: 200 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'inA', fromPortId: 'out0', toNodeId: 'out1', toPortId: 'in0' },
    ],
  };

  const inserted = insertRerouteOnWire(initial, 'w1', 260, 140, true);
  assert.equal(inserted.inserted, true);
  assert.ok(inserted.rerouteNode);
  assert.equal(inserted.rerouteNode.type, 'REROUTE');
  // Centered at (260, 140) => top-left (240, 120)
  assert.equal(inserted.rerouteNode.x, 240);
  assert.equal(inserted.rerouteNode.y, 120);
  assert.equal(inserted.state.wires.length, 2);

  // Branch a 2nd output wire from the same reroute dot to out2
  const branched = connectPorts(
    inserted.state,
    { nodeId: inserted.rerouteNode.id, portId: 'out0', direction: 'out' },
    { nodeId: 'out2', portId: 'in0', direction: 'in' },
  );
  assert.equal(branched.added, true);
  assert.equal(branched.state.wires.length, 3);

  // Signal 1 propagates through reroute to both out1 and out2
  const simHigh = simulateCircuit(branched.state.nodes, branched.state.wires);
  assert.equal(simHigh.nodeValues[inserted.rerouteNode.id], 1);
  assert.equal(simHigh.nodeValues['out1'], 1);
  assert.equal(simHigh.nodeValues['out2'], 1);

  // Toggle INPUT to 0 -> both outputs drop to 0
  const lowNodes = branched.state.nodes.map((n) =>
    n.id === 'inA' ? { ...n, value: 0 as const } : n,
  );
  const simLow = simulateCircuit(lowNodes, branched.state.wires);
  assert.equal(simLow.nodeValues[inserted.rerouteNode.id], 0);
  assert.equal(simLow.nodeValues['out1'], 0);
  assert.equal(simLow.nodeValues['out2'], 0);
});

test('dissolveRerouteNode removes the junction dot and directly reconnects all branched targets', () => {
  const state: CircuitState = {
    nodes: [
      { id: 'inA', type: 'INPUT', x: 60, y: 120, value: 1 },
      { id: 'rr1', type: 'REROUTE', x: 240, y: 120 },
      { id: 'out1', type: 'OUTPUT', x: 420, y: 60 },
      { id: 'out2', type: 'OUTPUT', x: 420, y: 200 },
    ],
    wires: [
      { id: 'w_in', fromNodeId: 'inA', fromPortId: 'out0', toNodeId: 'rr1', toPortId: 'in0' },
      { id: 'w_o1', fromNodeId: 'rr1', fromPortId: 'out0', toNodeId: 'out1', toPortId: 'in0' },
      { id: 'w_o2', fromNodeId: 'rr1', fromPortId: 'out0', toNodeId: 'out2', toPortId: 'in0' },
    ],
  };

  const res = dissolveRerouteNode(state, 'rr1');
  assert.equal(res.dissolved, true);
  assert.equal(res.reconnectedCount, 2);
  assert.equal(res.state.nodes.some((n) => n.id === 'rr1'), false);
  assert.equal(res.state.wires.length, 2);

  const sim = simulateCircuit(res.state.nodes, res.state.wires);
  assert.equal(sim.nodeValues['out1'], 1);
  assert.equal(sim.nodeValues['out2'], 1);
});

test('findWireNearPoint detects nearby wire for drag-drop splicing and ignores distant points', () => {
  const nodes: CircuitState['nodes'] = [
    { id: 'inA', type: 'INPUT', x: 100, y: 100, value: 1 }, // out0 at (220, 140)
    { id: 'out1', type: 'OUTPUT', x: 420, y: 100 }, // in0 at (420, 140)
  ];
  const wires: CircuitState['wires'] = [
    { id: 'w1', fromNodeId: 'inA', fromPortId: 'out0', toNodeId: 'out1', toPortId: 'in0' },
  ];

  const hit = findWireNearPoint(nodes, wires, 320, 146, 'bezier', 22);
  assert.equal(hit?.id, 'w1');

  const miss = findWireNearPoint(nodes, wires, 320, 260, 'bezier', 22);
  assert.equal(miss, null);
});

test('REROUTE is excluded from gate replacement, gate count metrics, and works inside bundled custom ICs', () => {
  const state: CircuitState = {
    nodes: [
      { id: 'inA', type: 'INPUT', x: 60, y: 100, value: 1 },
      { id: 'rr1', type: 'REROUTE', x: 220, y: 120 },
      { id: 'not1', type: 'NOT', x: 300, y: 100 },
      { id: 'out1', type: 'OUTPUT', x: 480, y: 100 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'inA', fromPortId: 'out0', toNodeId: 'rr1', toPortId: 'in0' },
      { id: 'w2', fromNodeId: 'rr1', fromPortId: 'out0', toNodeId: 'not1', toPortId: 'in0' },
      { id: 'w3', fromNodeId: 'not1', fromPortId: 'out0', toNodeId: 'out1', toPortId: 'in0' },
    ],
  };

  assert.equal(replaceGateType(state, 'rr1', 'AND').replaced, false);
  assert.equal(replaceGateType(state, 'not1', 'REROUTE').replaced, false);

  const metrics = computeCircuitMetrics(state.nodes, state.wires);
  assert.equal(metrics.gateCount, 1);

  const bundled = bundleNodesIntoCustomBlock(state, new Set(['rr1', 'not1']), {
    title: '反転ブロック',
  });
  assert.equal(bundled.ok, true);
  assert.ok(bundled.customNode);
  const sim = simulateCircuit(bundled.state.nodes, bundled.state.wires);
  assert.equal(sim.nodeValues['out1'], 0);
});
