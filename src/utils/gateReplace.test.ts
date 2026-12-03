import assert from 'node:assert/strict';
import test from 'node:test';
import type { CircuitState } from '../types/circuit';
import { getReplacementGateGroups, replaceGateType } from './circuitOps';
import { simulateCircuit } from './simulation';

test('replaceGateType swaps 2-input basic gates in place and preserves all wires & label', () => {
  const initial: CircuitState = {
    nodes: [
      { id: 'inA', type: 'INPUT', x: 100, y: 100, value: 1, label: 'A' },
      { id: 'inB', type: 'INPUT', x: 100, y: 220, value: 1, label: 'B' },
      { id: 'gate1', type: 'AND', x: 300, y: 160, label: '判定' },
      { id: 'outY', type: 'OUTPUT', x: 500, y: 160, label: '結果' },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'inA', fromPortId: 'out0', toNodeId: 'gate1', toPortId: 'in0' },
      { id: 'w2', fromNodeId: 'inB', fromPortId: 'out0', toNodeId: 'gate1', toPortId: 'in1' },
      { id: 'w3', fromNodeId: 'gate1', fromPortId: 'out0', toNodeId: 'outY', toPortId: 'in0' },
    ],
  };

  assert.equal(simulateCircuit(initial.nodes, initial.wires).nodeValues['outY'], 1);

  const res = replaceGateType(initial, 'gate1', 'XOR', true);
  assert.equal(res.replaced, true);
  assert.equal(res.keptWires, 3);
  assert.equal(res.droppedWires, 0);

  const replacedNode = res.state.nodes.find((n) => n.id === 'gate1');
  assert.ok(replacedNode);
  assert.equal(replacedNode.type, 'XOR');
  assert.equal(replacedNode.x, 300);
  assert.equal(replacedNode.y, 160);
  assert.equal(replacedNode.label, '判定');
  assert.equal(res.state.wires.length, 3);

  // With A=1, B=1 -> XOR outputs 0 immediately without rewiring!
  assert.equal(simulateCircuit(res.state.nodes, res.state.wires).nodeValues['outY'], 0);
});

test('replaceGateType drops only incompatible excess wires when reducing input count (AND -> NOT)', () => {
  const initial: CircuitState = {
    nodes: [
      { id: 'inA', type: 'INPUT', x: 100, y: 100, value: 1 },
      { id: 'inB', type: 'INPUT', x: 100, y: 220, value: 0 },
      { id: 'gate1', type: 'AND', x: 300, y: 160 },
      { id: 'outY', type: 'OUTPUT', x: 500, y: 160 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'inA', fromPortId: 'out0', toNodeId: 'gate1', toPortId: 'in0' },
      { id: 'w2', fromNodeId: 'inB', fromPortId: 'out0', toNodeId: 'gate1', toPortId: 'in1' },
      { id: 'w3', fromNodeId: 'gate1', fromPortId: 'out0', toNodeId: 'outY', toPortId: 'in0' },
    ],
  };

  const res = replaceGateType(initial, 'gate1', 'NOT', true);
  assert.equal(res.replaced, true);
  assert.equal(res.keptWires, 2);
  assert.equal(res.droppedWires, 1);
  assert.deepEqual(
    res.state.wires.map((w) => w.id),
    ['w1', 'w3'],
  );
  // NOT(1) = 0
  assert.equal(simulateCircuit(res.state.nodes, res.state.wires).nodeValues['outY'], 0);
});

test('replaceGateType preserves wires when swapping INPUT <-> CLOCK and initializes value on INPUT', () => {
  const initial: CircuitState = {
    nodes: [
      { id: 'src', type: 'CLOCK', x: 100, y: 100 },
      { id: 'out', type: 'OUTPUT', x: 300, y: 100 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'src', fromPortId: 'out0', toNodeId: 'out', toPortId: 'in0' },
    ],
  };

  const res = replaceGateType(initial, 'src', 'INPUT', true);
  assert.equal(res.replaced, true);
  assert.equal(res.keptWires, 1);
  assert.equal(res.droppedWires, 0);
  const srcNode = res.state.nodes.find((n) => n.id === 'src');
  assert.equal(srcNode?.type, 'INPUT');
  assert.equal(srcNode?.value, 0);
});

test('replaceGateType ignores no-op same type or CUSTOM target safely', () => {
  const initial: CircuitState = {
    nodes: [{ id: 'g1', type: 'OR', x: 200, y: 200 }],
    wires: [],
  };

  const sameRes = replaceGateType(initial, 'g1', 'OR');
  assert.equal(sameRes.replaced, false);
  assert.equal(sameRes.state, initial);

  const customRes = replaceGateType(initial, 'g1', 'CUSTOM');
  assert.equal(customRes.replaced, false);
  assert.equal(customRes.state, initial);
});

test('getReplacementGateGroups prioritizes the current gate category first', () => {
  assert.equal(getReplacementGateGroups('AND')[0].id, 'basic');
  assert.equal(getReplacementGateGroups('OUTPUT')[0].id, 'io');
  assert.equal(getReplacementGateGroups('ADDER')[0].id, 'advanced');
});

test('replaceGateType clears stale default gate label while preserving custom user label', () => {
  const withDefaultLabel: CircuitState = {
    nodes: [{ id: 'g1', type: 'AND', x: 200, y: 200, label: 'AND' }],
    wires: [],
  };
  const resDefault = replaceGateType(withDefaultLabel, 'g1', 'NAND');
  assert.equal(resDefault.replaced, true);
  assert.equal(resDefault.state.nodes[0].label, undefined);

  const withCustomLabel: CircuitState = {
    nodes: [{ id: 'g2', type: 'AND', x: 200, y: 200, label: 'キャリー判定' }],
    wires: [],
  };
  const resCustom = replaceGateType(withCustomLabel, 'g2', 'NAND');
  assert.equal(resCustom.replaced, true);
  assert.equal(resCustom.state.nodes[0].label, 'キャリー判定');
});

