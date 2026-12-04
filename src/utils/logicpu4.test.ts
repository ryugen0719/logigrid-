import test from 'node:test';
import assert from 'node:assert/strict';
import type { CircuitNode, CircuitWire, SequentialStateMap } from '../types/circuit';
import {
  CPU_ROM_PRESETS,
  disassembleCpuInstruction,
  evaluateAlu4,
  evaluateDec24,
  GATE_DEFINITIONS,
  getNodeDefinition,
  GRID_SIZE,
} from './gates';
import { createLogiCpu4Circuit } from './masterpieceCpu';
import { simulateCircuit } from './simulation';

function readReg4(
  portValues: Record<string, Record<string, 0 | 1>>,
  nodeId: string,
): number {
  const p = portValues[nodeId] ?? {};
  return (
    ((p['q3'] ?? 0) << 3) |
    ((p['q2'] ?? 0) << 2) |
    ((p['q1'] ?? 0) << 1) |
    (p['q0'] ?? 0)
  );
}

test('ALU4 evaluates ADD, SUB, XOR, AND with accurate carry and zero flags', () => {
  // 5 + 8 = 13 (0xD), cout=0, zero=0
  const add1 = evaluateAlu4(0, 1, 0, 1, 1, 0, 0, 0, 0, 0);
  assert.equal(add1.opName, 'ADD');
  assert.equal(add1.value, 13);
  assert.equal(add1.cout, 0);
  assert.equal(add1.zero, 0);

  // 13 + 8 = 21 -> 5, cout=1, zero=0
  const add2 = evaluateAlu4(1, 1, 0, 1, 1, 0, 0, 0, 0, 0);
  assert.equal(add2.value, 5);
  assert.equal(add2.cout, 1);
  assert.equal(add2.zero, 0);

  // 3 - 3 = 0, cout=0 (no borrow), zero=1
  const subZero = evaluateAlu4(0, 0, 1, 1, 0, 0, 1, 1, 0, 1);
  assert.equal(subZero.opName, 'SUB');
  assert.equal(subZero.value, 0);
  assert.equal(subZero.cout, 0);
  assert.equal(subZero.zero, 1);

  // 0xA XOR 0x5 = 0xF
  const xorRes = evaluateAlu4(1, 0, 1, 0, 0, 1, 0, 1, 1, 0);
  assert.equal(xorRes.opName, 'XOR');
  assert.equal(xorRes.value, 0x0f);
  assert.equal(xorRes.zero, 0);

  // 0xF AND 0x6 = 0x6
  const andRes = evaluateAlu4(1, 1, 1, 1, 0, 1, 1, 0, 1, 1);
  assert.equal(andRes.opName, 'AND');
  assert.equal(andRes.value, 0x06);
  assert.equal(andRes.zero, 0);
});

test('DEC24 activates exactly one output line for each 2-bit input', () => {
  for (let n = 0; n < 4; n += 1) {
    const res = evaluateDec24(((n >> 1) & 1) as 0 | 1, (n & 1) as 0 | 1);
    assert.equal(res.selected, n);
    assert.deepEqual(
      [res.out0, res.out1, res.out2, res.out3],
      [0, 1, 2, 3].map((i) => (i === n ? 1 : 0)),
    );
  }
});

test('REG4 respects WE, rising CLK edge, and async RST in simulation', () => {
  const nodes: CircuitNode[] = [
    { id: 'd3', type: 'INPUT', x: 0, y: 0, value: 1 },
    { id: 'd2', type: 'INPUT', x: 0, y: 0, value: 0 },
    { id: 'd1', type: 'INPUT', x: 0, y: 0, value: 1 },
    { id: 'd0', type: 'INPUT', x: 0, y: 0, value: 0 },
    { id: 'we', type: 'INPUT', x: 0, y: 0, value: 0 },
    { id: 'clk', type: 'CLOCK', x: 0, y: 0 },
    { id: 'rst', type: 'INPUT', x: 0, y: 0, value: 0 },
    { id: 'reg', type: 'REG4', x: 200, y: 0 },
  ];
  const wires: CircuitWire[] = [
    { id: 'w1', fromNodeId: 'd3', fromPortId: 'out0', toNodeId: 'reg', toPortId: 'd3' },
    { id: 'w2', fromNodeId: 'd2', fromPortId: 'out0', toNodeId: 'reg', toPortId: 'd2' },
    { id: 'w3', fromNodeId: 'd1', fromPortId: 'out0', toNodeId: 'reg', toPortId: 'd1' },
    { id: 'w4', fromNodeId: 'd0', fromPortId: 'out0', toNodeId: 'reg', toPortId: 'd0' },
    { id: 'w5', fromNodeId: 'we', fromPortId: 'out0', toNodeId: 'reg', toPortId: 'we' },
    { id: 'w6', fromNodeId: 'clk', fromPortId: 'out0', toNodeId: 'reg', toPortId: 'clk' },
    { id: 'w7', fromNodeId: 'rst', fromPortId: 'out0', toNodeId: 'reg', toPortId: 'rst' },
  ];

  // Clock rising with WE=0 -> should hold 0
  let seq: SequentialStateMap = {};
  let res = simulateCircuit(nodes, wires, {}, 0, { clockLevel: 0, previousSequentialStates: seq });
  seq = res.sequentialStates;
  res = simulateCircuit(nodes, wires, res.nodeValues, 0, { clockLevel: 1, previousSequentialStates: seq });
  seq = res.sequentialStates;
  assert.equal(readReg4(res.portValues, 'reg'), 0);

  // Clock falls, enable WE=1, clock rises -> should latch 0xA (1010)
  res = simulateCircuit(nodes, wires, res.nodeValues, 0, { clockLevel: 0, previousSequentialStates: seq });
  seq = res.sequentialStates;
  nodes[4].value = 1;
  res = simulateCircuit(nodes, wires, res.nodeValues, 0, { clockLevel: 1, previousSequentialStates: seq });
  seq = res.sequentialStates;
  assert.equal(readReg4(res.portValues, 'reg'), 0x0a);

  // Assert async RST=1 -> immediately clears to 0
  nodes[6].value = 1;
  res = simulateCircuit(nodes, wires, res.nodeValues, 0, { clockLevel: 1, previousSequentialStates: seq });
  assert.equal(readReg4(res.portValues, 'reg'), 0);
});

test('LogiCPU-4 layout obeys strict 20px grid alignment with zero overlapping nodes', () => {
  const cpu = createLogiCpu4Circuit(1000);
  for (const node of cpu.nodes) {
    assert.equal(node.x % GRID_SIZE, 0, `${node.id}.x must align to 20px grid`);
    assert.equal(node.y % GRID_SIZE, 0, `${node.id}.y must align to 20px grid`);
  }

  for (let i = 0; i < cpu.nodes.length; i += 1) {
    const a = cpu.nodes[i];
    const da = getNodeDefinition(a);
    for (let j = i + 1; j < cpu.nodes.length; j += 1) {
      const b = cpu.nodes[j];
      const db = getNodeDefinition(b);
      const overlaps =
        a.x < b.x + db.width &&
        a.x + da.width > b.x &&
        a.y < b.y + db.height &&
        a.y + da.height > b.y;
      assert.equal(overlaps, false, `Nodes ${a.id} and ${b.id} must not overlap`);
    }
  }

  // Verify all 5 new hardware gate definitions are also strict 20px multiples
  for (const type of ['LEDMATRIX', 'REG4', 'ROM16', 'ALU4', 'DEC24'] as const) {
    const def = GATE_DEFINITIONS[type];
    assert.equal(def.width % GRID_SIZE, 0);
    assert.equal(def.height % GRID_SIZE, 0);
    for (const p of def.ports) {
      assert.equal(p.dx % GRID_SIZE, 0);
      assert.equal(p.dy % GRID_SIZE, 0);
    }
  }
});

test('LogiCPU-4 executes Fibonacci, Carry overflow, Countdown loop, and conditional JZ branch end-to-end', () => {
  const cpu = createLogiCpu4Circuit(1000);
  let seq: SequentialStateMap = {};
  let prevVals: Record<string, 0 | 1> = {};

  const stepCycle = () => {
    const low = simulateCircuit(cpu.nodes, cpu.wires, prevVals, 0, {
      clockLevel: 0,
      previousSequentialStates: seq,
    });
    assert.equal(low.hasCycle, false, 'CPU must never have combinational oscillation on CLK=0');
    const high = simulateCircuit(cpu.nodes, cpu.wires, low.nodeValues, 0, {
      clockLevel: 1,
      previousSequentialStates: low.sequentialStates,
    });
    assert.equal(high.hasCycle, false, 'CPU must never have combinational oscillation on CLK=1');
    seq = high.sequentialStates;
    prevVals = high.nodeValues;
    return high;
  };

  // Cycle 1: LDI A, 1 -> A=1, B=0, PC=1
  let s = stepCycle();
  assert.equal(readReg4(s.portValues, 'cpu_pc'), 1);
  assert.equal(readReg4(s.portValues, 'cpu_reg_a'), 1);
  assert.equal(readReg4(s.portValues, 'cpu_reg_b'), 0);

  // Cycle 2: LDI B, 1 -> A=1, B=1, PC=2
  s = stepCycle();
  assert.equal(readReg4(s.portValues, 'cpu_pc'), 2);
  assert.equal(readReg4(s.portValues, 'cpu_reg_a'), 1);
  assert.equal(readReg4(s.portValues, 'cpu_reg_b'), 1);

  // Cycle 3: ADD A, B -> A=2, B=1, PC=3
  s = stepCycle();
  assert.equal(readReg4(s.portValues, 'cpu_reg_a'), 2);

  // Cycle 4: ADD B, A -> A=2, B=3, PC=4
  s = stepCycle();
  assert.equal(readReg4(s.portValues, 'cpu_reg_b'), 3);

  // Cycle 5: ADD A, B -> A=5, B=3, PC=5
  s = stepCycle();
  assert.equal(readReg4(s.portValues, 'cpu_reg_a'), 5);

  // Cycle 6: ADD B, A -> A=5, B=8, PC=6
  s = stepCycle();
  assert.equal(readReg4(s.portValues, 'cpu_reg_b'), 8);

  // Cycle 7: ADD A, B -> A=13 (0xD), B=8, PC=7
  s = stepCycle();
  assert.equal(readReg4(s.portValues, 'cpu_reg_a'), 13);
  assert.equal(s.nodeValues['cpu_flag_c'], 0);

  // Cycle 8: ADD B, A -> B=(13+8)%16=5, CARRY=1, PC=8
  s = stepCycle();
  assert.equal(readReg4(s.portValues, 'cpu_reg_b'), 5);
  assert.equal(s.nodeValues['cpu_flag_c'], 1);

  // Cycle 9: LDI A, 12 (0xC) -> A=12, PC=9
  s = stepCycle();
  assert.equal(readReg4(s.portValues, 'cpu_reg_a'), 12);

  // Cycle 10: LDI B, 3 -> B=3, PC=0xA
  s = stepCycle();
  assert.equal(readReg4(s.portValues, 'cpu_reg_b'), 3);
  assert.equal(readReg4(s.portValues, 'cpu_pc'), 0x0a);

  // Countdown loop: 12 -> 9 -> 6 -> 3 -> 0 (Z=1) then JZ 0x0 jumps back to PC=0!
  // Pass 1: SUB (A=9, Z=0) -> JZ not taken (PC=0xC) -> JMP 0xA (PC=0xA)
  s = stepCycle();
  assert.equal(readReg4(s.portValues, 'cpu_reg_a'), 9);
  assert.equal(s.nodeValues['cpu_flag_z'], 0);
  s = stepCycle();
  assert.equal(readReg4(s.portValues, 'cpu_pc'), 0x0c);
  s = stepCycle();
  assert.equal(readReg4(s.portValues, 'cpu_pc'), 0x0a);

  // Pass 2: A=6
  s = stepCycle();
  assert.equal(readReg4(s.portValues, 'cpu_reg_a'), 6);
  stepCycle();
  stepCycle();

  // Pass 3: A=3
  s = stepCycle();
  assert.equal(readReg4(s.portValues, 'cpu_reg_a'), 3);
  stepCycle();
  stepCycle();

  // Pass 4: A=0, Z=1! Next cycle at PC=0xB executes JZ 0x0 -> PC jumps cleanly back to 0!
  s = stepCycle();
  assert.equal(readReg4(s.portValues, 'cpu_reg_a'), 0);
  assert.equal(s.nodeValues['cpu_flag_z'], 1);
  assert.equal(readReg4(s.portValues, 'cpu_pc'), 0x0b);

  s = stepCycle();
  assert.equal(readReg4(s.portValues, 'cpu_pc'), 0x00, 'JZ 0x0 must branch back to address 0 when Z=1');

  // Verify HALT switch freezes CPU state
  const haltNode = cpu.nodes.find((n) => n.id === 'cpu_halt')!;
  haltNode.value = 1;
  s = stepCycle();
  assert.equal(readReg4(s.portValues, 'cpu_pc'), 0x00);
  assert.equal(readReg4(s.portValues, 'cpu_reg_a'), 0);

  // Verify RESET switch clears registers and flags immediately
  haltNode.value = 0;
  s = stepCycle(); // executes LDI A, 1 -> A=1, PC=1
  assert.equal(readReg4(s.portValues, 'cpu_reg_a'), 1);
  const rstNode = cpu.nodes.find((n) => n.id === 'cpu_rst')!;
  rstNode.value = 1;
  s = stepCycle();
  assert.equal(readReg4(s.portValues, 'cpu_pc'), 0);
  assert.equal(readReg4(s.portValues, 'cpu_reg_a'), 0);
  assert.equal(readReg4(s.portValues, 'cpu_reg_b'), 0);
  assert.equal(s.nodeValues['cpu_flag_z'], 0);
});

test('LogiCPU-4 executes alternative ROM preset (Powers of Two) and disassembles opcodes cleanly', () => {
  assert.equal(disassembleCpuInstruction(0x01), 'LDI A,1');
  assert.equal(disassembleCpuInstruction(0x20), 'ADD A,B');
  assert.equal(disassembleCpuInstruction(0x60), 'XOR A,B');
  assert.equal(disassembleCpuInstruction(0x70), 'AND A,B');
  assert.equal(disassembleCpuInstruction(0xc0), 'JZ 0');

  const cpu = createLogiCpu4Circuit(1000);
  const romNode = cpu.nodes.find((n) => n.id === 'cpu_rom')!;
  const powersPreset = CPU_ROM_PRESETS.find((p) => p.id === 'powers_of_two')!;
  romNode.romData = [...powersPreset.data];

  let seq: SequentialStateMap = {};
  let prevVals: Record<string, 0 | 1> = {};
  const step = () => {
    const low = simulateCircuit(cpu.nodes, cpu.wires, prevVals, 0, {
      clockLevel: 0,
      previousSequentialStates: seq,
    });
    const high = simulateCircuit(cpu.nodes, cpu.wires, low.nodeValues, 0, {
      clockLevel: 1,
      previousSequentialStates: low.sequentialStates,
    });
    seq = high.sequentialStates;
    prevVals = high.nodeValues;
    return high;
  };

  // Preset: LDI A,1; LDI B,1; ADD A,B (A=2); LDI B,2; ADD A,B (A=4); LDI B,4; ADD A,B (A=8); LDI B,8; ADD A,B (A=0, C=1, Z=1); JZ 0
  let s = step(); // A=1
  assert.equal(readReg4(s.portValues, 'cpu_reg_a'), 1);
  step(); // B=1
  s = step(); // A=2
  assert.equal(readReg4(s.portValues, 'cpu_reg_a'), 2);
  step(); // B=2
  s = step(); // A=4
  assert.equal(readReg4(s.portValues, 'cpu_reg_a'), 4);
  step(); // B=4
  s = step(); // A=8
  assert.equal(readReg4(s.portValues, 'cpu_reg_a'), 8);
  step(); // B=8
  s = step(); // A=0, C=1, Z=1
  assert.equal(readReg4(s.portValues, 'cpu_reg_a'), 0);
  assert.equal(s.nodeValues['cpu_flag_c'], 1);
  assert.equal(s.nodeValues['cpu_flag_z'], 1);
  s = step(); // JZ 0 -> PC=0
  assert.equal(readReg4(s.portValues, 'cpu_pc'), 0);
});
