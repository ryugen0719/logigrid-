import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type {
  CircuitDocument,
  CircuitNode,
  CircuitState,
  CustomBlockLibraryItem,
} from '../types/circuit';
import {
  CUSTOM_IC_LIMITS,
  countLibraryUsageAcrossCircuits,
  detachDeletedLibraryIdInState,
  getCustomNestingDepth,
  renameCustomLibraryItemInState,
  validateCustomBlockCandidate,
  wouldCreateCircularDependency,
} from './customBlockValidation';
import { bundleNodesIntoCustomBlock, unpackCustomBlock } from './circuitOps';
import { simulateCircuit } from './simulation';
import { createStarterCircuits, healStarterCircuits } from './storage';

function makeSimpleXorState(): CircuitState {
  return {
    nodes: [
      { id: 'in_a', type: 'INPUT', x: 0, y: 0, value: 1, label: 'A' },
      { id: 'in_b', type: 'INPUT', x: 0, y: 120, value: 0, label: 'B' },
      { id: 'g_xor', type: 'XOR', x: 220, y: 60 },
      { id: 'out_y', type: 'OUTPUT', x: 440, y: 60, label: 'Y' },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'in_a', fromPortId: 'out0', toNodeId: 'g_xor', toPortId: 'in0' },
      { id: 'w2', fromNodeId: 'in_b', fromPortId: 'out0', toNodeId: 'g_xor', toPortId: 'in1' },
      { id: 'w3', fromNodeId: 'g_xor', fromPortId: 'out0', toNodeId: 'out_y', toPortId: 'in0' },
    ],
  };
}

function makeSimpleCustomLibraryItem(
  id: string,
  title: string,
  nestedRefLibraryId?: string,
): CustomBlockLibraryItem {
  const nodes: CircuitNode[] = nestedRefLibraryId
    ? [
        { id: 'in0', type: 'INPUT', x: 0, y: 0, value: 0, label: 'A' },
        {
          id: 'nested',
          type: 'CUSTOM',
          x: 200,
          y: 0,
          custom: {
            libraryId: nestedRefLibraryId,
            title: 'Inner',
            nodes: [
              { id: 'i0', type: 'INPUT', x: 0, y: 0, value: 0, label: 'X' },
              { id: 'g0', type: 'NOT', x: 160, y: 0 },
              { id: 'o0', type: 'OUTPUT', x: 320, y: 0, label: 'Y' },
            ],
            wires: [
              { id: 'iw1', fromNodeId: 'i0', fromPortId: 'out0', toNodeId: 'g0', toPortId: 'in0' },
              { id: 'iw2', fromNodeId: 'g0', fromPortId: 'out0', toNodeId: 'o0', toPortId: 'in0' },
            ],
            inputs: [
              {
                portId: 'in0',
                direction: 'in',
                label: 'X',
                targetNodeId: 'i0',
                targetPortId: 'out0',
              },
            ],
            outputs: [
              {
                portId: 'out0',
                direction: 'out',
                label: 'Y',
                targetNodeId: 'o0',
                targetPortId: 'in0',
              },
            ],
          },
        },
        { id: 'out0', type: 'OUTPUT', x: 400, y: 0, label: 'Y' },
      ]
    : [
        { id: 'in0', type: 'INPUT', x: 0, y: 0, value: 0, label: 'A' },
        { id: 'g0', type: 'NOT', x: 180, y: 0 },
        { id: 'out0', type: 'OUTPUT', x: 360, y: 0, label: 'Y' },
      ];

  const wires = nestedRefLibraryId
    ? [
        { id: 'w1', fromNodeId: 'in0', fromPortId: 'out0', toNodeId: 'nested', toPortId: 'in0' },
        { id: 'w2', fromNodeId: 'nested', fromPortId: 'out0', toNodeId: 'out0', toPortId: 'in0' },
      ]
    : [
        { id: 'w1', fromNodeId: 'in0', fromPortId: 'out0', toNodeId: 'g0', toPortId: 'in0' },
        { id: 'w2', fromNodeId: 'g0', fromPortId: 'out0', toNodeId: 'out0', toPortId: 'in0' },
      ];

  return {
    id,
    title,
    updatedAt: 1000,
    block: {
      title,
      nodes,
      wires,
      inputs: [
        {
          portId: 'in0',
          direction: 'in',
          label: 'A',
          targetNodeId: 'in0',
          targetPortId: 'out0',
        },
      ],
      outputs: [
        {
          portId: 'out0',
          direction: 'out',
          label: 'Y',
          targetNodeId: 'out0',
          targetPortId: 'in0',
        },
      ],
    },
  };
}

describe('customBlockValidation — hard blocks', () => {
  it('blocks empty selection', () => {
    const state = makeSimpleXorState();
    const res = validateCustomBlockCandidate({
      state,
      selectedNodeIds: new Set(),
    });
    assert.equal(res.canCreate, false);
    assert.ok(res.errors.some((e) => e.code === 'EMPTY_SELECTION'));
  });

  it('blocks REROUTE-only selection', () => {
    const state: CircuitState = {
      nodes: [{ id: 'r1', type: 'REROUTE', x: 100, y: 100 }],
      wires: [],
    };
    const res = validateCustomBlockCandidate({
      state,
      selectedNodeIds: new Set(['r1']),
    });
    assert.equal(res.canCreate, false);
    assert.ok(res.errors.some((e) => e.code === 'ONLY_REROUTE'));
  });

  it('blocks display-only devices (HEX7SEG and LEDMATRIX)', () => {
    const state: CircuitState = {
      nodes: [
        { id: 'in0', type: 'INPUT', x: 0, y: 0, value: 0, label: 'A' },
        { id: 'hex', type: 'HEX7SEG', x: 200, y: 0 },
        { id: 'out0', type: 'OUTPUT', x: 400, y: 0, label: 'Y' },
      ],
      wires: [
        { id: 'w1', fromNodeId: 'in0', fromPortId: 'out0', toNodeId: 'hex', toPortId: 'in0' },
        { id: 'w2', fromNodeId: 'in0', fromPortId: 'out0', toNodeId: 'out0', toPortId: 'in0' },
      ],
    };
    const res = validateCustomBlockCandidate({ state });
    assert.equal(res.canCreate, false);
    assert.ok(res.errors.some((e) => e.code === 'DISPLAY_ONLY_DEVICE'));

    const stateMatrix: CircuitState = {
      nodes: [
        { id: 'in0', type: 'INPUT', x: 0, y: 0, value: 0, label: 'A' },
        { id: 'mat', type: 'LEDMATRIX', x: 200, y: 0 },
        { id: 'out0', type: 'OUTPUT', x: 400, y: 0, label: 'Y' },
      ],
      wires: [
        { id: 'w1', fromNodeId: 'in0', fromPortId: 'out0', toNodeId: 'mat', toPortId: 'c0' },
        { id: 'w2', fromNodeId: 'in0', fromPortId: 'out0', toNodeId: 'out0', toPortId: 'in0' },
      ],
    };
    const res2 = validateCustomBlockCandidate({ state: stateMatrix });
    assert.equal(res2.canCreate, false);
    assert.ok(res2.errors.some((e) => e.code === 'DISPLAY_ONLY_DEVICE'));
  });

  it('blocks circuits with 0 output pins', () => {
    const state: CircuitState = {
      nodes: [
        { id: 'in0', type: 'INPUT', x: 0, y: 0, value: 1, label: 'A' },
        { id: 'g1', type: 'NOT', x: 200, y: 0 },
        { id: 'g2', type: 'NOT', x: 360, y: 0 },
      ],
      wires: [
        { id: 'w1', fromNodeId: 'in0', fromPortId: 'out0', toNodeId: 'g1', toPortId: 'in0' },
        { id: 'w2', fromNodeId: 'g1', fromPortId: 'out0', toNodeId: 'g2', toPortId: 'in0' },
        { id: 'w3', fromNodeId: 'g2', fromPortId: 'out0', toNodeId: 'g1', toPortId: 'in0' },
      ],
    };
    const res = validateCustomBlockCandidate({ state });
    assert.equal(res.canCreate, false);
    assert.ok(res.errors.some((e) => e.code === 'NO_OUTPUT_PINS'));
  });

  it('detects direct self-recursion and transitive circular references (A -> B -> A)', () => {
    const libA = makeSimpleCustomLibraryItem('lib_a', 'IC A');
    const libB = makeSimpleCustomLibraryItem('lib_b', 'IC B', 'lib_a');
    const libC = makeSimpleCustomLibraryItem('lib_c', 'IC C', 'lib_b');
    const library = [libA, libB, libC];

    assert.equal(wouldCreateCircularDependency('lib_a', 'lib_a', library), true);
    assert.equal(wouldCreateCircularDependency('lib_a', 'lib_b', library), true);
    assert.equal(wouldCreateCircularDependency('lib_a', 'lib_c', library), true);
    assert.equal(wouldCreateCircularDependency('lib_c', 'lib_a', library), false);

    // Validate candidate containing lib_b while editing lib_a
    const stateEditingA: CircuitState = {
      nodes: [
        { id: 'i0', type: 'INPUT', x: 0, y: 0, value: 0, label: 'IN' },
        { id: 'use_b', type: 'CUSTOM', x: 200, y: 0, custom: { ...libB.block, libraryId: 'lib_b' } },
        { id: 'o0', type: 'OUTPUT', x: 400, y: 0, label: 'OUT' },
      ],
      wires: [
        { id: 'w1', fromNodeId: 'i0', fromPortId: 'out0', toNodeId: 'use_b', toPortId: 'in0' },
        { id: 'w2', fromNodeId: 'use_b', fromPortId: 'out0', toNodeId: 'o0', toPortId: 'in0' },
      ],
    };
    const res = validateCustomBlockCandidate({
      state: stateEditingA,
      customLibrary: library,
      editingLibraryId: 'lib_a',
      title: 'IC A',
    });
    assert.equal(res.canCreate, false);
    assert.ok(res.errors.some((e) => e.code === 'CIRCULAR_REFERENCE'));
  });

  it('blocks nesting depth beyond MAX_NESTING_DEPTH', () => {
    // Build a 6-deep nested CUSTOM node so wrapping it creates depth 7 (> 6)
    let inner: CircuitNode = { id: 'leaf', type: 'NOT', x: 100, y: 0 };
    for (let d = 0; d < CUSTOM_IC_LIMITS.MAX_NESTING_DEPTH; d++) {
      inner = {
        id: `c_${d}`,
        type: 'CUSTOM',
        x: 100,
        y: 0,
        custom: {
          title: `L${d}`,
          nodes: [
            { id: `i_${d}`, type: 'INPUT', x: 0, y: 0, value: 0, label: 'A' },
            inner,
            { id: `o_${d}`, type: 'OUTPUT', x: 300, y: 0, label: 'Y' },
          ],
          wires: [
            { id: `wa_${d}`, fromNodeId: `i_${d}`, fromPortId: 'out0', toNodeId: inner.id, toPortId: 'in0' },
            {
              id: `wb_${d}`,
              fromNodeId: inner.id,
              fromPortId: inner.type === 'CUSTOM' ? 'out0' : 'out',
              toNodeId: `o_${d}`,
              toPortId: 'in0',
            },
          ],
          inputs: [
            {
              portId: 'in0',
              direction: 'in',
              label: 'A',
              targetNodeId: `i_${d}`,
              targetPortId: 'out0',
            },
          ],
          outputs: [
            {
              portId: 'out0',
              direction: 'out',
              label: 'Y',
              targetNodeId: `o_${d}`,
              targetPortId: 'in0',
            },
          ],
        },
      };
    }
    assert.equal(getCustomNestingDepth([inner]), CUSTOM_IC_LIMITS.MAX_NESTING_DEPTH);

    const state: CircuitState = {
      nodes: [
        { id: 'top_in', type: 'INPUT', x: 0, y: 0, value: 0, label: 'A' },
        inner,
        { id: 'top_out', type: 'OUTPUT', x: 400, y: 0, label: 'Y' },
      ],
      wires: [
        { id: 'tw1', fromNodeId: 'top_in', fromPortId: 'out0', toNodeId: inner.id, toPortId: 'in0' },
        { id: 'tw2', fromNodeId: inner.id, fromPortId: 'out0', toNodeId: 'top_out', toPortId: 'in0' },
      ],
    };

    const res = validateCustomBlockCandidate({ state, title: 'Too Deep' });
    assert.equal(res.canCreate, false);
    assert.ok(res.errors.some((e) => e.code === 'MAX_DEPTH_EXCEEDED'));
  });

  it('blocks empty or overly long titles and excess internal nodes', () => {
    const state = makeSimpleXorState();
    const emptyTitleRes = validateCustomBlockCandidate({ state, title: '   ' });
    assert.equal(emptyTitleRes.canCreate, false);
    assert.ok(emptyTitleRes.errors.some((e) => e.code === 'INVALID_TITLE'));

    const longTitleRes = validateCustomBlockCandidate({
      state,
      title: 'A'.repeat(CUSTOM_IC_LIMITS.MAX_TITLE_LENGTH + 1),
    });
    assert.equal(longTitleRes.canCreate, false);
    assert.ok(longTitleRes.errors.some((e) => e.code === 'INVALID_TITLE'));

    // Exceed MAX_INTERNAL_NODES
    const hugeNodes: CircuitNode[] = [
      { id: 'in0', type: 'INPUT', x: 0, y: 0, value: 0, label: 'A' },
      ...Array.from({ length: CUSTOM_IC_LIMITS.MAX_INTERNAL_NODES + 2 }, (_, idx) => ({
        id: `n_${idx}`,
        type: 'NOT' as const,
        x: 100 + idx * 10,
        y: 0,
      })),
      { id: 'out0', type: 'OUTPUT', x: 500, y: 0, label: 'Y' },
    ];
    const hugeRes = validateCustomBlockCandidate({
      state: {
        nodes: hugeNodes,
        wires: [
          { id: 'w1', fromNodeId: 'in0', fromPortId: 'out0', toNodeId: 'n_0', toPortId: 'in0' },
          { id: 'w2', fromNodeId: 'n_0', fromPortId: 'out0', toNodeId: 'out0', toPortId: 'in0' },
        ],
      },
      title: 'Huge IC',
    });
    assert.equal(hugeRes.canCreate, false);
    assert.ok(hugeRes.errors.some((e) => e.code === 'LIMIT_EXCEEDED'));
  });
});

describe('customBlockValidation — non-blocking warnings', () => {
  it('warns on 0 inputs, internal CLOCK, combinational feedback, and duplicate pin labels while allowing creation', () => {
    const state: CircuitState = {
      nodes: [
        { id: 'clk', type: 'CLOCK', x: 0, y: 0, label: 'CLK' },
        { id: 'g1', type: 'NOT', x: 160, y: 0 },
        { id: 'g2', type: 'NOT', x: 300, y: 0 },
        { id: 'o1', type: 'OUTPUT', x: 460, y: 0, label: 'Q' },
        { id: 'o2', type: 'OUTPUT', x: 460, y: 80, label: 'Q' },
      ],
      wires: [
        { id: 'w1', fromNodeId: 'clk', fromPortId: 'out0', toNodeId: 'o1', toPortId: 'in0' },
        { id: 'w2', fromNodeId: 'g1', fromPortId: 'out0', toNodeId: 'g2', toPortId: 'in0' },
        { id: 'w3', fromNodeId: 'g2', fromPortId: 'out0', toNodeId: 'g1', toPortId: 'in0' },
        { id: 'w4', fromNodeId: 'g2', fromPortId: 'out0', toNodeId: 'o2', toPortId: 'in0' },
      ],
    };
    const res = validateCustomBlockCandidate({ state, title: 'ClockOsc' });
    assert.equal(res.canCreate, true);
    assert.equal(res.errors.length, 0);
    assert.ok(res.warnings.some((w) => w.code === 'NO_INPUT_PINS'));
    assert.ok(res.warnings.some((w) => w.code === 'INTERNAL_CLOCK'));
    assert.ok(res.warnings.some((w) => w.code === 'COMBINATIONAL_CYCLE'));
    assert.ok(res.warnings.some((w) => w.code === 'DUPLICATE_PIN_LABELS'));
  });

  it('passes cleanly with 0 warnings for a standard XOR custom IC', () => {
    const state = makeSimpleXorState();
    const res = validateCustomBlockCandidate({ state, title: 'MyXOR' });
    assert.equal(res.canCreate, true);
    assert.equal(res.errors.length, 0);
    assert.equal(res.warnings.length, 0);
  });
});

describe('customBlock lifecycle helpers — rename, detach, usage count, unpack', () => {
  it('renames linked library instances recursively and preserves unlinked nodes', () => {
    const libTarget = makeSimpleCustomLibraryItem('lib_target', 'Old Name');
    const state: CircuitState = {
      nodes: [
        {
          id: 'top_custom',
          type: 'CUSTOM',
          x: 0,
          y: 0,
          custom: { ...libTarget.block, libraryId: 'lib_target' },
        },
        {
          id: 'wrapper_custom',
          type: 'CUSTOM',
          x: 300,
          y: 0,
          custom: {
            libraryId: 'lib_other',
            title: 'Wrapper',
            nodes: [
              {
                id: 'nested_custom',
                type: 'CUSTOM',
                x: 100,
                y: 0,
                custom: { ...libTarget.block, libraryId: 'lib_target' },
              },
            ],
            wires: [],
            inputs: [],
            outputs: [],
          },
        },
      ],
      wires: [],
    };

    const { state: renamed, updatedCount } = renameCustomLibraryItemInState(
      state,
      'lib_target',
      'New Fancy IC',
      'Updated memo',
    );
    assert.equal(updatedCount, 2);
    assert.equal(renamed.nodes[0].custom?.title, 'New Fancy IC');
    assert.equal(renamed.nodes[0].custom?.memo, 'Updated memo');
    assert.equal(renamed.nodes[1].custom?.title, 'Wrapper');
    assert.equal(renamed.nodes[1].custom?.nodes[0].custom?.title, 'New Fancy IC');
  });

  it('counts usage across circuits and detaches deleted libraryId safely', () => {
    const libTarget = makeSimpleCustomLibraryItem('lib_del', 'To Delete');
    const doc1: CircuitDocument = {
      id: 'c1',
      name: 'C1',
      nodes: [
        {
          id: 'n1',
          type: 'CUSTOM',
          x: 0,
          y: 0,
          custom: { ...libTarget.block, libraryId: 'lib_del' },
        },
        {
          id: 'n2',
          type: 'CUSTOM',
          x: 200,
          y: 0,
          custom: { ...libTarget.block, libraryId: 'lib_del' },
        },
      ],
      wires: [],
      updatedAt: 1000,
    };
    const doc2: CircuitDocument = {
      id: 'c2',
      name: 'C2',
      nodes: [{ id: 'g', type: 'AND', x: 0, y: 0 }],
      wires: [],
      updatedAt: 1000,
    };

    const usage = countLibraryUsageAcrossCircuits([doc1, doc2], 'lib_del');
    assert.deepEqual(usage, { circuitCount: 1, instanceCount: 2 });

    const { state: detached, detachedCount } = detachDeletedLibraryIdInState(
      { nodes: doc1.nodes, wires: doc1.wires },
      'lib_del',
    );
    assert.equal(detachedCount, 2);
    assert.equal(detached.nodes[0].custom?.libraryId, undefined);
    assert.equal(detached.nodes[0].custom?.title, 'To Delete');
  });

  it('unpackCustomBlock reconnects external drivers through internal INPUTs cleanly', () => {
    // Build a custom block from [INPUT A, INPUT B, XOR, OUTPUT Y], then wire external INPUTs to it and unpack.
    const original = makeSimpleXorState();
    const bundled = bundleNodesIntoCustomBlock(
      original,
      new Set(['in_a', 'in_b', 'g_xor', 'out_y']),
      { title: 'XOR_IC', snap: false },
    );
    assert.equal(bundled.ok, true);
    if (!bundled.ok) return;

    const customNode = bundled.customNode;
    const hostState: CircuitState = {
      nodes: [
        { id: 'ext_a', type: 'INPUT', x: 0, y: 0, value: 1, label: 'EXT_A' },
        { id: 'ext_b', type: 'INPUT', x: 0, y: 100, value: 0, label: 'EXT_B' },
        customNode,
        { id: 'ext_y', type: 'OUTPUT', x: 500, y: 50, label: 'EXT_Y' },
      ],
      wires: [
        { id: 'hw1', fromNodeId: 'ext_a', fromPortId: 'out0', toNodeId: customNode.id, toPortId: 'in0' },
        { id: 'hw2', fromNodeId: 'ext_b', fromPortId: 'out0', toNodeId: customNode.id, toPortId: 'in1' },
        { id: 'hw3', fromNodeId: customNode.id, fromPortId: 'out0', toNodeId: 'ext_y', toPortId: 'in0' },
      ],
    };

    const beforeSim = simulateCircuit(hostState.nodes, hostState.wires);
    assert.equal(beforeSim.nodeValues['ext_y'], 1);

    const unpacked = unpackCustomBlock(hostState, customNode.id);
    assert.equal(unpacked.ok, true);
    if (!unpacked.ok) return;

    // External inputs must still drive the unpacked XOR gate to produce 1 at ext_y
    const afterSim = simulateCircuit(unpacked.state.nodes, unpacked.state.wires);
    assert.equal(afterSim.nodeValues['ext_y'], 1);

    // Flipping ext_b to 1 should make XOR output 0
    const flippedNodes = unpacked.state.nodes.map((n) =>
      n.id === 'ext_b' ? { ...n, value: 1 as const } : n,
    );
    const flippedSim = simulateCircuit(flippedNodes, unpacked.state.wires);
    assert.equal(flippedSim.nodeValues['ext_y'], 0);
  });
});

describe('healStarterCircuits — template integrity protection', () => {
  it('restores corrupted sample_* circuits to canonical definitions while preserving user circuits', () => {
    const starters = createStarterCircuits();
    const userDoc: CircuitDocument = {
      id: 'circuit_user_1',
      name: 'My Custom Work',
      nodes: [{ id: 'u1', type: 'AND', x: 100, y: 100 }],
      wires: [],
      updatedAt: 99999,
    };

    // Corrupt sample_half_adder by deleting all nodes/wires and changing name
    const corrupted: CircuitDocument[] = [
      userDoc,
      {
        ...starters[0],
        name: '壊されたテンプレート',
        nodes: [],
        wires: [],
      },
      ...starters.slice(1),
    ];

    const healed = healStarterCircuits(corrupted, starters);

    // User circuit must remain untouched
    const keptUser = healed.find((c) => c.id === 'circuit_user_1');
    assert.ok(keptUser);
    assert.equal(keptUser.name, 'My Custom Work');
    assert.equal(keptUser.nodes.length, 1);

    // Corrupted starter must be restored to canonical node/wire counts and name
    const restoredStarter = healed.find((c) => c.id === starters[0].id);
    assert.ok(restoredStarter);
    assert.equal(restoredStarter.name, starters[0].name);
    assert.equal(restoredStarter.nodes.length, starters[0].nodes.length);
    assert.equal(restoredStarter.wires.length, starters[0].wires.length);
  });
});
