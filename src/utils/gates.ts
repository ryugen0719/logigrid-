import type {
  CircuitNode,
  GateDefinition,
  GateType,
  PortSpec,
} from '../types/circuit';

export const GRID_SIZE = 20;

export const GATE_ORDER: GateType[] = [
  'INPUT',
  'OUTPUT',
  'HEX7SEG',
  'AND',
  'OR',
  'NOT',
  'NAND',
  'NOR',
  'XOR',
  'XNOR',
  'CLOCK',
  'DFF',
  'MUX2',
  'ADDER',
];

export const GATE_DEFINITIONS: Record<
  GateType,
  GateDefinition & { japaneseName: string; shortHint: string }
> = {
  INPUT: {
    type: 'INPUT',
    label: 'INPUT',
    japaneseName: '入力スイッチ',
    shortHint: '0/1を切替',
    category: 'io',
    description: 'タップして信号 0（OFF）と 1（ON）を切り替える入力スイッチです。',
    width: 120,
    height: 80,
    ports: [{ id: 'out0', direction: 'out', label: 'OUT', dx: 120, dy: 40 }],
  },
  CLOCK: {
    type: 'CLOCK',
    label: 'CLOCK',
    japaneseName: 'クロック発信器',
    shortHint: '自動で0/1',
    category: 'advanced',
    description: '一定間隔で 0 と 1 を交互に出力する信号源です。カウンタなどの順序回路に使います。',
    width: 120,
    height: 80,
    ports: [{ id: 'out0', direction: 'out', label: 'CLK', dx: 120, dy: 40 }],
  },
  OUTPUT: {
    type: 'OUTPUT',
    label: 'OUTPUT',
    japaneseName: '出力ランプ',
    shortHint: '結果を表示',
    category: 'io',
    description: '回路の計算結果（0 または 1）を光って表示する出力部品です。',
    width: 120,
    height: 80,
    ports: [{ id: 'in0', direction: 'in', label: 'IN', dx: 0, dy: 40 }],
  },
  HEX7SEG: {
    type: 'HEX7SEG',
    label: '4bit 7SEG',
    japaneseName: '4bit 7セグ表示器',
    shortHint: '0〜F表示',
    category: 'io',
    description: '4つの入力（8・4・2・1）の2進数を 0〜F の7セグメント数字で表示します。',
    width: 120,
    height: 120,
    ports: [
      { id: 'in3', direction: 'in', label: '8', dx: 0, dy: 40 },
      { id: 'in2', direction: 'in', label: '4', dx: 0, dy: 60 },
      { id: 'in1', direction: 'in', label: '2', dx: 0, dy: 80 },
      { id: 'in0', direction: 'in', label: '1', dx: 0, dy: 100 },
    ],
  },
  AND: {
    type: 'AND',
    label: 'AND',
    japaneseName: '論理積 (AND)',
    shortHint: '両方1で1',
    category: 'basic',
    description: '入力 A と B の両方が 1 のときだけ 1 を出力します。',
    width: 120,
    height: 80,
    ports: [
      { id: 'in0', direction: 'in', label: 'A', dx: 0, dy: 20 },
      { id: 'in1', direction: 'in', label: 'B', dx: 0, dy: 60 },
      { id: 'out0', direction: 'out', label: 'Y', dx: 120, dy: 40 },
    ],
  },
  OR: {
    type: 'OR',
    label: 'OR',
    japaneseName: '論理和 (OR)',
    shortHint: 'どちらかで1',
    category: 'basic',
    description: '入力 A または B のどちらか一方でも 1 なら 1 を出力します。',
    width: 120,
    height: 80,
    ports: [
      { id: 'in0', direction: 'in', label: 'A', dx: 0, dy: 20 },
      { id: 'in1', direction: 'in', label: 'B', dx: 0, dy: 60 },
      { id: 'out0', direction: 'out', label: 'Y', dx: 120, dy: 40 },
    ],
  },
  NOT: {
    type: 'NOT',
    label: 'NOT',
    japaneseName: '否定 (NOT)',
    shortHint: '0と1を反転',
    category: 'basic',
    description: '入力信号を逆（0 → 1、1 → 0）に反転して出力します。',
    width: 120,
    height: 80,
    ports: [
      { id: 'in0', direction: 'in', label: 'A', dx: 0, dy: 40 },
      { id: 'out0', direction: 'out', label: 'Y', dx: 120, dy: 40 },
    ],
  },
  NAND: {
    type: 'NAND',
    label: 'NAND',
    japaneseName: '否定論理積 (NAND)',
    shortHint: '両方1で0',
    category: 'basic',
    description: 'AND の出力を反転します。両方 1 のときだけ 0 になります。',
    width: 120,
    height: 80,
    ports: [
      { id: 'in0', direction: 'in', label: 'A', dx: 0, dy: 20 },
      { id: 'in1', direction: 'in', label: 'B', dx: 0, dy: 60 },
      { id: 'out0', direction: 'out', label: 'Y', dx: 120, dy: 40 },
    ],
  },
  NOR: {
    type: 'NOR',
    label: 'NOR',
    japaneseName: '否定論理和 (NOR)',
    shortHint: '両方0で1',
    category: 'basic',
    description: 'OR の出力を反転します。両方 0 のときだけ 1 になります。',
    width: 120,
    height: 80,
    ports: [
      { id: 'in0', direction: 'in', label: 'A', dx: 0, dy: 20 },
      { id: 'in1', direction: 'in', label: 'B', dx: 0, dy: 60 },
      { id: 'out0', direction: 'out', label: 'Y', dx: 120, dy: 40 },
    ],
  },
  XOR: {
    type: 'XOR',
    label: 'XOR',
    japaneseName: '排他的論理和 (XOR)',
    shortHint: '異なるとき1',
    category: 'basic',
    description: '2つの入力が異なる（0と1）ときだけ 1 を出力します。',
    width: 120,
    height: 80,
    ports: [
      { id: 'in0', direction: 'in', label: 'A', dx: 0, dy: 20 },
      { id: 'in1', direction: 'in', label: 'B', dx: 0, dy: 60 },
      { id: 'out0', direction: 'out', label: 'Y', dx: 120, dy: 40 },
    ],
  },
  XNOR: {
    type: 'XNOR',
    label: 'XNOR',
    japaneseName: '一致回路 (XNOR)',
    shortHint: '同じとき1',
    category: 'basic',
    description: '2つの入力が同じ（両方0または両方1）とき 1 を出力します。',
    width: 120,
    height: 80,
    ports: [
      { id: 'in0', direction: 'in', label: 'A', dx: 0, dy: 20 },
      { id: 'in1', direction: 'in', label: 'B', dx: 0, dy: 60 },
      { id: 'out0', direction: 'out', label: 'Y', dx: 120, dy: 40 },
    ],
  },
  DFF: {
    type: 'DFF',
    label: 'D-FF',
    japaneseName: 'Dフリップフロップ',
    shortHint: '1bit記憶',
    category: 'advanced',
    description: 'CLK が 0→1 に変わる瞬間の入力 D を記憶し続けます。メモリやカウンタの基本部品です。',
    width: 140,
    height: 100,
    ports: [
      { id: 'in0', direction: 'in', label: 'D', dx: 0, dy: 40 },
      { id: 'in1', direction: 'in', label: 'CLK', dx: 0, dy: 60 },
      { id: 'in2', direction: 'in', label: 'RST', dx: 0, dy: 80 },
      { id: 'out0', direction: 'out', label: 'Q', dx: 140, dy: 40 },
      { id: 'out1', direction: 'out', label: 'Q̄', dx: 140, dy: 80 },
    ],
  },
  MUX2: {
    type: 'MUX2',
    label: 'MUX 2:1',
    japaneseName: '2:1 セレクタ (MUX)',
    shortHint: '入力を切替',
    category: 'advanced',
    description: '選択信号 S が 0 なら A、1 なら B を出力 Y に切り替えます。データ経路の選択に使います。',
    width: 140,
    height: 100,
    ports: [
      { id: 'in0', direction: 'in', label: 'A', dx: 0, dy: 40 },
      { id: 'in1', direction: 'in', label: 'B', dx: 0, dy: 60 },
      { id: 'in2', direction: 'in', label: 'S', dx: 0, dy: 80 },
      { id: 'out0', direction: 'out', label: 'Y', dx: 140, dy: 60 },
    ],
  },
  ADDER: {
    type: 'ADDER',
    label: 'FULL ADD',
    japaneseName: '1bit 全加算器',
    shortHint: '1bit足し算',
    category: 'advanced',
    description: 'A・B と桁上がり Cin を足し、和 (S) と次の桁上がり (Cout) を出力します。つなぐと多ビット加算器になります。',
    width: 140,
    height: 100,
    ports: [
      { id: 'in0', direction: 'in', label: 'A', dx: 0, dy: 40 },
      { id: 'in1', direction: 'in', label: 'B', dx: 0, dy: 60 },
      { id: 'in2', direction: 'in', label: 'Cin', dx: 0, dy: 80 },
      { id: 'out0', direction: 'out', label: 'S', dx: 140, dy: 40 },
      { id: 'out1', direction: 'out', label: 'Cout', dx: 140, dy: 80 },
    ],
  },
  REROUTE: {
    type: 'REROUTE',
    label: '中継点',
    japaneseName: '配線の中継点 (Reroute)',
    shortHint: '配線を分岐・整理',
    category: 'wiring',
    description: '配線の途中に置く中継点です。1本の信号を複数の出力先へすっきり分岐・整理できます。',
    width: 40,
    height: 40,
    ports: [
      { id: 'in0', direction: 'in', label: 'IN', dx: 20, dy: 20 },
      { id: 'out0', direction: 'out', label: 'OUT', dx: 20, dy: 20 },
    ],
  },
  CUSTOM: {
    type: 'CUSTOM',
    label: 'BLOCK',
    japaneseName: '機能ブロック (IC)',
    shortHint: 'カスタムIC',
    category: 'advanced',
    description: '複数の部品を1つにまとめたカスタムICブロックです。ライブラリに保存して他の回路でも再利用できます。',
    width: 160,
    height: 80,
    ports: [],
  },
};

export type PaletteTabCategory =
  | 'starter'
  | 'io'
  | 'basic'
  | 'advanced'
  | 'custom'
  | 'all';

/**
 * Returns the ordered gates displayed for each component palette tab.
 * `starter` (default) presents the approachable high-school core kit (I/O + Basic gates)
 * without overwhelming beginners with sequential/IC components, while `advanced`, `custom`,
 * and `all` unlock deeper digital-circuit building blocks on demand.
 */
export function getGatesForPaletteTab(tab: PaletteTabCategory): GateType[] {
  if (tab === 'all') return GATE_ORDER;
  if (tab === 'starter') {
    return GATE_ORDER.filter((type) => {
      const cat = GATE_DEFINITIONS[type].category;
      return cat === 'io' || cat === 'basic';
    });
  }
  if (tab === 'io') {
    return GATE_ORDER.filter((type) => GATE_DEFINITIONS[type].category === 'io');
  }
  if (tab === 'basic') {
    return GATE_ORDER.filter((type) => GATE_DEFINITIONS[type].category === 'basic');
  }
  if (tab === 'advanced') {
    return GATE_ORDER.filter((type) => GATE_DEFINITIONS[type].category === 'advanced');
  }
  return [];
}

export function getNodeDefinition(
  node: CircuitNode,
): GateDefinition & { japaneseName: string; shortHint: string } {
  const base = GATE_DEFINITIONS[node.type];
  if (node.type !== 'CUSTOM' || !node.custom) {
    return base;
  }

  const inCount = node.custom.inputs.length;
  const outCount = node.custom.outputs.length;
  const maxPins = Math.max(inCount, outCount, 1);
  const pinStep = GRID_SIZE;
  const topSpace = GRID_SIZE * 2;
  const bottomSpace = GRID_SIZE;
  const rawHeight = topSpace + (maxPins - 1) * pinStep + bottomSpace;
  const height = Math.max(80, Math.ceil(rawHeight / GRID_SIZE) * GRID_SIZE);
  const maxInLabel = node.custom.inputs.reduce((m, p) => Math.max(m, p.label.length), 0);
  const maxOutLabel = node.custom.outputs.reduce((m, p) => Math.max(m, p.label.length), 0);
  const rawWidth = 104 + (maxInLabel + maxOutLabel) * 7;
  const width = Math.max(160, Math.ceil(rawWidth / GRID_SIZE) * GRID_SIZE);

  const computePinYs = (count: number): number[] => {
    if (count <= 0) return [];
    const offsetSteps = Math.floor((maxPins - count) / 2);
    return Array.from(
      { length: count },
      (_, idx) => topSpace + (offsetSteps + idx) * pinStep,
    );
  };

  const inYs = computePinYs(inCount);
  const outYs = computePinYs(outCount);

  const ports: PortSpec[] = [
    ...node.custom.inputs.map((m, i) => ({
      id: m.portId,
      direction: 'in' as const,
      label: m.label,
      dx: 0,
      dy: inYs[i],
    })),
    ...node.custom.outputs.map((m, i) => ({
      id: m.portId,
      direction: 'out' as const,
      label: m.label,
      dx: width,
      dy: outYs[i],
    })),
  ];

  return {
    ...base,
    label: node.custom.title || '機能ブロック',
    japaneseName: node.custom.title || '機能ブロック',
    description: node.custom.memo || base.description,
    width,
    height,
    ports,
  };
}

export function getPortSpec(type: GateType, portId: string): PortSpec | undefined {
  return GATE_DEFINITIONS[type].ports.find((p) => p.id === portId);
}

export function getNodePortSpec(node: CircuitNode, portId: string): PortSpec | undefined {
  return getNodeDefinition(node).ports.find((p) => p.id === portId);
}

export function evaluateGate(type: GateType, inputs: (0 | 1)[], ownValue?: 0 | 1): 0 | 1 {
  const a = inputs[0] ?? 0;
  const b = inputs[1] ?? 0;
  const c = inputs[2] ?? 0;

  switch (type) {
    case 'INPUT':
    case 'CLOCK':
      return ownValue === 1 ? 1 : 0;
    case 'OUTPUT':
    case 'REROUTE':
      return a;
    case 'HEX7SEG':
    case 'CUSTOM':
      return inputs.some((v) => v === 1) ? 1 : 0;
    case 'AND':
      return a === 1 && b === 1 ? 1 : 0;
    case 'OR':
      return a === 1 || b === 1 ? 1 : 0;
    case 'NOT':
      return a === 1 ? 0 : 1;
    case 'NAND':
      return a === 1 && b === 1 ? 0 : 1;
    case 'NOR':
      return a === 1 || b === 1 ? 0 : 1;
    case 'XOR':
      return a !== b ? 1 : 0;
    case 'XNOR':
      return a === b ? 1 : 0;
    case 'MUX2':
      return c === 1 ? b : a;
    case 'ADDER':
      return ((a + b + c) & 1) as 0 | 1;
    case 'DFF':
      return ownValue === 1 ? 1 : 0;
  }
}

export function evaluateFullAdder(
  a: 0 | 1,
  b: 0 | 1,
  cin: 0 | 1,
): { sum: 0 | 1; cout: 0 | 1 } {
  const total = a + b + cin;
  return {
    sum: (total & 1) as 0 | 1,
    cout: (total >= 2 ? 1 : 0) as 0 | 1,
  };
}

export interface SevenSegState {
  value: number;
  hex: string;
  binary: string;
  /** Segment states [a, b, c, d, e, f, g] */
  segments: [boolean, boolean, boolean, boolean, boolean, boolean, boolean];
}

// Standard hex 7-segment table [a, b, c, d, e, f, g]
const SEVEN_SEG_TABLE: [boolean, boolean, boolean, boolean, boolean, boolean, boolean][] = [
  [true, true, true, true, true, true, false], // 0
  [false, true, true, false, false, false, false], // 1
  [true, true, false, true, true, false, true], // 2
  [true, true, true, true, false, false, true], // 3
  [false, true, true, false, false, true, true], // 4
  [true, false, true, true, false, true, true], // 5
  [true, false, true, true, true, true, true], // 6
  [true, true, true, false, false, false, false], // 7
  [true, true, true, true, true, true, true], // 8
  [true, true, true, true, false, true, true], // 9
  [true, true, true, false, true, true, true], // A
  [false, false, true, true, true, true, true], // b
  [true, false, false, true, true, true, false], // C
  [false, true, true, true, true, false, true], // d
  [true, false, false, true, true, true, true], // E
  [true, false, false, false, true, true, true], // F
];

export function computeSevenSeg(
  b8: 0 | 1,
  b4: 0 | 1,
  b2: 0 | 1,
  b1: 0 | 1,
): SevenSegState {
  const value = (b8 << 3) | (b4 << 2) | (b2 << 1) | b1;
  return {
    value,
    hex: value.toString(16).toUpperCase(),
    binary: `${b8}${b4}${b2}${b1}`,
    segments: SEVEN_SEG_TABLE[value] ?? SEVEN_SEG_TABLE[0],
  };
}
