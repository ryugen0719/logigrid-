import type {
  AppSettings,
  CircuitDocument,
  CircuitGroup,
  CircuitNode,
  CircuitSnapshot,
  CircuitWire,
  CustomBlockLibraryItem,
  TrashedCircuit,
} from '../types/circuit';
import {
  cloneNode,
  generateId,
  sanitizeCircuitDocument,
  sanitizeCircuitState,
  sanitizeCustomBlockLibraryItem,
} from './circuitOps';
import { createLogiCpu4Circuit } from './masterpieceCpu';

export const CIRCUITS_STORAGE_KEY = 'logigrid_circuits_v1';
export const CIRCUITS_BACKUP_KEY = 'logigrid_circuits_backup_v1';
export const DRAFT_STORAGE_KEY = 'logigrid_draft_v1';
export const TRASH_STORAGE_KEY = 'logigrid_trash_v1';
export const SNAPSHOTS_STORAGE_KEY = 'logigrid_snapshots_v1';
export const ACTIVE_ID_STORAGE_KEY = 'logigrid_active_circuit_id_v1';
export const OPENED_AT_STORAGE_KEY = 'logigrid_opened_at_v1';
export const MAIN_CIRCUIT_ID_STORAGE_KEY = 'logigrid_main_circuit_id_v1';
export const SETTINGS_STORAGE_KEY = 'logigrid_settings_v1';
export const CUSTOM_BLOCKS_STORAGE_KEY = 'logigrid_custom_blocks_v1';

const MAX_TRASH_ITEMS = 6;
const MAX_SNAPSHOTS_PER_CIRCUIT = 5;

const IDB_NAME = 'LogiGridDB';
const IDB_VERSION = 1;
const IDB_STORE = 'workspace';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface SaveWriteResult {
  ok: boolean;
  backupOk: boolean;
  quotaExceeded?: boolean;
  error?: string;
}

export interface ActiveDraft {
  circuitId: string;
  name: string;
  nodes: CircuitNode[];
  wires: CircuitWire[];
  groups?: CircuitGroup[];
  updatedAt: number;
}

export type SnapshotMap = Record<string, CircuitSnapshot[]>;

export const STUDIO_THEME_MIGRATION_KEY = 'logigrid_studio_theme_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  snapToGrid: true,
  animateSignals: true,
  showPortLabels: true,
  wireStyle: 'bezier',
  showMinimap: false,
  theme: 'light',
};

function getBrowserStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; code?: number };
  return (
    e.name === 'QuotaExceededError' ||
    e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    e.code === 22 ||
    e.code === 1014
  );
}

export function createStarterCircuits(): CircuitDocument[] {
  const now = Date.now();
  return [
    createLogiCpu4Circuit(now + 100),
    {
      id: 'sample_basic_gates',
      name: '基本ゲート体験 (AND・OR・NOT)',
      updatedAt: now,
      nodes: [
        // AND demo (all exact 20px multiples, 120x80 cards)
        { id: 'bg_a1', type: 'INPUT', x: 60, y: 80, label: 'A', value: 1 },
        { id: 'bg_b1', type: 'INPUT', x: 60, y: 180, label: 'B', value: 1 },
        { id: 'bg_and', type: 'AND', x: 260, y: 120, label: 'AND' },
        { id: 'bg_o1', type: 'OUTPUT', x: 460, y: 120, label: 'A∧B' },
        // OR demo
        { id: 'bg_a2', type: 'INPUT', x: 60, y: 340, label: 'C', value: 0 },
        { id: 'bg_b2', type: 'INPUT', x: 60, y: 440, label: 'D', value: 1 },
        { id: 'bg_or', type: 'OR', x: 260, y: 380, label: 'OR' },
        { id: 'bg_o2', type: 'OUTPUT', x: 460, y: 380, label: 'C∨D' },
        // NOT demo
        { id: 'bg_a3', type: 'INPUT', x: 680, y: 220, label: 'E', value: 0 },
        { id: 'bg_not', type: 'NOT', x: 860, y: 220, label: 'NOT' },
        { id: 'bg_o3', type: 'OUTPUT', x: 1040, y: 220, label: '¬E' },
      ],
      wires: [
        { id: 'bg_w1', fromNodeId: 'bg_a1', fromPortId: 'out0', toNodeId: 'bg_and', toPortId: 'in0' },
        { id: 'bg_w2', fromNodeId: 'bg_b1', fromPortId: 'out0', toNodeId: 'bg_and', toPortId: 'in1' },
        { id: 'bg_w3', fromNodeId: 'bg_and', fromPortId: 'out0', toNodeId: 'bg_o1', toPortId: 'in0' },
        { id: 'bg_w4', fromNodeId: 'bg_a2', fromPortId: 'out0', toNodeId: 'bg_or', toPortId: 'in0' },
        { id: 'bg_w5', fromNodeId: 'bg_b2', fromPortId: 'out0', toNodeId: 'bg_or', toPortId: 'in1' },
        { id: 'bg_w6', fromNodeId: 'bg_or', fromPortId: 'out0', toNodeId: 'bg_o2', toPortId: 'in0' },
        { id: 'bg_w7', fromNodeId: 'bg_a3', fromPortId: 'out0', toNodeId: 'bg_not', toPortId: 'in0' },
        { id: 'bg_w8', fromNodeId: 'bg_not', fromPortId: 'out0', toNodeId: 'bg_o3', toPortId: 'in0' },
      ],
      groups: [
        {
          id: 'bg_grp_and',
          title: 'AND (論理積)',
          memo: '両方が 1 のときだけ ON',
          x: 40,
          y: 20,
          width: 560,
          height: 260,
          color: 'sky',
        },
        {
          id: 'bg_grp_or',
          title: 'OR (論理和)',
          memo: 'どちらか一方が 1 で ON',
          x: 40,
          y: 280,
          width: 560,
          height: 260,
          color: 'emerald',
        },
        {
          id: 'bg_grp_not',
          title: 'NOT (反転)',
          memo: '0 と 1 を入れ替える',
          x: 660,
          y: 160,
          width: 520,
          height: 160,
          color: 'amber',
        },
      ],
    },
    {
      id: 'sample_half_adder',
      name: '半加算器 (Half Adder)',
      updatedAt: now - 300,
      nodes: [
        { id: 'ha_in_a', type: 'INPUT', x: 100, y: 120, label: 'A', value: 1 },
        { id: 'ha_in_b', type: 'INPUT', x: 100, y: 260, label: 'B', value: 1 },
        { id: 'ha_xor', type: 'XOR', x: 320, y: 120 },
        { id: 'ha_and', type: 'AND', x: 320, y: 260 },
        { id: 'ha_out_s', type: 'OUTPUT', x: 540, y: 120, label: 'SUM' },
        { id: 'ha_out_c', type: 'OUTPUT', x: 540, y: 260, label: 'CARRY' },
      ],
      wires: [
        { id: 'w1', fromNodeId: 'ha_in_a', fromPortId: 'out0', toNodeId: 'ha_xor', toPortId: 'in0' },
        { id: 'w2', fromNodeId: 'ha_in_b', fromPortId: 'out0', toNodeId: 'ha_xor', toPortId: 'in1' },
        { id: 'w3', fromNodeId: 'ha_in_a', fromPortId: 'out0', toNodeId: 'ha_and', toPortId: 'in0' },
        { id: 'w4', fromNodeId: 'ha_in_b', fromPortId: 'out0', toNodeId: 'ha_and', toPortId: 'in1' },
        { id: 'w5', fromNodeId: 'ha_xor', fromPortId: 'out0', toNodeId: 'ha_out_s', toPortId: 'in0' },
        { id: 'w6', fromNodeId: 'ha_and', fromPortId: 'out0', toNodeId: 'ha_out_c', toPortId: 'in0' },
      ],
    },
    {
      id: 'sample_full_adder',
      name: '全加算器 (基本ゲート構成)',
      updatedAt: now - 600,
      nodes: [
        { id: 'fa_a', type: 'INPUT', x: 60, y: 80, label: 'A', value: 1 },
        { id: 'fa_b', type: 'INPUT', x: 60, y: 180, label: 'B', value: 1 },
        { id: 'fa_cin', type: 'INPUT', x: 60, y: 300, label: 'Cin', value: 1 },
        { id: 'fa_xor1', type: 'XOR', x: 260, y: 100, label: 'A⊕B' },
        { id: 'fa_and1', type: 'AND', x: 260, y: 220, label: 'A∧B' },
        { id: 'fa_xor2', type: 'XOR', x: 480, y: 100, label: 'SUM' },
        { id: 'fa_and2', type: 'AND', x: 480, y: 220, label: '桁上げ2' },
        { id: 'fa_or', type: 'OR', x: 680, y: 240, label: 'Cout' },
        { id: 'fa_out_s', type: 'OUTPUT', x: 880, y: 100, label: 'SUM' },
        { id: 'fa_out_c', type: 'OUTPUT', x: 880, y: 240, label: 'Cout' },
      ],
      wires: [
        { id: 'faw1', fromNodeId: 'fa_a', fromPortId: 'out0', toNodeId: 'fa_xor1', toPortId: 'in0' },
        { id: 'faw2', fromNodeId: 'fa_b', fromPortId: 'out0', toNodeId: 'fa_xor1', toPortId: 'in1' },
        { id: 'faw3', fromNodeId: 'fa_a', fromPortId: 'out0', toNodeId: 'fa_and1', toPortId: 'in0' },
        { id: 'faw4', fromNodeId: 'fa_b', fromPortId: 'out0', toNodeId: 'fa_and1', toPortId: 'in1' },
        { id: 'faw5', fromNodeId: 'fa_xor1', fromPortId: 'out0', toNodeId: 'fa_xor2', toPortId: 'in0' },
        { id: 'faw6', fromNodeId: 'fa_cin', fromPortId: 'out0', toNodeId: 'fa_xor2', toPortId: 'in1' },
        { id: 'faw7', fromNodeId: 'fa_xor1', fromPortId: 'out0', toNodeId: 'fa_and2', toPortId: 'in0' },
        { id: 'faw8', fromNodeId: 'fa_cin', fromPortId: 'out0', toNodeId: 'fa_and2', toPortId: 'in1' },
        { id: 'faw9', fromNodeId: 'fa_and2', fromPortId: 'out0', toNodeId: 'fa_or', toPortId: 'in0' },
        { id: 'faw10', fromNodeId: 'fa_and1', fromPortId: 'out0', toNodeId: 'fa_or', toPortId: 'in1' },
        { id: 'faw11', fromNodeId: 'fa_xor2', fromPortId: 'out0', toNodeId: 'fa_out_s', toPortId: 'in0' },
        { id: 'faw12', fromNodeId: 'fa_or', fromPortId: 'out0', toNodeId: 'fa_out_c', toPortId: 'in0' },
      ],
      groups: [
        {
          id: 'fa_grp_1',
          title: '① 半加算部 (A + B)',
          memo: 'AとBの和と桁上がりを算出',
          x: 240,
          y: 40,
          width: 160,
          height: 280,
          color: 'sky',
        },
        {
          id: 'fa_grp_2',
          title: '② Cin加算・桁上げ統合',
          memo: '下位桁上がりを合算',
          x: 460,
          y: 40,
          width: 360,
          height: 300,
          color: 'violet',
        },
      ],
    },
    {
      id: 'sample_mux_basic',
      name: '2:1 セレクタ (基本ゲート構成)',
      updatedAt: now - 900,
      nodes: [
        { id: 'mx_a', type: 'INPUT', x: 60, y: 80, label: 'A', value: 1 },
        { id: 'mx_b', type: 'INPUT', x: 60, y: 200, label: 'B', value: 0 },
        { id: 'mx_s', type: 'INPUT', x: 60, y: 320, label: 'SEL', value: 0 },
        { id: 'mx_not', type: 'NOT', x: 240, y: 160, label: '¬SEL' },
        { id: 'mx_and_a', type: 'AND', x: 420, y: 100, label: 'A選択' },
        { id: 'mx_and_b', type: 'AND', x: 420, y: 240, label: 'B選択' },
        { id: 'mx_or', type: 'OR', x: 620, y: 160, label: '合流' },
        { id: 'mx_out', type: 'OUTPUT', x: 800, y: 160, label: 'OUT' },
      ],
      wires: [
        { id: 'mxw1', fromNodeId: 'mx_s', fromPortId: 'out0', toNodeId: 'mx_not', toPortId: 'in0' },
        { id: 'mxw2', fromNodeId: 'mx_a', fromPortId: 'out0', toNodeId: 'mx_and_a', toPortId: 'in0' },
        { id: 'mxw3', fromNodeId: 'mx_not', fromPortId: 'out0', toNodeId: 'mx_and_a', toPortId: 'in1' },
        { id: 'mxw4', fromNodeId: 'mx_b', fromPortId: 'out0', toNodeId: 'mx_and_b', toPortId: 'in0' },
        { id: 'mxw5', fromNodeId: 'mx_s', fromPortId: 'out0', toNodeId: 'mx_and_b', toPortId: 'in1' },
        { id: 'mxw6', fromNodeId: 'mx_and_a', fromPortId: 'out0', toNodeId: 'mx_or', toPortId: 'in0' },
        { id: 'mxw7', fromNodeId: 'mx_and_b', fromPortId: 'out0', toNodeId: 'mx_or', toPortId: 'in1' },
        { id: 'mxw8', fromNodeId: 'mx_or', fromPortId: 'out0', toNodeId: 'mx_out', toPortId: 'in0' },
      ],
      groups: [
        {
          id: 'mx_grp',
          title: '選択ロジック (SEL=0→A / SEL=1→B)',
          memo: 'SEL信号で出力元を切り替えます',
          x: 220,
          y: 40,
          width: 540,
          height: 300,
          color: 'emerald',
        },
      ],
    },
    {
      id: 'sample_sr_latch',
      name: 'SR ラッチ (記憶回路)',
      updatedAt: now - 1200,
      nodes: [
        { id: 'sr_r', type: 'INPUT', x: 100, y: 120, label: 'R', value: 0 },
        { id: 'sr_s', type: 'INPUT', x: 100, y: 280, label: 'S', value: 1 },
        { id: 'sr_nor1', type: 'NOR', x: 320, y: 120 },
        { id: 'sr_nor2', type: 'NOR', x: 320, y: 280 },
        { id: 'sr_q', type: 'OUTPUT', x: 540, y: 120, label: 'Q' },
        { id: 'sr_nq', type: 'OUTPUT', x: 540, y: 280, label: 'Q̄' },
      ],
      wires: [
        { id: 'sr_w1', fromNodeId: 'sr_r', fromPortId: 'out0', toNodeId: 'sr_nor1', toPortId: 'in0' },
        { id: 'sr_w2', fromNodeId: 'sr_s', fromPortId: 'out0', toNodeId: 'sr_nor2', toPortId: 'in1' },
        { id: 'sr_w3', fromNodeId: 'sr_nor2', fromPortId: 'out0', toNodeId: 'sr_nor1', toPortId: 'in1' },
        { id: 'sr_w4', fromNodeId: 'sr_nor1', fromPortId: 'out0', toNodeId: 'sr_nor2', toPortId: 'in0' },
        { id: 'sr_w5', fromNodeId: 'sr_nor1', fromPortId: 'out0', toNodeId: 'sr_q', toPortId: 'in0' },
        { id: 'sr_w6', fromNodeId: 'sr_nor2', fromPortId: 'out0', toNodeId: 'sr_nq', toPortId: 'in0' },
      ],
    },
    {
      id: 'sample_majority',
      name: '多数決回路 (3入力)',
      updatedAt: now - 1500,
      nodes: [
        { id: 'mj_a', type: 'INPUT', x: 80, y: 80, label: 'A', value: 1 },
        { id: 'mj_b', type: 'INPUT', x: 80, y: 200, label: 'B', value: 0 },
        { id: 'mj_c', type: 'INPUT', x: 80, y: 320, label: 'C', value: 1 },
        { id: 'mj_ab', type: 'AND', x: 260, y: 80 },
        { id: 'mj_bc', type: 'AND', x: 260, y: 200 },
        { id: 'mj_ac', type: 'AND', x: 260, y: 320 },
        { id: 'mj_or1', type: 'OR', x: 440, y: 140 },
        { id: 'mj_or2', type: 'OR', x: 600, y: 220 },
        { id: 'mj_out', type: 'OUTPUT', x: 760, y: 220, label: 'OUT' },
      ],
      wires: [
        { id: 'mw1', fromNodeId: 'mj_a', fromPortId: 'out0', toNodeId: 'mj_ab', toPortId: 'in0' },
        { id: 'mw2', fromNodeId: 'mj_b', fromPortId: 'out0', toNodeId: 'mj_ab', toPortId: 'in1' },
        { id: 'mw3', fromNodeId: 'mj_b', fromPortId: 'out0', toNodeId: 'mj_bc', toPortId: 'in0' },
        { id: 'mw4', fromNodeId: 'mj_c', fromPortId: 'out0', toNodeId: 'mj_bc', toPortId: 'in1' },
        { id: 'mw5', fromNodeId: 'mj_a', fromPortId: 'out0', toNodeId: 'mj_ac', toPortId: 'in0' },
        { id: 'mw6', fromNodeId: 'mj_c', fromPortId: 'out0', toNodeId: 'mj_ac', toPortId: 'in1' },
        { id: 'mw7', fromNodeId: 'mj_ab', fromPortId: 'out0', toNodeId: 'mj_or1', toPortId: 'in0' },
        { id: 'mw8', fromNodeId: 'mj_bc', fromPortId: 'out0', toNodeId: 'mj_or1', toPortId: 'in1' },
        { id: 'mw9', fromNodeId: 'mj_or1', fromPortId: 'out0', toNodeId: 'mj_or2', toPortId: 'in0' },
        { id: 'mw10', fromNodeId: 'mj_ac', fromPortId: 'out0', toNodeId: 'mj_or2', toPortId: 'in1' },
        { id: 'mw11', fromNodeId: 'mj_or2', fromPortId: 'out0', toNodeId: 'mj_out', toPortId: 'in0' },
      ],
    },
    {
      id: 'sample_7seg_demo',
      name: '4bit 7セグメント表示デモ',
      updatedAt: now - 1800,
      nodes: [
        { id: 's7_8', type: 'INPUT', x: 100, y: 60, label: '8', value: 0 },
        { id: 's7_4', type: 'INPUT', x: 100, y: 160, label: '4', value: 1 },
        { id: 's7_2', type: 'INPUT', x: 100, y: 260, label: '2', value: 0 },
        { id: 's7_1', type: 'INPUT', x: 100, y: 360, label: '1', value: 1 },
        { id: 's7_disp', type: 'HEX7SEG', x: 340, y: 180, label: '7SEG' },
      ],
      wires: [
        { id: 's7_w8', fromNodeId: 's7_8', fromPortId: 'out0', toNodeId: 's7_disp', toPortId: 'in3' },
        { id: 's7_w4', fromNodeId: 's7_4', fromPortId: 'out0', toNodeId: 's7_disp', toPortId: 'in2' },
        { id: 's7_w2', fromNodeId: 's7_2', fromPortId: 'out0', toNodeId: 's7_disp', toPortId: 'in1' },
        { id: 's7_w1', fromNodeId: 's7_1', fromPortId: 'out0', toNodeId: 's7_disp', toPortId: 'in0' },
      ],
    },
    {
      id: 'sample_4bit_counter',
      name: '4bit 同期カウンタ (順序回路)',
      updatedAt: now - 2100,
      nodes: [
        { id: 'cnt_clk', type: 'CLOCK', x: 40, y: 120, label: 'CLK' },
        { id: 'cnt_rst', type: 'INPUT', x: 40, y: 240, label: 'RST', value: 0 },
        // Bit 0
        { id: 'cnt_not0', type: 'NOT', x: 240, y: 40, label: '¬Q0' },
        { id: 'cnt_ff0', type: 'DFF', x: 400, y: 60, label: 'BIT0 (1)' },
        // Bit 1
        { id: 'cnt_xor1', type: 'XOR', x: 240, y: 200, label: 'T1' },
        { id: 'cnt_ff1', type: 'DFF', x: 400, y: 200, label: 'BIT1 (2)' },
        // Carry 1 & Bit 2
        { id: 'cnt_and1', type: 'AND', x: 600, y: 260, label: 'C1' },
        { id: 'cnt_xor2', type: 'XOR', x: 760, y: 200, label: 'T2' },
        { id: 'cnt_ff2', type: 'DFF', x: 920, y: 180, label: 'BIT2 (4)' },
        // Carry 2 & Bit 3
        { id: 'cnt_and2', type: 'AND', x: 760, y: 340, label: 'C2' },
        { id: 'cnt_xor3', type: 'XOR', x: 920, y: 340, label: 'T3' },
        { id: 'cnt_ff3', type: 'DFF', x: 1100, y: 300, label: 'BIT3 (8)' },
        // Display
        { id: 'cnt_disp', type: 'HEX7SEG', x: 1320, y: 160, label: 'COUNT' },
      ],
      wires: [
        // Clocks
        { id: 'cnt_c0', fromNodeId: 'cnt_clk', fromPortId: 'out0', toNodeId: 'cnt_ff0', toPortId: 'in1' },
        { id: 'cnt_c1', fromNodeId: 'cnt_clk', fromPortId: 'out0', toNodeId: 'cnt_ff1', toPortId: 'in1' },
        { id: 'cnt_c2', fromNodeId: 'cnt_clk', fromPortId: 'out0', toNodeId: 'cnt_ff2', toPortId: 'in1' },
        { id: 'cnt_c3', fromNodeId: 'cnt_clk', fromPortId: 'out0', toNodeId: 'cnt_ff3', toPortId: 'in1' },
        // Resets
        { id: 'cnt_r0', fromNodeId: 'cnt_rst', fromPortId: 'out0', toNodeId: 'cnt_ff0', toPortId: 'in2' },
        { id: 'cnt_r1', fromNodeId: 'cnt_rst', fromPortId: 'out0', toNodeId: 'cnt_ff1', toPortId: 'in2' },
        { id: 'cnt_r2', fromNodeId: 'cnt_rst', fromPortId: 'out0', toNodeId: 'cnt_ff2', toPortId: 'in2' },
        { id: 'cnt_r3', fromNodeId: 'cnt_rst', fromPortId: 'out0', toNodeId: 'cnt_ff3', toPortId: 'in2' },
        // Bit 0 toggle: Q0 -> NOT -> D0
        { id: 'cnt_d0a', fromNodeId: 'cnt_ff0', fromPortId: 'out0', toNodeId: 'cnt_not0', toPortId: 'in0' },
        { id: 'cnt_d0b', fromNodeId: 'cnt_not0', fromPortId: 'out0', toNodeId: 'cnt_ff0', toPortId: 'in0' },
        // Bit 1 toggle: (Q0 XOR Q1) -> D1
        { id: 'cnt_d1a', fromNodeId: 'cnt_ff0', fromPortId: 'out0', toNodeId: 'cnt_xor1', toPortId: 'in0' },
        { id: 'cnt_d1b', fromNodeId: 'cnt_ff1', fromPortId: 'out0', toNodeId: 'cnt_xor1', toPortId: 'in1' },
        { id: 'cnt_d1c', fromNodeId: 'cnt_xor1', fromPortId: 'out0', toNodeId: 'cnt_ff1', toPortId: 'in0' },
        // Carry 1 = Q0 AND Q1
        { id: 'cnt_k1a', fromNodeId: 'cnt_ff0', fromPortId: 'out0', toNodeId: 'cnt_and1', toPortId: 'in0' },
        { id: 'cnt_k1b', fromNodeId: 'cnt_ff1', fromPortId: 'out0', toNodeId: 'cnt_and1', toPortId: 'in1' },
        // Bit 2 toggle: (C1 XOR Q2) -> D2
        { id: 'cnt_d2a', fromNodeId: 'cnt_and1', fromPortId: 'out0', toNodeId: 'cnt_xor2', toPortId: 'in0' },
        { id: 'cnt_d2b', fromNodeId: 'cnt_ff2', fromPortId: 'out0', toNodeId: 'cnt_xor2', toPortId: 'in1' },
        { id: 'cnt_d2c', fromNodeId: 'cnt_xor2', fromPortId: 'out0', toNodeId: 'cnt_ff2', toPortId: 'in0' },
        // Carry 2 = C1 AND Q2
        { id: 'cnt_k2a', fromNodeId: 'cnt_and1', fromPortId: 'out0', toNodeId: 'cnt_and2', toPortId: 'in0' },
        { id: 'cnt_k2b', fromNodeId: 'cnt_ff2', fromPortId: 'out0', toNodeId: 'cnt_and2', toPortId: 'in1' },
        // Bit 3 toggle: (C2 XOR Q3) -> D3
        { id: 'cnt_d3a', fromNodeId: 'cnt_and2', fromPortId: 'out0', toNodeId: 'cnt_xor3', toPortId: 'in0' },
        { id: 'cnt_d3b', fromNodeId: 'cnt_ff3', fromPortId: 'out0', toNodeId: 'cnt_xor3', toPortId: 'in1' },
        { id: 'cnt_d3c', fromNodeId: 'cnt_xor3', fromPortId: 'out0', toNodeId: 'cnt_ff3', toPortId: 'in0' },
        // 7-Seg display (in0=1, in1=2, in2=4, in3=8)
        { id: 'cnt_s0', fromNodeId: 'cnt_ff0', fromPortId: 'out0', toNodeId: 'cnt_disp', toPortId: 'in0' },
        { id: 'cnt_s1', fromNodeId: 'cnt_ff1', fromPortId: 'out0', toNodeId: 'cnt_disp', toPortId: 'in1' },
        { id: 'cnt_s2', fromNodeId: 'cnt_ff2', fromPortId: 'out0', toNodeId: 'cnt_disp', toPortId: 'in2' },
        { id: 'cnt_s3', fromNodeId: 'cnt_ff3', fromPortId: 'out0', toNodeId: 'cnt_disp', toPortId: 'in3' },
      ],
      groups: [
        {
          id: 'cnt_grp_lo',
          title: '下位 2bit (BIT0〜1)',
          memo: 'CLKの立ち上がりで 0→1→2→3 をカウント',
          x: 220,
          y: -20,
          width: 340,
          height: 360,
          color: 'sky',
        },
        {
          id: 'cnt_grp_hi',
          title: '上位 2bit (BIT2〜3)',
          memo: '下位キャリーに同期して 0〜F まで進行',
          x: 580,
          y: 120,
          width: 680,
          height: 320,
          color: 'violet',
        },
      ],
    },
    {
      id: 'sample_4bit_adder',
      name: '4bit 加算器 (リップルキャリー)',
      updatedAt: now - 2400,
      nodes: [
        // A = 0101 (5)
        { id: 'a4_a0', type: 'INPUT', x: 40, y: 60, label: 'A0 (1)', value: 1 },
        { id: 'a4_b0', type: 'INPUT', x: 40, y: 160, label: 'B0 (1)', value: 1 },
        { id: 'a4_a1', type: 'INPUT', x: 40, y: 260, label: 'A1 (2)', value: 0 },
        { id: 'a4_b1', type: 'INPUT', x: 40, y: 360, label: 'B1 (2)', value: 1 },
        { id: 'a4_a2', type: 'INPUT', x: 40, y: 460, label: 'A2 (4)', value: 1 },
        { id: 'a4_b2', type: 'INPUT', x: 40, y: 560, label: 'B2 (4)', value: 0 },
        { id: 'a4_a3', type: 'INPUT', x: 40, y: 660, label: 'A3 (8)', value: 0 },
        { id: 'a4_b3', type: 'INPUT', x: 40, y: 760, label: 'B3 (8)', value: 0 },
        // Full adders
        { id: 'a4_fa0', type: 'ADDER', x: 300, y: 100, label: 'BIT0' },
        { id: 'a4_fa1', type: 'ADDER', x: 520, y: 280, label: 'BIT1' },
        { id: 'a4_fa2', type: 'ADDER', x: 740, y: 460, label: 'BIT2' },
        { id: 'a4_fa3', type: 'ADDER', x: 960, y: 640, label: 'BIT3' },
        // Display
        { id: 'a4_disp', type: 'HEX7SEG', x: 1200, y: 300, label: 'SUM' },
        { id: 'a4_ovf', type: 'OUTPUT', x: 1200, y: 660, label: 'CARRY' },
      ],
      wires: [
        { id: 'a4_w1', fromNodeId: 'a4_a0', fromPortId: 'out0', toNodeId: 'a4_fa0', toPortId: 'in0' },
        { id: 'a4_w2', fromNodeId: 'a4_b0', fromPortId: 'out0', toNodeId: 'a4_fa0', toPortId: 'in1' },
        { id: 'a4_w3', fromNodeId: 'a4_a1', fromPortId: 'out0', toNodeId: 'a4_fa1', toPortId: 'in0' },
        { id: 'a4_w4', fromNodeId: 'a4_b1', fromPortId: 'out0', toNodeId: 'a4_fa1', toPortId: 'in1' },
        { id: 'a4_w5', fromNodeId: 'a4_fa0', fromPortId: 'out1', toNodeId: 'a4_fa1', toPortId: 'in2' },
        { id: 'a4_w6', fromNodeId: 'a4_a2', fromPortId: 'out0', toNodeId: 'a4_fa2', toPortId: 'in0' },
        { id: 'a4_w7', fromNodeId: 'a4_b2', fromPortId: 'out0', toNodeId: 'a4_fa2', toPortId: 'in1' },
        { id: 'a4_w8', fromNodeId: 'a4_fa1', fromPortId: 'out1', toNodeId: 'a4_fa2', toPortId: 'in2' },
        { id: 'a4_w9', fromNodeId: 'a4_a3', fromPortId: 'out0', toNodeId: 'a4_fa3', toPortId: 'in0' },
        { id: 'a4_w10', fromNodeId: 'a4_b3', fromPortId: 'out0', toNodeId: 'a4_fa3', toPortId: 'in1' },
        { id: 'a4_w11', fromNodeId: 'a4_fa2', fromPortId: 'out1', toNodeId: 'a4_fa3', toPortId: 'in2' },
        { id: 'a4_w12', fromNodeId: 'a4_fa0', fromPortId: 'out0', toNodeId: 'a4_disp', toPortId: 'in0' },
        { id: 'a4_w13', fromNodeId: 'a4_fa1', fromPortId: 'out0', toNodeId: 'a4_disp', toPortId: 'in1' },
        { id: 'a4_w14', fromNodeId: 'a4_fa2', fromPortId: 'out0', toNodeId: 'a4_disp', toPortId: 'in2' },
        { id: 'a4_w15', fromNodeId: 'a4_fa3', fromPortId: 'out0', toNodeId: 'a4_disp', toPortId: 'in3' },
        { id: 'a4_w16', fromNodeId: 'a4_fa3', fromPortId: 'out1', toNodeId: 'a4_ovf', toPortId: 'in0' },
      ],
      groups: [
        {
          id: 'a4_grp_adder',
          title: '4bit リップルキャリー加算ステージ (5 + 3 = 8)',
          memo: '各桁の Cout を上位の Cin に連鎖接続',
          x: 280,
          y: 20,
          width: 860,
          height: 760,
          color: 'sky',
        },
      ],
    },
    {
      id: 'sample_four_judges',
      name: '4人審査員 判定回路 (最小8ゲート)',
      updatedAt: now - 2700,
      nodes: [
        { id: 'fj_in1', type: 'INPUT', x: 40, y: 80, label: '審査員1', value: 1 },
        { id: 'fj_in2', type: 'INPUT', x: 40, y: 180, label: '審査員2', value: 1 },
        { id: 'fj_in3', type: 'INPUT', x: 40, y: 320, label: '審査員3', value: 0 },
        { id: 'fj_in4', type: 'INPUT', x: 40, y: 420, label: '審査員4', value: 0 },
        { id: 'fj_ab_and', type: 'AND', x: 260, y: 80, label: '1&2 両方OK' },
        { id: 'fj_ab_or', type: 'OR', x: 260, y: 180, label: '1|2 1人以上' },
        { id: 'fj_cd_and', type: 'AND', x: 260, y: 320, label: '3&4 両方OK' },
        { id: 'fj_cd_or', type: 'OR', x: 260, y: 420, label: '3|4 1人以上' },
        { id: 'fj_pair_any', type: 'OR', x: 480, y: 140, label: '満票組あり' },
        { id: 'fj_both_one', type: 'AND', x: 480, y: 340, label: '両組1票+' },
        { id: 'fj_hold_xor', type: 'XOR', x: 700, y: 140, label: '2人判定' },
        { id: 'fj_pass_and', type: 'AND', x: 700, y: 340, label: '3人+判定' },
        { id: 'fj_out_hold', type: 'OUTPUT', x: 920, y: 140, label: '保留' },
        { id: 'fj_out_pass', type: 'OUTPUT', x: 920, y: 340, label: '合格' },
      ],
      wires: [
        { id: 'fj_w1', fromNodeId: 'fj_in1', fromPortId: 'out0', toNodeId: 'fj_ab_and', toPortId: 'in0' },
        { id: 'fj_w2', fromNodeId: 'fj_in2', fromPortId: 'out0', toNodeId: 'fj_ab_and', toPortId: 'in1' },
        { id: 'fj_w3', fromNodeId: 'fj_in1', fromPortId: 'out0', toNodeId: 'fj_ab_or', toPortId: 'in0' },
        { id: 'fj_w4', fromNodeId: 'fj_in2', fromPortId: 'out0', toNodeId: 'fj_ab_or', toPortId: 'in1' },
        { id: 'fj_w5', fromNodeId: 'fj_in3', fromPortId: 'out0', toNodeId: 'fj_cd_and', toPortId: 'in0' },
        { id: 'fj_w6', fromNodeId: 'fj_in4', fromPortId: 'out0', toNodeId: 'fj_cd_and', toPortId: 'in1' },
        { id: 'fj_w7', fromNodeId: 'fj_in3', fromPortId: 'out0', toNodeId: 'fj_cd_or', toPortId: 'in0' },
        { id: 'fj_w8', fromNodeId: 'fj_in4', fromPortId: 'out0', toNodeId: 'fj_cd_or', toPortId: 'in1' },
        { id: 'fj_w9', fromNodeId: 'fj_ab_and', fromPortId: 'out0', toNodeId: 'fj_pair_any', toPortId: 'in0' },
        { id: 'fj_w10', fromNodeId: 'fj_cd_and', fromPortId: 'out0', toNodeId: 'fj_pair_any', toPortId: 'in1' },
        { id: 'fj_w11', fromNodeId: 'fj_ab_or', fromPortId: 'out0', toNodeId: 'fj_both_one', toPortId: 'in0' },
        { id: 'fj_w12', fromNodeId: 'fj_cd_or', fromPortId: 'out0', toNodeId: 'fj_both_one', toPortId: 'in1' },
        { id: 'fj_w13', fromNodeId: 'fj_pair_any', fromPortId: 'out0', toNodeId: 'fj_hold_xor', toPortId: 'in0' },
        { id: 'fj_w14', fromNodeId: 'fj_both_one', fromPortId: 'out0', toNodeId: 'fj_hold_xor', toPortId: 'in1' },
        { id: 'fj_w15', fromNodeId: 'fj_pair_any', fromPortId: 'out0', toNodeId: 'fj_pass_and', toPortId: 'in0' },
        { id: 'fj_w16', fromNodeId: 'fj_both_one', fromPortId: 'out0', toNodeId: 'fj_pass_and', toPortId: 'in1' },
        { id: 'fj_w17', fromNodeId: 'fj_hold_xor', fromPortId: 'out0', toNodeId: 'fj_out_hold', toPortId: 'in0' },
        { id: 'fj_w18', fromNodeId: 'fj_pass_and', fromPortId: 'out0', toNodeId: 'fj_out_pass', toPortId: 'in0' },
      ],
      groups: [
        {
          id: 'fj_grp_pairs',
          title: '① ペア集計 (4個)',
          memo: '各組のAND/OR集計',
          x: 240,
          y: 20,
          width: 160,
          height: 500,
          color: 'sky',
        },
        {
          id: 'fj_grp_mid',
          title: '② 条件整理 (2個)',
          memo: '満票組と両組1票+',
          x: 460,
          y: 80,
          width: 160,
          height: 360,
          color: 'violet',
        },
        {
          id: 'fj_grp_judge',
          title: '③ 最終判定 (2個)',
          memo: 'XOR=2人 / AND=3人+',
          x: 680,
          y: 80,
          width: 160,
          height: 360,
          color: 'emerald',
        },
      ],
    },
  ];
}

function parseCircuitArray(raw: string | null): {
  docs: CircuitDocument[];
  droppedCount: number;
} | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const seenIds = new Set<string>();
    const docs: CircuitDocument[] = [];
    let droppedCount = 0;

    for (const item of parsed) {
      const clean = sanitizeCircuitDocument(item);
      if (!clean || seenIds.has(clean.id)) {
        droppedCount += 1;
        continue;
      }
      seenIds.add(clean.id);
      docs.push(clean);
    }
    return { docs, droppedCount };
  } catch {
    return null;
  }
}

export function loadCircuitsWithRecovery(
  storage: StorageLike | null = getBrowserStorage(),
): {
  circuits: CircuitDocument[];
  recoveredFromBackup: boolean;
  repairedCount: number;
  usedStartersOnly: boolean;
} {
  if (!storage) {
    return {
      circuits: createStarterCircuits(),
      recoveredFromBackup: false,
      repairedCount: 0,
      usedStartersOnly: true,
    };
  }

  let primaryRaw: string | null = null;
  let backupRaw: string | null = null;
  try {
    primaryRaw = storage.getItem(CIRCUITS_STORAGE_KEY);
    backupRaw = storage.getItem(CIRCUITS_BACKUP_KEY);
  } catch {
    primaryRaw = null;
    backupRaw = null;
  }

  const primaryParsed = parseCircuitArray(primaryRaw);
  if (primaryParsed && primaryParsed.docs.length > 0) {
    return {
      circuits: primaryParsed.docs,
      recoveredFromBackup: false,
      repairedCount: primaryParsed.droppedCount,
      usedStartersOnly: false,
    };
  }

  const backupParsed = parseCircuitArray(backupRaw);
  if (backupParsed && backupParsed.docs.length > 0) {
    persistCircuits(backupParsed.docs, storage);
    return {
      circuits: backupParsed.docs,
      recoveredFromBackup: true,
      repairedCount: backupParsed.droppedCount,
      usedStartersOnly: false,
    };
  }

  const starters = createStarterCircuits();
  persistCircuits(starters, storage);
  return {
    circuits: starters,
    recoveredFromBackup: false,
    repairedCount: 0,
    usedStartersOnly: true,
  };
}

export function loadSavedCircuits(
  storage: StorageLike | null = getBrowserStorage(),
): CircuitDocument[] {
  return loadCircuitsWithRecovery(storage).circuits;
}

/**
 * Replaces any built-in sample (`sample_*`) document in a circuit list with its
 * pristine canonical starter definition, and appends any missing built-in starters.
 * User circuits are preserved untouched.
 */
export function healStarterCircuits(
  circuits: CircuitDocument[],
  starters: CircuitDocument[] = createStarterCircuits(),
): CircuitDocument[] {
  const starterById = new Map(starters.map((s) => [s.id, s]));
  const seenStarterIds = new Set<string>();
  const result: CircuitDocument[] = [];

  for (const doc of circuits) {
    if (doc.id.startsWith('sample_')) {
      const canonical = starterById.get(doc.id);
      if (canonical && !seenStarterIds.has(doc.id)) {
        seenStarterIds.add(doc.id);
        result.push(canonical);
      }
      // Drop obsolete/duplicate sample IDs that no longer exist in canonical starters
      continue;
    }
    result.push(doc);
  }

  for (const starter of starters) {
    if (!seenStarterIds.has(starter.id)) {
      result.push(starter);
    }
  }

  return result;
}

export function persistCircuits(
  circuits: CircuitDocument[],
  storage: StorageLike | null = getBrowserStorage(),
): SaveWriteResult {
  if (!storage) {
    return {
      ok: false,
      backupOk: false,
      error: 'ブラウザの保存領域にアクセスできません',
    };
  }

  let serialized = '';
  try {
    serialized = JSON.stringify(circuits);
  } catch {
    return {
      ok: false,
      backupOk: false,
      error: '回路データの変換に失敗しました',
    };
  }

  let primaryOk = false;
  let backupOk = false;
  let quotaExceeded = false;

  try {
    storage.setItem(CIRCUITS_STORAGE_KEY, serialized);
    primaryOk = true;
  } catch (err) {
    quotaExceeded = isQuotaError(err);
  }

  try {
    storage.setItem(CIRCUITS_BACKUP_KEY, serialized);
    backupOk = true;
  } catch (err) {
    if (isQuotaError(err)) quotaExceeded = true;
  }

  if (!primaryOk && !backupOk) {
    return {
      ok: false,
      backupOk: false,
      quotaExceeded,
      error: quotaExceeded
        ? '端末の保存容量が上限に達しています。不要な回路を削除するかJSONで書き出してください。'
        : '端末への保存に失敗しました（プライベートブラウズ等の制限を確認してください）。',
    };
  }

  if (!primaryOk) {
    return {
      ok: false,
      backupOk,
      quotaExceeded,
      error: 'メイン領域への保存に失敗しました（バックアップ領域のみ更新済み）',
    };
  }

  return { ok: true, backupOk };
}

export function saveCircuitsList(circuits: CircuitDocument[]): SaveWriteResult {
  return persistCircuits(circuits);
}

export function loadActiveDraft(
  storage: StorageLike | null = getBrowserStorage(),
): ActiveDraft | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (typeof parsed.circuitId !== 'string' || !parsed.circuitId.trim()) {
      return null;
    }
    const sanitized = sanitizeCircuitState(parsed.nodes, parsed.wires, parsed.groups);
    if (!sanitized) return null;
    const updatedAt =
      typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)
        ? parsed.updatedAt
        : Date.now();
    return {
      circuitId: parsed.circuitId,
      name:
        typeof parsed.name === 'string' && parsed.name.trim()
          ? parsed.name.trim().slice(0, 80)
          : '復元された作業データ',
      nodes: sanitized.state.nodes,
      wires: sanitized.state.wires,
      ...(sanitized.state.groups && sanitized.state.groups.length > 0
        ? { groups: sanitized.state.groups }
        : {}),
      updatedAt,
    };
  } catch {
    return null;
  }
}

export function saveActiveDraft(
  draft: ActiveDraft,
  storage: StorageLike | null = getBrowserStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function clearActiveDraft(
  storage: StorageLike | null = getBrowserStorage(),
): void {
  if (!storage) return;
  try {
    storage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function reconcileDraftRecovery(
  circuits: CircuitDocument[],
  draft: ActiveDraft | null,
): { circuits: CircuitDocument[]; restoredDraftCircuitId: string | null } {
  if (!draft) {
    return { circuits, restoredDraftCircuitId: null };
  }

  const existingIndex = circuits.findIndex((c) => c.id === draft.circuitId);
  if (existingIndex >= 0) {
    const existing = circuits[existingIndex];
    const isNewer = draft.updatedAt > existing.updatedAt;
    const contentDiffers =
      JSON.stringify(existing.nodes) !== JSON.stringify(draft.nodes) ||
      JSON.stringify(existing.wires) !== JSON.stringify(draft.wires) ||
      JSON.stringify(existing.groups ?? []) !== JSON.stringify(draft.groups ?? []);

    if (!isNewer || !contentDiffers) {
      return { circuits, restoredDraftCircuitId: null };
    }

    const updated = circuits.map((c, idx) =>
      idx === existingIndex
        ? {
            ...c,
            nodes: draft.nodes,
            wires: draft.wires,
            ...(draft.groups && draft.groups.length > 0
              ? { groups: draft.groups }
              : { groups: undefined }),
            updatedAt: draft.updatedAt,
          }
        : c,
    );
    return { circuits: updated, restoredDraftCircuitId: existing.id };
  }

  if (
    draft.nodes.length === 0 &&
    draft.wires.length === 0 &&
    (draft.groups?.length ?? 0) === 0
  ) {
    return { circuits, restoredDraftCircuitId: null };
  }

  const recoveredDoc: CircuitDocument = {
    id: draft.circuitId,
    name: `${draft.name} (復元)`,
    updatedAt: draft.updatedAt,
    nodes: draft.nodes,
    wires: draft.wires,
    ...(draft.groups && draft.groups.length > 0 ? { groups: draft.groups } : {}),
  };
  return {
    circuits: [recoveredDoc, ...circuits],
    restoredDraftCircuitId: recoveredDoc.id,
  };
}

export function loadTrash(
  storage: StorageLike | null = getBrowserStorage(),
): TrashedCircuit[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(TRASH_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: TrashedCircuit[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const cleanDoc = sanitizeCircuitDocument(obj.circuit);
      if (!cleanDoc) continue;
      out.push({
        circuit: cleanDoc,
        deletedAt:
          typeof obj.deletedAt === 'number' && Number.isFinite(obj.deletedAt)
            ? obj.deletedAt
            : Date.now(),
      });
    }
    return out.slice(0, MAX_TRASH_ITEMS);
  } catch {
    return [];
  }
}

export function saveTrash(
  trash: TrashedCircuit[],
  storage: StorageLike | null = getBrowserStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(TRASH_STORAGE_KEY, JSON.stringify(trash.slice(0, MAX_TRASH_ITEMS)));
  } catch {
    // Ignore quota overflow on trash
  }
}

export function moveCircuitToTrash(
  circuits: CircuitDocument[],
  trash: TrashedCircuit[],
  circuitId: string,
  now = Date.now(),
): {
  nextCircuits: CircuitDocument[];
  nextTrash: TrashedCircuit[];
  removed: CircuitDocument | null;
} {
  if (circuits.length <= 1) {
    return { nextCircuits: circuits, nextTrash: trash, removed: null };
  }
  const target = circuits.find((c) => c.id === circuitId);
  if (!target) {
    return { nextCircuits: circuits, nextTrash: trash, removed: null };
  }
  const nextCircuits = circuits.filter((c) => c.id !== circuitId);
  const filteredTrash = trash.filter((t) => t.circuit.id !== circuitId);
  const nextTrash: TrashedCircuit[] = [
    { circuit: target, deletedAt: now },
    ...filteredTrash,
  ].slice(0, MAX_TRASH_ITEMS);

  return { nextCircuits, nextTrash, removed: target };
}

export function restoreCircuitFromTrash(
  circuits: CircuitDocument[],
  trash: TrashedCircuit[],
  circuitId: string,
): {
  nextCircuits: CircuitDocument[];
  nextTrash: TrashedCircuit[];
  restored: CircuitDocument | null;
} {
  const target = trash.find((t) => t.circuit.id === circuitId);
  if (!target) {
    return { nextCircuits: circuits, nextTrash: trash, restored: null };
  }

  const idExists = circuits.some((c) => c.id === target.circuit.id);
  const restoredDoc: CircuitDocument = idExists
    ? {
        ...target.circuit,
        id: generateId('circuit'),
        name: `${target.circuit.name} (復元)`,
        updatedAt: Date.now(),
      }
    : { ...target.circuit, updatedAt: Date.now() };

  return {
    nextCircuits: [restoredDoc, ...circuits],
    nextTrash: trash.filter((t) => t.circuit.id !== circuitId),
    restored: restoredDoc,
  };
}

export function loadSnapshots(
  storage: StorageLike | null = getBrowserStorage(),
): SnapshotMap {
  if (!storage) return {};
  try {
    const raw = storage.getItem(SNAPSHOTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const map: SnapshotMap = {};
    for (const [circuitId, list] of Object.entries(parsed)) {
      if (!Array.isArray(list)) continue;
      const validList: CircuitSnapshot[] = [];
      for (const item of list) {
        if (!item || typeof item !== 'object') continue;
        const snap = item as Record<string, unknown>;
        const sanitized = sanitizeCircuitState(snap.nodes, snap.wires, snap.groups);
        if (!sanitized) continue;
        validList.push({
          id: typeof snap.id === 'string' ? snap.id : generateId('snap'),
          savedAt:
            typeof snap.savedAt === 'number' && Number.isFinite(snap.savedAt)
              ? snap.savedAt
              : Date.now(),
          nodeCount: sanitized.state.nodes.length,
          wireCount: sanitized.state.wires.length,
          nodes: sanitized.state.nodes,
          wires: sanitized.state.wires,
          ...(sanitized.state.groups && sanitized.state.groups.length > 0
            ? { groups: sanitized.state.groups }
            : {}),
        });
      }
      if (validList.length > 0) {
        map[circuitId] = validList.slice(0, MAX_SNAPSHOTS_PER_CIRCUIT);
      }
    }
    return map;
  } catch {
    return {};
  }
}

export function saveSnapshots(
  snapshots: SnapshotMap,
  storage: StorageLike | null = getBrowserStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(SNAPSHOTS_STORAGE_KEY, JSON.stringify(snapshots));
  } catch {
    // Ignore quota overflow for optional history snapshots
  }
}

export function pushCircuitSnapshot(
  snapshots: SnapshotMap,
  circuitId: string,
  nodes: CircuitNode[],
  wires: CircuitWire[],
  now = Date.now(),
  groups?: CircuitGroup[],
): SnapshotMap {
  const existing = snapshots[circuitId] ?? [];
  const latest = existing[0];
  if (
    latest &&
    JSON.stringify(latest.nodes) === JSON.stringify(nodes) &&
    JSON.stringify(latest.wires) === JSON.stringify(wires) &&
    JSON.stringify(latest.groups ?? []) === JSON.stringify(groups ?? [])
  ) {
    return snapshots;
  }

  const nextSnap: CircuitSnapshot = {
    id: generateId('snap'),
    savedAt: now,
    nodeCount: nodes.length,
    wireCount: wires.length,
    nodes: nodes.map((n) => cloneNode(n)),
    wires: wires.map((w) => ({ ...w })),
    ...(groups && groups.length > 0
      ? { groups: groups.map((g) => ({ ...g })) }
      : {}),
  };

  return {
    ...snapshots,
    [circuitId]: [nextSnap, ...existing].slice(0, MAX_SNAPSHOTS_PER_CIRCUIT),
  };
}

export function loadActiveCircuitId(
  storage: StorageLike | null = getBrowserStorage(),
): string | null {
  if (!storage) return null;
  try {
    return storage.getItem(ACTIVE_ID_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveActiveCircuitId(
  id: string,
  storage: StorageLike | null = getBrowserStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(ACTIVE_ID_STORAGE_KEY, id);
  } catch {
    // Ignore
  }
}

export function isSampleCircuitId(id: string): boolean {
  return id.startsWith('sample_');
}

export function loadOpenedTimestamps(
  storage: StorageLike | null = getBrowserStorage(),
): Record<string, number> {
  if (!storage) return {};
  try {
    const raw = storage.getItem(OPENED_AT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const map: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        map[k] = v;
      }
    }
    return map;
  } catch {
    return {};
  }
}

export function saveOpenedTimestamps(
  map: Record<string, number>,
  storage: StorageLike | null = getBrowserStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(OPENED_AT_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore
  }
}

export function loadMainCircuitId(
  storage: StorageLike | null = getBrowserStorage(),
): string | null {
  if (!storage) return null;
  try {
    const val = storage.getItem(MAIN_CIRCUIT_ID_STORAGE_KEY);
    return val && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

export function saveMainCircuitId(
  id: string | null,
  storage: StorageLike | null = getBrowserStorage(),
): void {
  if (!storage) return;
  try {
    if (!id) {
      storage.removeItem(MAIN_CIRCUIT_ID_STORAGE_KEY);
    } else {
      storage.setItem(MAIN_CIRCUIT_ID_STORAGE_KEY, id);
    }
  } catch {
    // Ignore
  }
}

export function sortCircuitsByRecency(
  circuits: CircuitDocument[],
  activeId: string,
  openedAtMap: Record<string, number>,
): CircuitDocument[] {
  return [...circuits].sort((a, b) => {
    if (a.id === activeId && b.id !== activeId) return -1;
    if (b.id === activeId && a.id !== activeId) return 1;
    const aTime = openedAtMap[a.id] ?? a.updatedAt;
    const bTime = openedAtMap[b.id] ?? b.updatedAt;
    if (bTime !== aTime) return bTime - aTime;
    return b.updatedAt - a.updatedAt;
  });
}

export function loadSettings(
  storage: StorageLike | null = getBrowserStorage(),
): AppSettings {
  if (!storage) return DEFAULT_SETTINGS;
  try {
    const raw = storage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      try {
        storage.setItem(STUDIO_THEME_MIGRATION_KEY, '1');
      } catch {
        // Ignore storage quota / privacy mode errors
      }
      return DEFAULT_SETTINGS;
    }
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const rawStyle = parsed.wireStyle;
    const wireStyle: AppSettings['wireStyle'] =
      rawStyle === 'straight' || rawStyle === 'orthogonal' ? 'straight' : 'bezier';
    const migrated = storage.getItem(STUDIO_THEME_MIGRATION_KEY) === '1';
    let theme: AppSettings['theme'] =
      parsed.theme === 'dark' ? 'dark' : 'light';
    if (!migrated) {
      theme = 'light';
      try {
        storage.setItem(STUDIO_THEME_MIGRATION_KEY, '1');
      } catch {
        // Ignore storage quota / privacy mode errors
      }
    }
    const showMinimap =
      typeof parsed.showMinimap === 'boolean'
        ? parsed.showMinimap
        : DEFAULT_SETTINGS.showMinimap;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      wireStyle,
      theme,
      showMinimap,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(
  settings: AppSettings,
  storage: StorageLike | null = getBrowserStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(STUDIO_THEME_MIGRATION_KEY, '1');
    storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore
  }
}

// IndexedDB secondary mirror for stronger durability against localStorage eviction
interface IdbWorkspacePayload {
  circuits: CircuitDocument[];
  trash: TrashedCircuit[];
  snapshots: SnapshotMap;
  activeId: string;
  updatedAt: number;
}

function openWorkspaceDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function syncWorkspaceToIndexedDb(
  payload: IdbWorkspacePayload,
): Promise<boolean> {
  const db = await openWorkspaceDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(payload, 'latest');
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
      tx.onabort = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function loadWorkspaceFromIndexedDb(): Promise<IdbWorkspacePayload | null> {
  const db = await openWorkspaceDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get('latest');
      req.onsuccess = () => {
        const val = req.result as Record<string, unknown> | undefined;
        db.close();
        if (!val || !Array.isArray(val.circuits)) {
          resolve(null);
          return;
        }
        const docs: CircuitDocument[] = [];
        for (const item of val.circuits) {
          const clean = sanitizeCircuitDocument(item);
          if (clean) docs.push(clean);
        }
        if (docs.length === 0) {
          resolve(null);
          return;
        }
        resolve({
          circuits: docs,
          trash: Array.isArray(val.trash) ? (val.trash as TrashedCircuit[]) : [],
          snapshots:
            val.snapshots && typeof val.snapshots === 'object'
              ? (val.snapshots as SnapshotMap)
              : {},
          activeId: typeof val.activeId === 'string' ? val.activeId : docs[0].id,
          updatedAt: typeof val.updatedAt === 'number' ? val.updatedAt : Date.now(),
        });
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

// ============================================================================
// Reusable Custom IC Library Persistence & Cloud Reconciliation
// ============================================================================

export function loadCustomBlockLibrary(
  storage: StorageLike | null = getBrowserStorage(),
): CustomBlockLibraryItem[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(CUSTOM_BLOCKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const items: CustomBlockLibraryItem[] = [];
    for (const entry of parsed) {
      const clean = sanitizeCustomBlockLibraryItem(entry);
      if (!clean || seen.has(clean.id)) continue;
      seen.add(clean.id);
      items.push(clean);
    }
    return items.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export function saveCustomBlockLibrary(
  items: CustomBlockLibraryItem[],
  storage: StorageLike | null = getBrowserStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(CUSTOM_BLOCKS_STORAGE_KEY, JSON.stringify(items.slice(0, 60)));
    return true;
  } catch {
    return false;
  }
}

export function mergeCloudAndLocalCircuits(
  local: CircuitDocument[],
  cloud: CircuitDocument[],
): {
  merged: CircuitDocument[];
  toUpload: CircuitDocument[];
} {
  const cloudMap = new Map(cloud.map((c) => [c.id, c]));
  const mergedMap = new Map<string, CircuitDocument>();
  const toUpload: CircuitDocument[] = [];

  for (const c of cloud) {
    mergedMap.set(c.id, c);
  }

  for (const loc of local) {
    const remote = cloudMap.get(loc.id);
    if (!remote) {
      mergedMap.set(loc.id, loc);
      toUpload.push(loc);
    } else if (loc.updatedAt > remote.updatedAt + 1000) {
      mergedMap.set(loc.id, loc);
      toUpload.push(loc);
    }
  }

  const merged = Array.from(mergedMap.values()).sort(
    (a, b) => b.updatedAt - a.updatedAt,
  );
  return { merged, toUpload };
}

export function mergeCloudAndLocalBlocks(
  local: CustomBlockLibraryItem[],
  cloud: CustomBlockLibraryItem[],
): {
  merged: CustomBlockLibraryItem[];
  toUpload: CustomBlockLibraryItem[];
} {
  const cloudMap = new Map(cloud.map((b) => [b.id, b]));
  const mergedMap = new Map<string, CustomBlockLibraryItem>();
  const toUpload: CustomBlockLibraryItem[] = [];

  for (const b of cloud) {
    mergedMap.set(b.id, b);
  }

  for (const loc of local) {
    const remote = cloudMap.get(loc.id);
    if (!remote) {
      mergedMap.set(loc.id, loc);
      toUpload.push(loc);
    } else if (loc.updatedAt > remote.updatedAt + 1000) {
      mergedMap.set(loc.id, loc);
      toUpload.push(loc);
    }
  }

  const merged = Array.from(mergedMap.values()).sort(
    (a, b) => b.updatedAt - a.updatedAt,
  );
  return { merged, toUpload };
}

