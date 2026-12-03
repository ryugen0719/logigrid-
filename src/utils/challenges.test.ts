import assert from 'node:assert/strict';
import test from 'node:test';
import type { CircuitNode, CircuitWire } from '../types/circuit';
import type { ChallengeProgressMap } from '../types/challenge';
import {
  CHALLENGES,
  createInitialChallengeCircuit,
  getChallengeById,
  gradeChallengeCircuit,
  isGateAllowedInChallenge,
  mergeChallengeProgressMaps,
  summarizeChallengeProgress,
} from './challenges';
import { GRID_SIZE } from './gates';
import { getChallengePath, parseAppRoute } from './routes';

function w(
  id: string,
  fromNodeId: string,
  toNodeId: string,
  toPortId = 'in0',
  fromPortId = 'out0',
): CircuitWire {
  return { id, fromNodeId, fromPortId, toNodeId, toPortId };
}

test('all 24 challenges (6 per level) have unique Firestore-safe IDs, slugs, metadata, and 20px-aligned fixed pins', () => {
  assert.equal(CHALLENGES.length, 24);
  const ids = new Set<string>();
  const slugs = new Set<string>();
  const levelCounts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };

  CHALLENGES.forEach((ch, idx) => {
    assert.equal(ch.order, idx + 1, `${ch.id} order should be sequential`);
    assert.match(ch.id, /^[a-zA-Z0-9_-]{1,128}$/);
    assert.ok(!ids.has(ch.id), `duplicate challenge id ${ch.id}`);
    assert.ok(!slugs.has(ch.slug), `duplicate challenge slug ${ch.slug}`);
    assert.ok(ch.concept.trim().length > 0, `${ch.id} missing concept`);
    assert.ok(ch.explanation.trim().length >= 20, `${ch.id} missing explanation`);
    assert.ok(ch.hints[0].trim().length > 0 && ch.hints[1].trim().length > 0);
    assert.ok(ch.inputs.length >= 1 && ch.inputs.length <= 4);
    assert.ok(ch.outputs.length >= 1 && ch.outputs.length <= 4);
    ids.add(ch.id);
    slugs.add(ch.slug);
    levelCounts[ch.level] = (levelCounts[ch.level] ?? 0) + 1;

    for (const pin of [...ch.inputs, ...ch.outputs]) {
      assert.equal(pin.x % GRID_SIZE, 0);
      assert.equal(pin.y % GRID_SIZE, 0);
    }
    const route = parseAppRoute(getChallengePath(ch.slug));
    assert.deepEqual(route, {
      kind: 'challenge',
      challengeId: ch.id,
      slug: ch.slug,
    });
  });

  assert.deepEqual(levelCounts, { 1: 6, 2: 6, 3: 6, 4: 6 });
});

test('all 24 challenges have verified optimal 3-star reference solutions', () => {
  const solutions: Record<
    string,
    { extraNodes: CircuitNode[]; wires: CircuitWire[] }
  > = {
    // Lv.1
    ch_lv1_not: {
      extraNodes: [{ id: 'g1', type: 'NOT', x: 300, y: 180 }],
      wires: [w('w1', 'ch_in_a', 'g1', 'in0'), w('w2', 'g1', 'ch_out_y', 'in0')],
    },
    ch_lv1_and: {
      extraNodes: [{ id: 'g1', type: 'AND', x: 300, y: 180 }],
      wires: [
        w('w1', 'ch_in_a', 'g1', 'in0'),
        w('w2', 'ch_in_b', 'g1', 'in1'),
        w('w3', 'g1', 'ch_out_y', 'in0'),
      ],
    },
    ch_lv1_or: {
      extraNodes: [{ id: 'g1', type: 'OR', x: 300, y: 180 }],
      wires: [
        w('w1', 'ch_in_a', 'g1', 'in0'),
        w('w2', 'ch_in_b', 'g1', 'in1'),
        w('w3', 'g1', 'ch_out_y', 'in0'),
      ],
    },
    ch_lv1_nor_zero: {
      extraNodes: [{ id: 'g1', type: 'NOR', x: 300, y: 180 }],
      wires: [
        w('w1', 'ch_in_a', 'g1', 'in0'),
        w('w2', 'ch_in_b', 'g1', 'in1'),
        w('w3', 'g1', 'ch_out_y', 'in0'),
      ],
    },
    ch_lv1_inhibit: {
      extraNodes: [
        { id: 'not_b', type: 'NOT', x: 240, y: 260 },
        { id: 'and1', type: 'AND', x: 420, y: 180 },
      ],
      wires: [
        w('w1', 'ch_in_b', 'not_b', 'in0'),
        w('w2', 'ch_in_a', 'and1', 'in0'),
        w('w3', 'not_b', 'and1', 'in1'),
        w('w4', 'and1', 'ch_out_y', 'in0'),
      ],
    },
    ch_lv1_imply: {
      extraNodes: [
        { id: 'not_a', type: 'NOT', x: 240, y: 120 },
        { id: 'or1', type: 'OR', x: 420, y: 180 },
      ],
      wires: [
        w('w1', 'ch_in_a', 'not_a', 'in0'),
        w('w2', 'not_a', 'or1', 'in0'),
        w('w3', 'ch_in_b', 'or1', 'in1'),
        w('w4', 'or1', 'ch_out_y', 'in0'),
      ],
    },

    // Lv.2
    ch_lv2_nand_not: {
      extraNodes: [{ id: 'g1', type: 'NAND', x: 300, y: 180 }],
      wires: [
        w('w1', 'ch_in_a', 'g1', 'in0'),
        w('w2', 'ch_in_a', 'g1', 'in1'),
        w('w3', 'g1', 'ch_out_y', 'in0'),
      ],
    },
    ch_lv2_nand_or: {
      extraNodes: [
        { id: 'na', type: 'NAND', x: 260, y: 120 },
        { id: 'nb', type: 'NAND', x: 260, y: 280 },
        { id: 'n_out', type: 'NAND', x: 480, y: 200 },
      ],
      wires: [
        w('w1', 'ch_in_a', 'na', 'in0'),
        w('w2', 'ch_in_a', 'na', 'in1'),
        w('w3', 'ch_in_b', 'nb', 'in0'),
        w('w4', 'ch_in_b', 'nb', 'in1'),
        w('w5', 'na', 'n_out', 'in0'),
        w('w6', 'nb', 'n_out', 'in1'),
        w('w7', 'n_out', 'ch_out_y', 'in0'),
      ],
    },
    ch_lv2_nor_and: {
      extraNodes: [
        { id: 'na', type: 'NOR', x: 260, y: 120 },
        { id: 'nb', type: 'NOR', x: 260, y: 280 },
        { id: 'n_out', type: 'NOR', x: 480, y: 200 },
      ],
      wires: [
        w('w1', 'ch_in_a', 'na', 'in0'),
        w('w2', 'ch_in_a', 'na', 'in1'),
        w('w3', 'ch_in_b', 'nb', 'in0'),
        w('w4', 'ch_in_b', 'nb', 'in1'),
        w('w5', 'na', 'n_out', 'in0'),
        w('w6', 'nb', 'n_out', 'in1'),
        w('w7', 'n_out', 'ch_out_y', 'in0'),
      ],
    },
    ch_lv2_xor_basic: {
      extraNodes: [
        { id: 'or1', type: 'OR', x: 260, y: 120 },
        { id: 'and1', type: 'AND', x: 260, y: 260 },
        { id: 'not1', type: 'NOT', x: 420, y: 260 },
        { id: 'and2', type: 'AND', x: 580, y: 180 },
      ],
      wires: [
        w('w1', 'ch_in_a', 'or1', 'in0'),
        w('w2', 'ch_in_b', 'or1', 'in1'),
        w('w3', 'ch_in_a', 'and1', 'in0'),
        w('w4', 'ch_in_b', 'and1', 'in1'),
        w('w5', 'and1', 'not1', 'in0'),
        w('w6', 'or1', 'and2', 'in0'),
        w('w7', 'not1', 'and2', 'in1'),
        w('w8', 'and2', 'ch_out_y', 'in0'),
      ],
    },
    ch_lv2_xnor_basic: {
      extraNodes: [
        { id: 'xor1', type: 'XOR', x: 280, y: 200 },
        { id: 'not1', type: 'NOT', x: 460, y: 200 },
      ],
      wires: [
        w('w1', 'ch_in_a', 'xor1', 'in0'),
        w('w2', 'ch_in_b', 'xor1', 'in1'),
        w('w3', 'xor1', 'not1', 'in0'),
        w('w4', 'not1', 'ch_out_y', 'in0'),
      ],
    },
    ch_lv2_and3_all: {
      extraNodes: [
        { id: 'and_ab', type: 'AND', x: 280, y: 100 },
        { id: 'and_all', type: 'AND', x: 480, y: 120 },
        { id: 'or_ab', type: 'OR', x: 280, y: 260 },
        { id: 'nor_zero', type: 'NOR', x: 480, y: 280 },
      ],
      wires: [
        w('w1', 'ch_in_a', 'and_ab', 'in0'),
        w('w2', 'ch_in_b', 'and_ab', 'in1'),
        w('w3', 'and_ab', 'and_all', 'in0'),
        w('w4', 'ch_in_c', 'and_all', 'in1'),
        w('w5', 'and_all', 'ch_out_all', 'in0'),
        w('w6', 'ch_in_a', 'or_ab', 'in0'),
        w('w7', 'ch_in_b', 'or_ab', 'in1'),
        w('w8', 'or_ab', 'nor_zero', 'in0'),
        w('w9', 'ch_in_c', 'nor_zero', 'in1'),
        w('w10', 'nor_zero', 'ch_out_zero', 'in0'),
      ],
    },

    // Lv.3
    ch_lv3_half_adder: {
      extraNodes: [
        { id: 'xor1', type: 'XOR', x: 320, y: 120 },
        { id: 'and1', type: 'AND', x: 320, y: 280 },
      ],
      wires: [
        w('w1', 'ch_in_a', 'xor1', 'in0'),
        w('w2', 'ch_in_b', 'xor1', 'in1'),
        w('w3', 'ch_in_a', 'and1', 'in0'),
        w('w4', 'ch_in_b', 'and1', 'in1'),
        w('w5', 'xor1', 'ch_out_s', 'in0'),
        w('w6', 'and1', 'ch_out_c', 'in0'),
      ],
    },
    ch_lv3_half_sub: {
      extraNodes: [
        { id: 'xor1', type: 'XOR', x: 320, y: 120 },
        { id: 'not_a', type: 'NOT', x: 240, y: 240 },
        { id: 'and1', type: 'AND', x: 420, y: 280 },
      ],
      wires: [
        w('w1', 'ch_in_a', 'xor1', 'in0'),
        w('w2', 'ch_in_b', 'xor1', 'in1'),
        w('w3', 'xor1', 'ch_out_d', 'in0'),
        w('w4', 'ch_in_a', 'not_a', 'in0'),
        w('w5', 'not_a', 'and1', 'in0'),
        w('w6', 'ch_in_b', 'and1', 'in1'),
        w('w7', 'and1', 'ch_out_bout', 'in0'),
      ],
    },
    ch_lv3_parity3: {
      extraNodes: [
        { id: 'xor1', type: 'XOR', x: 280, y: 140 },
        { id: 'xor2', type: 'XOR', x: 460, y: 200 },
      ],
      wires: [
        w('w1', 'ch_in_a', 'xor1', 'in0'),
        w('w2', 'ch_in_b', 'xor1', 'in1'),
        w('w3', 'xor1', 'xor2', 'in0'),
        w('w4', 'ch_in_c', 'xor2', 'in1'),
        w('w5', 'xor2', 'ch_out_p', 'in0'),
      ],
    },
    ch_lv3_majority3: {
      extraNodes: [
        { id: 'and_ab', type: 'AND', x: 280, y: 80 },
        { id: 'or_ab', type: 'OR', x: 280, y: 200 },
        { id: 'and_c', type: 'AND', x: 440, y: 260 },
        { id: 'or_final', type: 'OR', x: 600, y: 200 },
      ],
      wires: [
        w('w1', 'ch_in_a', 'and_ab', 'in0'),
        w('w2', 'ch_in_b', 'and_ab', 'in1'),
        w('w3', 'ch_in_a', 'or_ab', 'in0'),
        w('w4', 'ch_in_b', 'or_ab', 'in1'),
        w('w5', 'or_ab', 'and_c', 'in0'),
        w('w6', 'ch_in_c', 'and_c', 'in1'),
        w('w7', 'and_ab', 'or_final', 'in0'),
        w('w8', 'and_c', 'or_final', 'in1'),
        w('w9', 'or_final', 'ch_out_y', 'in0'),
      ],
    },
    ch_lv3_mux2: {
      extraNodes: [
        { id: 'not_s', type: 'NOT', x: 260, y: 320 },
        { id: 'and_a', type: 'AND', x: 420, y: 100 },
        { id: 'and_b', type: 'AND', x: 420, y: 240 },
        { id: 'or_y', type: 'OR', x: 600, y: 180 },
      ],
      wires: [
        w('w1', 'ch_in_s', 'not_s', 'in0'),
        w('w2', 'ch_in_a', 'and_a', 'in0'),
        w('w3', 'not_s', 'and_a', 'in1'),
        w('w4', 'ch_in_b', 'and_b', 'in0'),
        w('w5', 'ch_in_s', 'and_b', 'in1'),
        w('w6', 'and_a', 'or_y', 'in0'),
        w('w7', 'and_b', 'or_y', 'in1'),
        w('w8', 'or_y', 'ch_out_y', 'in0'),
      ],
    },
    ch_lv3_demux2: {
      extraNodes: [
        { id: 'not_s', type: 'NOT', x: 240, y: 220 },
        { id: 'and0', type: 'AND', x: 420, y: 120 },
        { id: 'and1', type: 'AND', x: 420, y: 280 },
      ],
      wires: [
        w('w1', 'ch_in_s', 'not_s', 'in0'),
        w('w2', 'ch_in_d', 'and0', 'in0'),
        w('w3', 'not_s', 'and0', 'in1'),
        w('w4', 'ch_in_d', 'and1', 'in0'),
        w('w5', 'ch_in_s', 'and1', 'in1'),
        w('w6', 'and0', 'ch_out_y0', 'in0'),
        w('w7', 'and1', 'ch_out_y1', 'in0'),
      ],
    },

    // Lv.4
    ch_lv4_full_adder: {
      extraNodes: [
        { id: 'xor1', type: 'XOR', x: 260, y: 100 },
        { id: 'and1', type: 'AND', x: 260, y: 240 },
        { id: 'xor2', type: 'XOR', x: 460, y: 100 },
        { id: 'and2', type: 'AND', x: 460, y: 240 },
        { id: 'or1', type: 'OR', x: 640, y: 260 },
      ],
      wires: [
        w('w1', 'ch_in_a', 'xor1', 'in0'),
        w('w2', 'ch_in_b', 'xor1', 'in1'),
        w('w3', 'ch_in_a', 'and1', 'in0'),
        w('w4', 'ch_in_b', 'and1', 'in1'),
        w('w5', 'xor1', 'xor2', 'in0'),
        w('w6', 'ch_in_cin', 'xor2', 'in1'),
        w('w7', 'xor1', 'and2', 'in0'),
        w('w8', 'ch_in_cin', 'and2', 'in1'),
        w('w9', 'and1', 'or1', 'in0'),
        w('w10', 'and2', 'or1', 'in1'),
        w('w11', 'xor2', 'ch_out_s', 'in0'),
        w('w12', 'or1', 'ch_out_cout', 'in0'),
      ],
    },
    ch_lv4_nand_xor: {
      extraNodes: [
        { id: 'n1', type: 'NAND', x: 260, y: 200 },
        { id: 'n2', type: 'NAND', x: 440, y: 120 },
        { id: 'n3', type: 'NAND', x: 440, y: 280 },
        { id: 'n4', type: 'NAND', x: 620, y: 200 },
      ],
      wires: [
        w('w1', 'ch_in_a', 'n1', 'in0'),
        w('w2', 'ch_in_b', 'n1', 'in1'),
        w('w3', 'ch_in_a', 'n2', 'in0'),
        w('w4', 'n1', 'n2', 'in1'),
        w('w5', 'n1', 'n3', 'in0'),
        w('w6', 'ch_in_b', 'n3', 'in1'),
        w('w7', 'n2', 'n4', 'in0'),
        w('w8', 'n3', 'n4', 'in1'),
        w('w9', 'n4', 'ch_out_y', 'in0'),
      ],
    },
    ch_lv4_eq2bit: {
      extraNodes: [
        { id: 'x1', type: 'XNOR', x: 280, y: 100 },
        { id: 'x0', type: 'XNOR', x: 280, y: 320 },
        { id: 'and1', type: 'AND', x: 480, y: 220 },
      ],
      wires: [
        w('w1', 'ch_in_a1', 'x1', 'in0'),
        w('w2', 'ch_in_b1', 'x1', 'in1'),
        w('w3', 'ch_in_a0', 'x0', 'in0'),
        w('w4', 'ch_in_b0', 'x0', 'in1'),
        w('w5', 'x1', 'and1', 'in0'),
        w('w6', 'x0', 'and1', 'in1'),
        w('w7', 'and1', 'ch_out_eq', 'in0'),
      ],
    },
    ch_lv4_decoder2to4: {
      extraNodes: [
        { id: 'not_a1', type: 'NOT', x: 240, y: 120 },
        { id: 'not_a0', type: 'NOT', x: 240, y: 280 },
        { id: 'and0', type: 'AND', x: 480, y: 60 },
        { id: 'and1', type: 'AND', x: 480, y: 160 },
        { id: 'and2', type: 'AND', x: 480, y: 260 },
        { id: 'and3', type: 'AND', x: 480, y: 360 },
      ],
      wires: [
        w('w1', 'ch_in_a1', 'not_a1', 'in0'),
        w('w2', 'ch_in_a0', 'not_a0', 'in0'),
        w('w3', 'not_a1', 'and0', 'in0'),
        w('w4', 'not_a0', 'and0', 'in1'),
        w('w5', 'not_a1', 'and1', 'in0'),
        w('w6', 'ch_in_a0', 'and1', 'in1'),
        w('w7', 'ch_in_a1', 'and2', 'in0'),
        w('w8', 'not_a0', 'and2', 'in1'),
        w('w9', 'ch_in_a1', 'and3', 'in0'),
        w('w10', 'ch_in_a0', 'and3', 'in1'),
        w('w11', 'and0', 'ch_out_y0', 'in0'),
        w('w12', 'and1', 'ch_out_y1', 'in0'),
        w('w13', 'and2', 'ch_out_y2', 'in0'),
        w('w14', 'and3', 'ch_out_y3', 'in0'),
      ],
    },
    ch_lv4_gt2bit: {
      extraNodes: [
        { id: 'not_b1', type: 'NOT', x: 220, y: 260 },
        { id: 'gt1', type: 'AND', x: 400, y: 100 },
        { id: 'eq1', type: 'XNOR', x: 400, y: 200 },
        { id: 'not_b0', type: 'NOT', x: 220, y: 380 },
        { id: 'gt0', type: 'AND', x: 400, y: 320 },
        { id: 'low_gt', type: 'AND', x: 560, y: 280 },
        { id: 'or_gt', type: 'OR', x: 700, y: 220 },
      ],
      wires: [
        w('w1', 'ch_in_b1', 'not_b1', 'in0'),
        w('w2', 'ch_in_a1', 'gt1', 'in0'),
        w('w3', 'not_b1', 'gt1', 'in1'),
        w('w4', 'ch_in_a1', 'eq1', 'in0'),
        w('w5', 'ch_in_b1', 'eq1', 'in1'),
        w('w6', 'ch_in_b0', 'not_b0', 'in0'),
        w('w7', 'ch_in_a0', 'gt0', 'in0'),
        w('w8', 'not_b0', 'gt0', 'in1'),
        w('w9', 'eq1', 'low_gt', 'in0'),
        w('w10', 'gt0', 'low_gt', 'in1'),
        w('w11', 'gt1', 'or_gt', 'in0'),
        w('w12', 'low_gt', 'or_gt', 'in1'),
        w('w13', 'or_gt', 'ch_out_gt', 'in0'),
      ],
    },
    ch_lv4_adder2bit: {
      extraNodes: [
        { id: 'xor0', type: 'XOR', x: 280, y: 340 },
        { id: 'and0', type: 'AND', x: 280, y: 240 },
        { id: 'xor1', type: 'XOR', x: 280, y: 80 },
        { id: 'and1', type: 'AND', x: 280, y: 160 },
        { id: 'xor_s1', type: 'XOR', x: 520, y: 200 },
        { id: 'and_c1', type: 'AND', x: 520, y: 100 },
        { id: 'or_cout', type: 'OR', x: 720, y: 100 },
      ],
      wires: [
        w('w1', 'ch_in_a0', 'xor0', 'in0'),
        w('w2', 'ch_in_b0', 'xor0', 'in1'),
        w('w3', 'xor0', 'ch_out_s0', 'in0'),
        w('w4', 'ch_in_a0', 'and0', 'in0'),
        w('w5', 'ch_in_b0', 'and0', 'in1'),
        w('w6', 'ch_in_a1', 'xor1', 'in0'),
        w('w7', 'ch_in_b1', 'xor1', 'in1'),
        w('w8', 'ch_in_a1', 'and1', 'in0'),
        w('w9', 'ch_in_b1', 'and1', 'in1'),
        w('w10', 'xor1', 'xor_s1', 'in0'),
        w('w11', 'and0', 'xor_s1', 'in1'),
        w('w12', 'xor_s1', 'ch_out_s1', 'in0'),
        w('w13', 'xor1', 'and_c1', 'in0'),
        w('w14', 'and0', 'and_c1', 'in1'),
        w('w15', 'and1', 'or_cout', 'in0'),
        w('w16', 'and_c1', 'or_cout', 'in1'),
        w('w17', 'or_cout', 'ch_out_cout', 'in0'),
      ],
    },
  };

  for (const ch of CHALLENGES) {
    const sol = solutions[ch.id];
    assert.ok(sol, `missing reference solution for ${ch.id}`);
    const initial = createInitialChallengeCircuit(ch);
    const result = gradeChallengeCircuit(
      ch,
      [...initial.nodes, ...sol.extraNodes],
      sol.wires,
      0,
    );
    assert.equal(result.passed, true, `${ch.id} should pass: ${result.summaryMessage}`);
    assert.equal(result.stars, 3, `${ch.id} should achieve 3 stars`);
    assert.equal(result.gateCount, ch.parGates, `${ch.id} should match parGates`);
    assert.equal(result.passedCount, result.totalCount);
  }
});

test('REROUTE waypoints are permitted under strict gate rules and excluded from gateCount', () => {
  const ch = getChallengeById('ch_lv2_nand_not')!;
  assert.equal(isGateAllowedInChallenge(ch, 'REROUTE'), true);
  assert.equal(isGateAllowedInChallenge(ch, 'NOT'), false);

  const initial = createInitialChallengeCircuit(ch);
  const res = gradeChallengeCircuit(
    ch,
    [
      ...initial.nodes,
      { id: 'rr1', type: 'REROUTE', x: 200, y: 200 },
      { id: 'g1', type: 'NAND', x: 320, y: 180 },
    ],
    [
      w('w0', 'ch_in_a', 'rr1', 'in0'),
      w('w1', 'rr1', 'g1', 'in0'),
      w('w2', 'rr1', 'g1', 'in1'),
      w('w3', 'g1', 'ch_out_y', 'in0'),
    ],
    1, // Hint 1 revealed still allows 3 stars
  );
  assert.equal(res.passed, true);
  assert.equal(res.gateCount, 1);
  assert.equal(res.stars, 3);
});

test('disallowed gates and Hint 2 scoring rules work deterministically', () => {
  const ch = getChallengeById('ch_lv2_nand_not')!;
  const initial = createInitialChallengeCircuit(ch);

  // Using NOT instead of NAND fails with violation
  const bad = gradeChallengeCircuit(
    ch,
    [...initial.nodes, { id: 'g1', type: 'NOT', x: 300, y: 180 }],
    [w('w1', 'ch_in_a', 'g1', 'in0'), w('w2', 'g1', 'ch_out_y', 'in0')],
    0,
  );
  assert.equal(bad.passed, false);
  assert.deepEqual(bad.violationGates, ['NOT']);

  // Passing with Hint 2 revealed caps at 2 stars
  const withHint2 = gradeChallengeCircuit(
    ch,
    [...initial.nodes, { id: 'g1', type: 'NAND', x: 300, y: 180 }],
    [
      w('w1', 'ch_in_a', 'g1', 'in0'),
      w('w2', 'ch_in_a', 'g1', 'in1'),
      w('w3', 'g1', 'ch_out_y', 'in0'),
    ],
    2,
  );
  assert.equal(withHint2.passed, true);
  assert.equal(withHint2.stars, 2);
});

test('mergeChallengeProgressMaps preserves cleared status, max stars, min gate count, and newest draft', () => {
  const ch = getChallengeById('ch_lv1_and')!;
  const init = createInitialChallengeCircuit(ch);

  const localMap: ChallengeProgressMap = {
    ch_lv1_and: {
      challengeId: 'ch_lv1_and',
      status: 'cleared',
      bestStars: 3,
      bestGateCount: 1,
      hintsRevealed: 0,
      draftNodes: init.nodes,
      draftWires: [],
      clearedAt: 1000,
      updatedAt: 2000,
    },
  };

  const cloudMap: ChallengeProgressMap = {
    ch_lv1_and: {
      challengeId: 'ch_lv1_and',
      status: 'in_progress',
      bestStars: 1,
      bestGateCount: 2,
      hintsRevealed: 1,
      draftNodes: [...init.nodes, { id: 'g_new', type: 'AND', x: 300, y: 180 }],
      draftWires: [],
      clearedAt: null,
      updatedAt: 5000,
    },
  };

  const merged = mergeChallengeProgressMaps(localMap, cloudMap);
  const rec = merged.ch_lv1_and;
  assert.equal(rec.status, 'cleared');
  assert.equal(rec.bestStars, 3);
  assert.equal(rec.bestGateCount, 1);
  assert.equal(rec.clearedAt, 1000);
  assert.equal(rec.draftNodes.length, init.nodes.length + 1);

  const summary = summarizeChallengeProgress(merged);
  assert.equal(summary.clearedCount, 1);
  assert.equal(summary.earnedStars, 3);
  assert.equal(summary.totalCount, 24);
  assert.equal(summary.maxStars, 72);
});
