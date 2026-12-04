import type {
  CircuitDocument,
  CircuitGroup,
  CircuitNode,
  CircuitWire,
  CustomBlockData,
} from '../types/circuit';
import { DEFAULT_ROM16_DATA } from './gates';

/**
 * Custom IC #1: 4-bit Incrementer (PC + 1) built from 4 real 1-bit Full Adders
 * and an internal constant-HIGH inverter (NOT(0)=1) feeding Bit 0's carry-in.
 */
function buildInc4CustomBlock(): CustomBlockData {
  const nodes: CircuitNode[] = [
    { id: 'inc_one', type: 'NOT', x: -240, y: 200, label: 'CONST 1' },
    { id: 'inc_fa3', type: 'ADDER', x: 20, y: -220, label: 'ADD B3' },
    { id: 'inc_fa2', type: 'ADDER', x: 20, y: -80, label: 'ADD B2' },
    { id: 'inc_fa1', type: 'ADDER', x: 20, y: 60, label: 'ADD B1' },
    { id: 'inc_fa0', type: 'ADDER', x: 20, y: 200, label: 'ADD B0' },
  ];

  const wires: CircuitWire[] = [
    { id: 'inc_w_cin0', fromNodeId: 'inc_one', fromPortId: 'out0', toNodeId: 'inc_fa0', toPortId: 'in2' },
    { id: 'inc_w_c01', fromNodeId: 'inc_fa0', fromPortId: 'out1', toNodeId: 'inc_fa1', toPortId: 'in2' },
    { id: 'inc_w_c12', fromNodeId: 'inc_fa1', fromPortId: 'out1', toNodeId: 'inc_fa2', toPortId: 'in2' },
    { id: 'inc_w_c23', fromNodeId: 'inc_fa2', fromPortId: 'out1', toNodeId: 'inc_fa3', toPortId: 'in2' },
  ];

  return {
    title: 'INC4 (+1)',
    memo: '4bitインクリメンタ（全加算器×4で構成・PC+1を算出）',
    libraryId: 'builtin_cpu_inc4',
    nodes,
    wires,
    inputs: [
      { portId: 'in0', direction: 'in', label: 'A3', targetNodeId: 'inc_fa3', targetPortId: 'in0' },
      { portId: 'in1', direction: 'in', label: 'A2', targetNodeId: 'inc_fa2', targetPortId: 'in0' },
      { portId: 'in2', direction: 'in', label: 'A1', targetNodeId: 'inc_fa1', targetPortId: 'in0' },
      { portId: 'in3', direction: 'in', label: 'A0', targetNodeId: 'inc_fa0', targetPortId: 'in0' },
    ],
    outputs: [
      { portId: 'out0', direction: 'out', label: 'S3', targetNodeId: 'inc_fa3', targetPortId: 'out0' },
      { portId: 'out1', direction: 'out', label: 'S2', targetNodeId: 'inc_fa2', targetPortId: 'out0' },
      { portId: 'out2', direction: 'out', label: 'S1', targetNodeId: 'inc_fa1', targetPortId: 'out0' },
      { portId: 'out3', direction: 'out', label: 'S0', targetNodeId: 'inc_fa0', targetPortId: 'out0' },
    ],
  };
}

/**
 * Custom IC #2: 4-bit 2:1 Bus Multiplexer built from 4 real 2:1 MUXes.
 * Reused twice in LogiCPU-4 (Next-PC branch mux and Register write-back data mux).
 */
function buildMux4CustomBlock(title = 'MUX4×2'): CustomBlockData {
  const nodes: CircuitNode[] = [
    { id: 'm4_3', type: 'MUX2', x: -60, y: -220, label: 'MUX B3' },
    { id: 'm4_2', type: 'MUX2', x: -60, y: -80, label: 'MUX B2' },
    { id: 'm4_1', type: 'MUX2', x: -60, y: 60, label: 'MUX B1' },
    { id: 'm4_0', type: 'MUX2', x: -60, y: 200, label: 'MUX B0' },
  ];

  return {
    title,
    memo: '4bitバス切替セレクタ（MUX2×4で構成・S=0でA、S=1でBを出力）',
    libraryId: 'builtin_cpu_mux4',
    nodes,
    wires: [],
    inputs: [
      { portId: 'in0', direction: 'in', label: 'A3', targetNodeId: 'm4_3', targetPortId: 'in0' },
      { portId: 'in1', direction: 'in', label: 'A2', targetNodeId: 'm4_2', targetPortId: 'in0' },
      { portId: 'in2', direction: 'in', label: 'A1', targetNodeId: 'm4_1', targetPortId: 'in0' },
      { portId: 'in3', direction: 'in', label: 'A0', targetNodeId: 'm4_0', targetPortId: 'in0' },
      { portId: 'in4', direction: 'in', label: 'B3', targetNodeId: 'm4_3', targetPortId: 'in1' },
      { portId: 'in5', direction: 'in', label: 'B2', targetNodeId: 'm4_2', targetPortId: 'in1' },
      { portId: 'in6', direction: 'in', label: 'B1', targetNodeId: 'm4_1', targetPortId: 'in1' },
      { portId: 'in7', direction: 'in', label: 'B0', targetNodeId: 'm4_0', targetPortId: 'in1' },
      {
        portId: 'in8',
        direction: 'in',
        label: 'SEL',
        targetNodeId: 'm4_3',
        targetPortId: 'in2',
        extraTargets: [
          { nodeId: 'm4_2', portId: 'in2' },
          { nodeId: 'm4_1', portId: 'in2' },
          { nodeId: 'm4_0', portId: 'in2' },
        ],
      },
    ],
    outputs: [
      { portId: 'out0', direction: 'out', label: 'Y3', targetNodeId: 'm4_3', targetPortId: 'out0' },
      { portId: 'out1', direction: 'out', label: 'Y2', targetNodeId: 'm4_2', targetPortId: 'out0' },
      { portId: 'out2', direction: 'out', label: 'Y1', targetNodeId: 'm4_1', targetPortId: 'out0' },
      { portId: 'out3', direction: 'out', label: 'Y0', targetNodeId: 'm4_0', targetPortId: 'out0' },
    ],
  };
}

/**
 * Masterpiece Starter Circuit: LogiCPU-4
 * A genuine stored-program 4-bit RISC microcomputer featuring:
 * - 16×8-bit editable Program ROM (default: Fibonacci 1→1→2→3→5→8→D + Countdown Loop + JZ Branch)
 * - Program Counter (REG4) + Custom IC INC4 (+1) + Custom IC MUX4×2 (Branch/Jump selector)
 * - 16-gate combinational Instruction Decoder (zero magic!)
 * - 4-bit ALU (ADD / SUB / XOR / AND) + Dual 4-bit Registers (REG A, REG B) + C & Z Flag Flip-Flops
 * - Live Monitor Panel: 3× 7-Segment Displays (PC, REG A, REG B), 4×4 LED Dot-Matrix Scope, & Status LEDs
 * Every coordinate is an exact multiple of 20px for crisp grid alignment.
 */
export function createLogiCpu4Circuit(updatedAt: number): CircuitDocument {
  const nodes: CircuitNode[] = [
    // =========================================================================
    // Zone 1: Clock & Program Counter (x: 60..600)
    // =========================================================================
    { id: 'cpu_clk', type: 'CLOCK', x: 60, y: 100, label: 'CPU CLK' },
    { id: 'cpu_halt', type: 'INPUT', x: 60, y: 220, label: 'HALT', value: 0 },
    { id: 'cpu_rst', type: 'INPUT', x: 60, y: 360, label: 'RESET', value: 0 },
    { id: 'cpu_not_halt', type: 'NOT', x: 220, y: 220, label: 'RUN' },
    { id: 'cpu_clk_gate', type: 'AND', x: 380, y: 120, label: 'GATED CLK' },
    {
      id: 'cpu_pc_mux',
      type: 'CUSTOM',
      x: 220,
      y: 360,
      custom: buildMux4CustomBlock('PC MUX4'),
    },
    { id: 'cpu_pc', type: 'REG4', x: 440, y: 240, label: 'PC' },
    {
      id: 'cpu_inc4',
      type: 'CUSTOM',
      x: 440,
      y: 460,
      custom: buildInc4CustomBlock(),
    },

    // =========================================================================
    // Zone 2: 16x8-bit Program ROM & PC Hex Display (x: 720..880)
    // =========================================================================
    {
      id: 'cpu_rom',
      type: 'ROM16',
      x: 720,
      y: 220,
      label: 'PROG ROM',
      romData: [...DEFAULT_ROM16_DATA],
    },
    { id: 'cpu_hex_pc', type: 'HEX7SEG', x: 740, y: 460, label: 'PC ADDR' },

    // =========================================================================
    // Zone 3: Combinational Instruction Decoder (x: 1000..1520)
    // =========================================================================
    // Stage 1 (x = 1000)
    { id: 'dec_is_exec', type: 'NOT', x: 1000, y: 100, label: 'EXEC' },
    { id: 'dec_is_ldi', type: 'NOR', x: 1000, y: 220, label: 'IS LDI' },
    { id: 'dec_not_d6d5', type: 'NAND', x: 1000, y: 340, label: '¬(6∧5)' },
    { id: 'dec_alu_op1', type: 'AND', x: 1000, y: 460, label: 'ALU OP1' },
    { id: 'dec_not_d5', type: 'NOT', x: 1000, y: 580, label: '¬D5' },
    { id: 'dec_not_d6', type: 'NOT', x: 1000, y: 740, label: 'UNCOND' },

    // Stage 2 (x = 1200)
    { id: 'dec_not_dest_b', type: 'NOT', x: 1200, y: 100, label: 'DEST A' },
    { id: 'dec_not_ldi', type: 'NOT', x: 1200, y: 220, label: 'IS ALU' },
    { id: 'dec_dest_b', type: 'AND', x: 1200, y: 340, label: 'DEST B' },
    { id: 'dec_op0_or', type: 'OR', x: 1200, y: 580, label: 'OP0 OR' },
    { id: 'dec_jmp_cond', type: 'OR', x: 1200, y: 740, label: 'BR COND' },

    // Stage 3 (x = 1400)
    { id: 'dec_we_a', type: 'AND', x: 1400, y: 100, label: 'WE_A' },
    { id: 'dec_flag_we', type: 'AND', x: 1400, y: 220, label: 'FLAG WE' },
    { id: 'dec_we_b', type: 'AND', x: 1400, y: 340, label: 'WE_B' },
    { id: 'dec_alu_op0', type: 'AND', x: 1400, y: 580, label: 'ALU OP0' },
    { id: 'dec_jmp_en', type: 'AND', x: 1400, y: 740, label: 'JMP EN' },

    // =========================================================================
    // Zone 4: Datapath — Write-back MUX, 4-bit ALU, Registers A/B & Flags (x: 1660..2220)
    // =========================================================================
    {
      id: 'cpu_data_mux',
      type: 'CUSTOM',
      x: 1660,
      y: 120,
      custom: buildMux4CustomBlock('DATA MUX4'),
    },
    { id: 'cpu_alu', type: 'ALU4', x: 1660, y: 420, label: '4bit ALU' },
    { id: 'cpu_reg_a', type: 'REG4', x: 1900, y: 100, label: 'REG A' },
    { id: 'cpu_reg_b', type: 'REG4', x: 1900, y: 320, label: 'REG B' },
    { id: 'cpu_mux_c', type: 'MUX2', x: 1900, y: 540, label: 'C HOLD' },
    { id: 'cpu_mux_z', type: 'MUX2', x: 1900, y: 700, label: 'Z HOLD' },
    { id: 'cpu_flag_c', type: 'DFF', x: 2080, y: 540, label: 'FLAG C' },
    { id: 'cpu_flag_z', type: 'DFF', x: 2080, y: 700, label: 'FLAG Z' },

    // =========================================================================
    // Zone 5: Live Output & Scope Panel (x: 2340..2680)
    // =========================================================================
    { id: 'cpu_hex_a', type: 'HEX7SEG', x: 2340, y: 100, label: 'REG A' },
    { id: 'cpu_hex_b', type: 'HEX7SEG', x: 2340, y: 260, label: 'REG B' },
    { id: 'cpu_row_dec', type: 'DEC24', x: 2340, y: 420, label: 'ROW DEC' },
    { id: 'cpu_led_c', type: 'OUTPUT', x: 2340, y: 580, label: 'CARRY' },
    { id: 'cpu_led_z', type: 'OUTPUT', x: 2340, y: 680, label: 'ZERO' },
    { id: 'cpu_led_jmp', type: 'OUTPUT', x: 2340, y: 780, label: 'JUMP' },
    { id: 'cpu_matrix', type: 'LEDMATRIX', x: 2520, y: 340, label: 'CPU SCOPE' },
  ];

  let wireSeq = 0;
  const w = (
    fromNodeId: string,
    fromPortId: string,
    toNodeId: string,
    toPortId: string,
  ): CircuitWire => {
    wireSeq += 1;
    return {
      id: `cpu_w${wireSeq}`,
      fromNodeId,
      fromPortId,
      toNodeId,
      toPortId,
    };
  };

  const wires: CircuitWire[] = [
    // --- Clock gating (CPU_CLK = CLK && !HALT) ---
    w('cpu_halt', 'out0', 'cpu_not_halt', 'in0'),
    w('cpu_clk', 'out0', 'cpu_clk_gate', 'in0'),
    w('cpu_not_halt', 'out0', 'cpu_clk_gate', 'in1'),

    // --- Clock & Reset distribution to PC, REG A, REG B, FLAG C, FLAG Z ---
    w('cpu_clk_gate', 'out0', 'cpu_pc', 'clk'),
    w('cpu_clk_gate', 'out0', 'cpu_reg_a', 'clk'),
    w('cpu_clk_gate', 'out0', 'cpu_reg_b', 'clk'),
    w('cpu_clk_gate', 'out0', 'cpu_flag_c', 'in1'),
    w('cpu_clk_gate', 'out0', 'cpu_flag_z', 'in1'),

    w('cpu_rst', 'out0', 'cpu_pc', 'rst'),
    w('cpu_rst', 'out0', 'cpu_reg_a', 'rst'),
    w('cpu_rst', 'out0', 'cpu_reg_b', 'rst'),
    w('cpu_rst', 'out0', 'cpu_flag_c', 'in2'),
    w('cpu_rst', 'out0', 'cpu_flag_z', 'in2'),

    // --- PC -> INC4 (+1), PC -> ROM16, PC -> PC 7SEG, PC[1:0] -> ROW DEC ---
    w('cpu_pc', 'q3', 'cpu_inc4', 'in0'),
    w('cpu_pc', 'q2', 'cpu_inc4', 'in1'),
    w('cpu_pc', 'q1', 'cpu_inc4', 'in2'),
    w('cpu_pc', 'q0', 'cpu_inc4', 'in3'),

    w('cpu_pc', 'q3', 'cpu_rom', 'a3'),
    w('cpu_pc', 'q2', 'cpu_rom', 'a2'),
    w('cpu_pc', 'q1', 'cpu_rom', 'a1'),
    w('cpu_pc', 'q0', 'cpu_rom', 'a0'),

    w('cpu_pc', 'q3', 'cpu_hex_pc', 'in3'),
    w('cpu_pc', 'q2', 'cpu_hex_pc', 'in2'),
    w('cpu_pc', 'q1', 'cpu_hex_pc', 'in1'),
    w('cpu_pc', 'q0', 'cpu_hex_pc', 'in0'),

    w('cpu_pc', 'q1', 'cpu_row_dec', 'in1'),
    w('cpu_pc', 'q0', 'cpu_row_dec', 'in0'),

    // --- PC MUX4 (A = PC+1 from INC4, B = IMM from ROM D3..D0, SEL = JMP_EN) -> PC ---
    w('cpu_inc4', 'out0', 'cpu_pc_mux', 'in0'),
    w('cpu_inc4', 'out1', 'cpu_pc_mux', 'in1'),
    w('cpu_inc4', 'out2', 'cpu_pc_mux', 'in2'),
    w('cpu_inc4', 'out3', 'cpu_pc_mux', 'in3'),

    w('cpu_rom', 'd3', 'cpu_pc_mux', 'in4'),
    w('cpu_rom', 'd2', 'cpu_pc_mux', 'in5'),
    w('cpu_rom', 'd1', 'cpu_pc_mux', 'in6'),
    w('cpu_rom', 'd0', 'cpu_pc_mux', 'in7'),

    w('dec_jmp_en', 'out0', 'cpu_pc_mux', 'in8'),

    w('cpu_pc_mux', 'out0', 'cpu_pc', 'd3'),
    w('cpu_pc_mux', 'out1', 'cpu_pc', 'd2'),
    w('cpu_pc_mux', 'out2', 'cpu_pc', 'd1'),
    w('cpu_pc_mux', 'out3', 'cpu_pc', 'd0'),

    // --- Instruction Decoder (ROM D7..D4 -> Control Signals) ---
    // IS_EXEC = NOT(D7)
    w('cpu_rom', 'd7', 'dec_is_exec', 'in0'),
    // IS_LDI = NOR(D6, D5)
    w('cpu_rom', 'd6', 'dec_is_ldi', 'in0'),
    w('cpu_rom', 'd5', 'dec_is_ldi', 'in1'),
    // NOT_LDI = NOT(IS_LDI)
    w('dec_is_ldi', 'out0', 'dec_not_ldi', 'in0'),
    // FLAG_WE = AND(IS_EXEC, NOT_LDI)
    w('dec_is_exec', 'out0', 'dec_flag_we', 'in0'),
    w('dec_not_ldi', 'out0', 'dec_flag_we', 'in1'),
    // NOT_D6D5 = NAND(D6, D5)
    w('cpu_rom', 'd6', 'dec_not_d6d5', 'in0'),
    w('cpu_rom', 'd5', 'dec_not_d6d5', 'in1'),
    // DEST_B = AND(D4, NOT_D6D5)
    w('cpu_rom', 'd4', 'dec_dest_b', 'in0'),
    w('dec_not_d6d5', 'out0', 'dec_dest_b', 'in1'),
    // NOT_DEST_B = NOT(DEST_B)
    w('dec_dest_b', 'out0', 'dec_not_dest_b', 'in0'),
    // WE_A = AND(IS_EXEC, NOT_DEST_B)
    w('dec_is_exec', 'out0', 'dec_we_a', 'in0'),
    w('dec_not_dest_b', 'out0', 'dec_we_a', 'in1'),
    // WE_B = AND(IS_EXEC, DEST_B)
    w('dec_is_exec', 'out0', 'dec_we_b', 'in0'),
    w('dec_dest_b', 'out0', 'dec_we_b', 'in1'),
    // ALU_OP1 = AND(D6, D5)
    w('cpu_rom', 'd6', 'dec_alu_op1', 'in0'),
    w('cpu_rom', 'd5', 'dec_alu_op1', 'in1'),
    // NOT_D5 = NOT(D5); OP0_OR = OR(NOT_D5, D4); ALU_OP0 = AND(D6, OP0_OR)
    w('cpu_rom', 'd5', 'dec_not_d5', 'in0'),
    w('dec_not_d5', 'out0', 'dec_op0_or', 'in0'),
    w('cpu_rom', 'd4', 'dec_op0_or', 'in1'),
    w('cpu_rom', 'd6', 'dec_alu_op0', 'in0'),
    w('dec_op0_or', 'out0', 'dec_alu_op0', 'in1'),
    // NOT_D6 = NOT(D6); JMP_COND = OR(NOT_D6, FLAG_Z); JMP_EN = AND(D7, JMP_COND)
    w('cpu_rom', 'd6', 'dec_not_d6', 'in0'),
    w('dec_not_d6', 'out0', 'dec_jmp_cond', 'in0'),
    w('cpu_flag_z', 'out0', 'dec_jmp_cond', 'in1'),
    w('cpu_rom', 'd7', 'dec_jmp_en', 'in0'),
    w('dec_jmp_cond', 'out0', 'dec_jmp_en', 'in1'),

    // --- ALU4 Inputs (A = REG A, B = REG B, OP = ALU_OP1/OP0) ---
    w('cpu_reg_a', 'q3', 'cpu_alu', 'a3'),
    w('cpu_reg_a', 'q2', 'cpu_alu', 'a2'),
    w('cpu_reg_a', 'q1', 'cpu_alu', 'a1'),
    w('cpu_reg_a', 'q0', 'cpu_alu', 'a0'),

    w('cpu_reg_b', 'q3', 'cpu_alu', 'b3'),
    w('cpu_reg_b', 'q2', 'cpu_alu', 'b2'),
    w('cpu_reg_b', 'q1', 'cpu_alu', 'b1'),
    w('cpu_reg_b', 'q0', 'cpu_alu', 'b0'),

    w('dec_alu_op1', 'out0', 'cpu_alu', 'op1'),
    w('dec_alu_op0', 'out0', 'cpu_alu', 'op0'),

    // --- DATA MUX4 (A = ALU.Y, B = ROM IMM D3..D0, SEL = IS_LDI) -> REG A & REG B ---
    w('cpu_alu', 'y3', 'cpu_data_mux', 'in0'),
    w('cpu_alu', 'y2', 'cpu_data_mux', 'in1'),
    w('cpu_alu', 'y1', 'cpu_data_mux', 'in2'),
    w('cpu_alu', 'y0', 'cpu_data_mux', 'in3'),

    w('cpu_rom', 'd3', 'cpu_data_mux', 'in4'),
    w('cpu_rom', 'd2', 'cpu_data_mux', 'in5'),
    w('cpu_rom', 'd1', 'cpu_data_mux', 'in6'),
    w('cpu_rom', 'd0', 'cpu_data_mux', 'in7'),

    w('dec_is_ldi', 'out0', 'cpu_data_mux', 'in8'),

    // Write-back bus + Write-Enable to REG A & REG B
    w('cpu_data_mux', 'out0', 'cpu_reg_a', 'd3'),
    w('cpu_data_mux', 'out1', 'cpu_reg_a', 'd2'),
    w('cpu_data_mux', 'out2', 'cpu_reg_a', 'd1'),
    w('cpu_data_mux', 'out3', 'cpu_reg_a', 'd0'),
    w('dec_we_a', 'out0', 'cpu_reg_a', 'we'),

    w('cpu_data_mux', 'out0', 'cpu_reg_b', 'd3'),
    w('cpu_data_mux', 'out1', 'cpu_reg_b', 'd2'),
    w('cpu_data_mux', 'out2', 'cpu_reg_b', 'd1'),
    w('cpu_data_mux', 'out3', 'cpu_reg_b', 'd0'),
    w('dec_we_b', 'out0', 'cpu_reg_b', 'we'),

    // --- Flag Hold/Latch MUX2 -> DFFs (C & Z updated only when FLAG_WE=1) ---
    w('cpu_flag_c', 'out0', 'cpu_mux_c', 'in0'),
    w('cpu_alu', 'cout', 'cpu_mux_c', 'in1'),
    w('dec_flag_we', 'out0', 'cpu_mux_c', 'in2'),
    w('cpu_mux_c', 'out0', 'cpu_flag_c', 'in0'),

    w('cpu_flag_z', 'out0', 'cpu_mux_z', 'in0'),
    w('cpu_alu', 'zero', 'cpu_mux_z', 'in1'),
    w('dec_flag_we', 'out0', 'cpu_mux_z', 'in2'),
    w('cpu_mux_z', 'out0', 'cpu_flag_z', 'in0'),

    // --- Output Monitor Panel (7-Seg A & B, 4x4 LED Matrix, Status LEDs) ---
    w('cpu_reg_a', 'q3', 'cpu_hex_a', 'in3'),
    w('cpu_reg_a', 'q2', 'cpu_hex_a', 'in2'),
    w('cpu_reg_a', 'q1', 'cpu_hex_a', 'in1'),
    w('cpu_reg_a', 'q0', 'cpu_hex_a', 'in0'),

    w('cpu_reg_b', 'q3', 'cpu_hex_b', 'in3'),
    w('cpu_reg_b', 'q2', 'cpu_hex_b', 'in2'),
    w('cpu_reg_b', 'q1', 'cpu_hex_b', 'in1'),
    w('cpu_reg_b', 'q0', 'cpu_hex_b', 'in0'),

    w('cpu_row_dec', 'out0', 'cpu_matrix', 'r0'),
    w('cpu_row_dec', 'out1', 'cpu_matrix', 'r1'),
    w('cpu_row_dec', 'out2', 'cpu_matrix', 'r2'),
    w('cpu_row_dec', 'out3', 'cpu_matrix', 'r3'),

    w('cpu_reg_a', 'q3', 'cpu_matrix', 'c0'),
    w('cpu_reg_a', 'q2', 'cpu_matrix', 'c1'),
    w('cpu_reg_a', 'q1', 'cpu_matrix', 'c2'),
    w('cpu_reg_a', 'q0', 'cpu_matrix', 'c3'),

    w('cpu_flag_c', 'out0', 'cpu_led_c', 'in0'),
    w('cpu_flag_z', 'out0', 'cpu_led_z', 'in0'),
    w('dec_jmp_en', 'out0', 'cpu_led_jmp', 'in0'),
  ];

  const groups: CircuitGroup[] = [
    {
      id: 'cpu_grp_pc',
      title: '① クロック＆プログラムカウンタ (PC)',
      memo: '再生/1ステップで命令を順次実行。カスタムIC「INC4」と「PC MUX4」はダブルクリックで中身を編集可能',
      x: 20,
      y: 20,
      width: 620,
      height: 600,
      color: 'sky',
    },
    {
      id: 'cpu_grp_rom',
      title: '② プログラムROM (16×8)',
      memo: 'クリック→編集からプログラム書換やプリセット切替が可能',
      x: 680,
      y: 20,
      width: 240,
      height: 600,
      color: 'violet',
    },
    {
      id: 'cpu_grp_dec',
      title: '③ 命令デコーダ (16ゲート)',
      memo: '8bit機械語 (D7〜D4) を解読し、WE_A・WE_B・ALU演算・条件分岐(JZ)を制御',
      x: 960,
      y: 20,
      width: 620,
      height: 860,
      color: 'amber',
    },
    {
      id: 'cpu_grp_dp',
      title: '④ 演算部 (ALU)・レジスタ＆フラグ',
      memo: '4bit ALU・レジスタA/B・桁上げ(C)/ゼロ(Z)フラグによる演算データパス',
      x: 1620,
      y: 20,
      width: 640,
      height: 860,
      color: 'sky',
    },
    {
      id: 'cpu_grp_out',
      title: '⑤ 出力・モニタパネル',
      memo: 'REG A/Bの16進表示、4×4ドットマトリクス、C/Z/JUMP LED',
      x: 2300,
      y: 20,
      width: 420,
      height: 860,
      color: 'emerald',
    },
  ];

  return {
    id: 'sample_logicpu4',
    name: 'LogiCPU-4：4bit マイクロコンピュータ (Fibonacci)',
    updatedAt,
    nodes,
    wires,
    groups,
  };
}
