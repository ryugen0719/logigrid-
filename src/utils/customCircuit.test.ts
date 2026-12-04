import test from 'node:test';
import assert from 'node:assert/strict';
import type { CircuitState, CustomBlockLibraryItem, GateType } from '../types/circuit';
import {
  CANVAS_THEMES,
  ROLE_CATEGORY_META,
  getGateVisualCategory,
  getRoleCategoryMeta,
} from './theme';
import {
  bundleNodesIntoCustomBlock,
  countLinkedCustomInstances,
  extractSubCircuitForEditing,
  instantiateCustomBlockNode,
  previewCustomBlockBundle,
  propagateCustomBlockUpdate,
  rebuildCustomBlockFromSubCircuit,
  sanitizeCustomBlockLibraryItem,
  stripCustomBlockLibraryId,
} from './circuitOps';
import { simulateCircuit } from './simulation';

test('role-based color system maps every GateType to its exact role and hex color', () => {
  const expectedRoles: Array<[GateType, keyof typeof ROLE_CATEGORY_META, string]> = [
    ['INPUT', 'input', '#F2C94C'],
    ['OUTPUT', 'output', '#35B878'],
    ['HEX7SEG', 'output', '#35B878'],
    ['AND', 'logic', '#F06445'],
    ['NAND', 'logic', '#F06445'],
    ['OR', 'logic', '#F06445'],
    ['NOR', 'logic', '#F06445'],
    ['NOT', 'logic', '#F06445'],
    ['XOR', 'logic', '#F06445'],
    ['XNOR', 'logic', '#F06445'],
    ['ADDER', 'processing', '#3976D8'],
    ['MUX2', 'processing', '#3976D8'],
    ['DFF', 'memory', '#9871E8'],
    ['CLOCK', 'control', '#536DDB'],
    ['CUSTOM', 'custom', '#E45D91'],
  ];

  for (const [gateType, expectedCategory, expectedHex] of expectedRoles) {
    assert.equal(getGateVisualCategory(gateType), expectedCategory);
    const meta = getRoleCategoryMeta(gateType);
    assert.equal(meta.hex, expectedHex);
    assert.equal(CANVAS_THEMES.light.categoryColors[expectedCategory].blockFill, expectedHex);
    assert.ok(CANVAS_THEMES.dark.categoryColors[expectedCategory].blockFill.startsWith('#'));
  }

  // Yellow INPUT blocks must use dark high-contrast text, never pure white
  assert.equal(ROLE_CATEGORY_META.input.usesDarkInk, true);
  assert.notEqual(CANVAS_THEMES.light.categoryColors.input.blockText, '#FFFFFF');
  assert.notEqual(CANVAS_THEMES.dark.categoryColors.input.blockText, '#FFFFFF');
});

test('light and dark canvas themes match the requested surface and signal palette', () => {
  assert.equal(CANVAS_THEMES.light.canvasBg, '#F8F9FC');
  assert.equal(CANVAS_THEMES.dark.canvasBg, '#202A3B');
  // Wire active signal is distinct vivid orange, neutral wire is gray
  assert.equal(CANVAS_THEMES.light.signalHigh, '#F97316');
  assert.equal(CANVAS_THEMES.dark.signalHigh, '#FB923C');
});

function buildHalfAdderCircuit(): CircuitState {
  return {
    nodes: [
      { id: 'in-a', type: 'INPUT', x: 80, y: 120, label: 'A', value: 1 },
      { id: 'in-b', type: 'INPUT', x: 80, y: 240, label: 'B', value: 1 },
      { id: 'g-xor', type: 'XOR', x: 260, y: 120, label: 'XOR' },
      { id: 'g-and', type: 'AND', x: 260, y: 240, label: 'AND' },
      { id: 'out-s', type: 'OUTPUT', x: 460, y: 120, label: 'SUM' },
      { id: 'out-c', type: 'OUTPUT', x: 460, y: 240, label: 'CARRY' },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'in-a', fromPortId: 'out0', toNodeId: 'g-xor', toPortId: 'in0' },
      { id: 'w2', fromNodeId: 'in-b', fromPortId: 'out0', toNodeId: 'g-xor', toPortId: 'in1' },
      { id: 'w3', fromNodeId: 'in-a', fromPortId: 'out0', toNodeId: 'g-and', toPortId: 'in0' },
      { id: 'w4', fromNodeId: 'in-b', fromPortId: 'out0', toNodeId: 'g-and', toPortId: 'in1' },
      { id: 'w5', fromNodeId: 'g-xor', fromPortId: 'out0', toNodeId: 'out-s', toPortId: 'in0' },
      { id: 'w6', fromNodeId: 'g-and', fromPortId: 'out0', toNodeId: 'out-c', toPortId: 'in0' },
    ],
    groups: [],
  };
}

test('previewCustomBlockBundle and bundleNodesIntoCustomBlock support pin renaming and reordering with accurate simulation', () => {
  const base = buildHalfAdderCircuit();
  const selectedIds = new Set(['g-xor', 'g-and']);
  const previewRes = previewCustomBlockBundle(base, selectedIds);
  assert.equal(previewRes.ok, true);
  if (!previewRes.ok) return;

  assert.equal(previewRes.preview.inputs.length, 2);
  assert.equal(previewRes.preview.outputs.length, 2);

  // Reorder inputs (swap) and rename outputs to COUT / S
  const reversedInputs = [
    { originalPortId: previewRes.preview.inputs[1].originalPortId, label: 'X' },
    { originalPortId: previewRes.preview.inputs[0].originalPortId, label: 'Y' },
  ];
  const renamedOutputs = [
    { originalPortId: previewRes.preview.outputs[1].originalPortId, label: 'COUT' },
    { originalPortId: previewRes.preview.outputs[0].originalPortId, label: 'S' },
  ];

  const bundled = bundleNodesIntoCustomBlock(base, selectedIds, {
    title: 'Half Adder IC',
    memo: 'Reordered pins',
    libraryId: 'lib-ha-1',
    inputOverrides: reversedInputs,
    outputOverrides: renamedOutputs,
  });

  assert.equal(bundled.ok, true);
  if (!bundled.ok) return;
  const customNode = bundled.customNode;
  assert.ok(customNode.custom);
  assert.equal(customNode.custom.libraryId, 'lib-ha-1');
  assert.deepEqual(
    customNode.custom.inputs.map((p) => p.label),
    ['X', 'Y'],
  );
  assert.deepEqual(
    customNode.custom.outputs.map((p) => p.label),
    ['COUT', 'S'],
  );

  // Verify external simulation across all 4 input combinations
  const truthTable: Array<[0 | 1, 0 | 1, 0 | 1, 0 | 1]> = [
    [0, 0, 0, 0],
    [0, 1, 1, 0],
    [1, 0, 1, 0],
    [1, 1, 0, 1],
  ];
  for (const [a, b, expectedSum, expectedCarry] of truthTable) {
    const testState: CircuitState = {
      ...bundled.state,
      nodes: bundled.state.nodes.map((n) => {
        if (n.id === 'in-a') return { ...n, value: a };
        if (n.id === 'in-b') return { ...n, value: b };
        return n;
      }),
    };
    const sim = simulateCircuit(testState.nodes, testState.wires);
    assert.equal(sim.nodeValues['out-s'], expectedSum);
    assert.equal(sim.nodeValues['out-c'], expectedCarry);
  }
});

test('stripCustomBlockLibraryId and sanitizeCustomBlockLibraryItem keep Firestore payload strictly compliant', () => {
  const base = buildHalfAdderCircuit();
  const bundled = bundleNodesIntoCustomBlock(base, new Set(['g-xor', 'g-and']), {
    title: 'Half Adder',
    libraryId: 'lib-123',
  });
  assert.equal(bundled.ok, true);
  if (!bundled.ok) return;
  const customNode = bundled.customNode;
  assert.ok(customNode.custom);

  const stripped = stripCustomBlockLibraryId(customNode.custom);
  assert.equal('libraryId' in stripped, false);

  const item: CustomBlockLibraryItem = {
    id: 'lib-123',
    title: 'Half Adder',
    updatedAt: Date.now(),
    block: customNode.custom,
  };
  const sanitized = sanitizeCustomBlockLibraryItem(item);
  assert.ok(sanitized);
  assert.equal('libraryId' in sanitized.block, false);

  const instantiated = instantiateCustomBlockNode(sanitized, 200, 200);
  assert.equal(instantiated.custom?.libraryId, 'lib-123');
});

test('extractSubCircuitForEditing and rebuildCustomBlockFromSubCircuit round-trip edits and reset internal INPUT values', () => {
  const base = buildHalfAdderCircuit();
  const bundled = bundleNodesIntoCustomBlock(base, new Set(['g-xor', 'g-and']), {
    title: 'Half Adder',
    libraryId: 'lib-ha',
  });
  assert.equal(bundled.ok, true);
  if (!bundled.ok) return;
  const customNode = bundled.customNode;
  assert.ok(customNode.custom);

  const extracted = extractSubCircuitForEditing(customNode.custom);
  const internalInputs = extracted.nodes.filter((n) => n.type === 'INPUT');
  const internalOutputs = extracted.nodes.filter((n) => n.type === 'OUTPUT');
  assert.equal(internalInputs.length, 2);
  assert.equal(internalOutputs.length, 2);
  // Synthesized INPUT and OUTPUT blocks must never overlap vertically (>= 100px apart)
  assert.ok(Math.abs(internalInputs[1].y - internalInputs[0].y) >= 100);
  assert.ok(Math.abs(internalOutputs[1].y - internalOutputs[0].y) >= 100);

  // Simulate user toggling an internal INPUT to 1 while testing inside the sub-circuit editor,
  // and renaming an output pin + changing XOR to OR to verify logic updates.
  const editedSubCircuit: CircuitState = {
    ...extracted,
    nodes: extracted.nodes.map((n) => {
      if (n.id === internalInputs[0].id) return { ...n, value: 1, label: 'IN_A' };
      if (n.id === internalOutputs[0].id) return { ...n, label: 'OR_OUT' };
      if (n.type === 'XOR') return { ...n, type: 'OR', label: 'OR' };
      return n;
    }),
  };

  const rebuiltRes = rebuildCustomBlockFromSubCircuit(editedSubCircuit, {
    title: 'Modified IC',
    memo: 'Updated',
    libraryId: 'lib-ha',
  });
  assert.equal(rebuiltRes.ok, true);
  if (!rebuiltRes.ok) return;
  const rebuilt = rebuiltRes.block;

  // Internal INPUT nodes must be reset to 0 so unconnected pins don't stick HIGH
  for (const node of rebuilt.nodes) {
    if (node.type === 'INPUT') {
      assert.equal(node.value, 0);
    }
  }
  assert.equal(rebuilt.inputs[0].label, 'IN_A');
  assert.equal(rebuilt.outputs[0].label, 'OR_OUT');

  // Instantiate two linked copies in a parent circuit and test propagation
  const libItem: CustomBlockLibraryItem = {
    id: 'lib-ha',
    title: 'Half Adder',
    updatedAt: 1,
    block: stripCustomBlockLibraryId(customNode.custom),
  };
  const inst1 = instantiateCustomBlockNode(libItem, 260, 120);
  const inst2 = instantiateCustomBlockNode(libItem, 260, 320);

  const in0PortId = inst1.custom!.inputs[0].portId;
  const in1PortId = inst1.custom!.inputs[1].portId;
  const out0PortId = inst1.custom!.outputs[0].portId;

  const parent: CircuitState = {
    nodes: [
      { id: 'p-in0', type: 'INPUT', x: 80, y: 100, label: 'A', value: 1 },
      { id: 'p-in1', type: 'INPUT', x: 80, y: 180, label: 'B', value: 1 },
      { id: 'p-out0', type: 'OUTPUT', x: 520, y: 120, label: 'OUT1' },
      { id: 'p-out1', type: 'OUTPUT', x: 520, y: 320, label: 'OUT2' },
      inst1,
      inst2,
    ],
    wires: [
      { id: 'pw1', fromNodeId: 'p-in0', fromPortId: 'out0', toNodeId: inst1.id, toPortId: in0PortId },
      { id: 'pw2', fromNodeId: 'p-in1', fromPortId: 'out0', toNodeId: inst1.id, toPortId: in1PortId },
      { id: 'pw3', fromNodeId: inst1.id, fromPortId: out0PortId, toNodeId: 'p-out0', toPortId: 'in0' },
      { id: 'pw4', fromNodeId: 'p-in0', fromPortId: 'out0', toNodeId: inst2.id, toPortId: in0PortId },
      { id: 'pw5', fromNodeId: 'p-in1', fromPortId: 'out0', toNodeId: inst2.id, toPortId: in1PortId },
      { id: 'pw6', fromNodeId: inst2.id, fromPortId: out0PortId, toNodeId: 'p-out1', toPortId: 'in0' },
    ],
    groups: [],
  };

  assert.equal(countLinkedCustomInstances(parent, 'lib-ha'), 2);

  // Propagate to all linked instances
  const propagated = propagateCustomBlockUpdate(
    parent,
    { libraryId: 'lib-ha' },
    rebuilt,
  );
  assert.equal(propagated.updatedCount, 2);

  // With XOR changed to OR and inputs (1, 1), both p-out0 and p-out1 must now be 1 (previously 0)
  const simAfterPropagate = simulateCircuit(
    propagated.state.nodes,
    propagated.state.wires,
  );
  assert.equal(simAfterPropagate.nodeValues['p-out0'], 1);
  assert.equal(simAfterPropagate.nodeValues['p-out1'], 1);

  // Single-instance detached update only modifies inst1 and leaves inst2 unchanged
  const detached = propagateCustomBlockUpdate(
    parent,
    { nodeId: inst1.id, detachLibraryLink: true },
    rebuilt,
  );
  assert.equal(detached.updatedCount, 1);
  const updatedInst1 = detached.state.nodes.find((n) => n.id === inst1.id);
  const untouchedInst2 = detached.state.nodes.find((n) => n.id === inst2.id);
  assert.equal(updatedInst1?.custom?.libraryId, undefined);
  assert.equal(untouchedInst2?.custom?.libraryId, 'lib-ha');

  const simAfterDetach = simulateCircuit(
    detached.state.nodes,
    detached.state.wires,
  );
  assert.equal(simAfterDetach.nodeValues['p-out0'], 1);
  assert.equal(simAfterDetach.nodeValues['p-out1'], 0);
});
