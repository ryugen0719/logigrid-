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
  'LEDMATRIX',
  'AND',
  'OR',
  'NOT',
  'NAND',
  'NOR',
  'XOR',
  'XNOR',
  'CLOCK',
  'DFF',
  'REG4',
  'ROM16',
  'MUX2',
  'ADDER',
  'ALU4',
  'DEC24',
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
  LEDMATRIX: {
    type: 'LEDMATRIX',
    label: '4×4 LED',
    japaneseName: '4×4 ドットマトリクスLED',
    shortHint: '4×4発光表示',
    category: 'io',
    description: '行(R0〜R3)と列(C0〜C3)がともに 1 になる交点の LED が点灯する 4×4 マトリクス表示器です。',
    width: 160,
    height: 200,
    ports: [
      { id: 'r0', direction: 'in', label: 'R0', dx: 0, dy: 40 },
      { id: 'r1', direction: 'in', label: 'R1', dx: 0, dy: 60 },
      { id: 'r2', direction: 'in', label: 'R2', dx: 0, dy: 80 },
      { id: 'r3', direction: 'in', label: 'R3', dx: 0, dy: 100 },
      { id: 'c0', direction: 'in', label: 'C0', dx: 0, dy: 120 },
      { id: 'c1', direction: 'in', label: 'C1', dx: 0, dy: 140 },
      { id: 'c2', direction: 'in', label: 'C2', dx: 0, dy: 160 },
      { id: 'c3', direction: 'in', label: 'C3', dx: 0, dy: 180 },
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
  REG4: {
    type: 'REG4',
    label: '4bit REG',
    japaneseName: '4bit レジスタ',
    shortHint: '4bit記憶',
    category: 'advanced',
    description: 'WE=1 かつ CLK の立ち上がりで 4bit 入力 (D3〜D0) を一括記憶します。RST=1 で即座に 0 に初期化します。',
    width: 140,
    height: 180,
    ports: [
      { id: 'd3', direction: 'in', label: 'D3', dx: 0, dy: 40 },
      { id: 'd2', direction: 'in', label: 'D2', dx: 0, dy: 60 },
      { id: 'd1', direction: 'in', label: 'D1', dx: 0, dy: 80 },
      { id: 'd0', direction: 'in', label: 'D0', dx: 0, dy: 100 },
      { id: 'we', direction: 'in', label: 'WE', dx: 0, dy: 120 },
      { id: 'clk', direction: 'in', label: 'CLK', dx: 0, dy: 140 },
      { id: 'rst', direction: 'in', label: 'RST', dx: 0, dy: 160 },
      { id: 'q3', direction: 'out', label: 'Q3', dx: 140, dy: 40 },
      { id: 'q2', direction: 'out', label: 'Q2', dx: 140, dy: 60 },
      { id: 'q1', direction: 'out', label: 'Q1', dx: 140, dy: 80 },
      { id: 'q0', direction: 'out', label: 'Q0', dx: 140, dy: 100 },
    ],
  },
  ROM16: {
    type: 'ROM16',
    label: '16×8 ROM',
    japaneseName: '16×8bit プログラムROM',
    shortHint: '16語メモリ',
    category: 'advanced',
    description: '4bit アドレス (A3〜A0) に対応する 8bit 命令・データ (D7〜D0) を読み出します。インスペクタから中身を自由に書き換えられます。',
    width: 160,
    height: 200,
    ports: [
      { id: 'a3', direction: 'in', label: 'A3', dx: 0, dy: 40 },
      { id: 'a2', direction: 'in', label: 'A2', dx: 0, dy: 80 },
      { id: 'a1', direction: 'in', label: 'A1', dx: 0, dy: 120 },
      { id: 'a0', direction: 'in', label: 'A0', dx: 0, dy: 160 },
      { id: 'd7', direction: 'out', label: 'D7', dx: 160, dy: 40 },
      { id: 'd6', direction: 'out', label: 'D6', dx: 160, dy: 60 },
      { id: 'd5', direction: 'out', label: 'D5', dx: 160, dy: 80 },
      { id: 'd4', direction: 'out', label: 'D4', dx: 160, dy: 100 },
      { id: 'd3', direction: 'out', label: 'D3', dx: 160, dy: 120 },
      { id: 'd2', direction: 'out', label: 'D2', dx: 160, dy: 140 },
      { id: 'd1', direction: 'out', label: 'D1', dx: 160, dy: 160 },
      { id: 'd0', direction: 'out', label: 'D0', dx: 160, dy: 180 },
    ],
  },
  ALU4: {
    type: 'ALU4',
    label: '4bit ALU',
    japaneseName: '4bit 演算器 (ALU)',
    shortHint: '加減算・論理',
    category: 'advanced',
    description: '2つの 4bit 数値 A・B に対し、OP(00:加算 / 01:減算 / 10:XOR / 11:AND) を実行し、結果 Y と桁上げ C・ゼロ Z フラグを出力します。',
    width: 160,
    height: 240,
    ports: [
      { id: 'a3', direction: 'in', label: 'A3', dx: 0, dy: 40 },
      { id: 'a2', direction: 'in', label: 'A2', dx: 0, dy: 60 },
      { id: 'a1', direction: 'in', label: 'A1', dx: 0, dy: 80 },
      { id: 'a0', direction: 'in', label: 'A0', dx: 0, dy: 100 },
      { id: 'b3', direction: 'in', label: 'B3', dx: 0, dy: 120 },
      { id: 'b2', direction: 'in', label: 'B2', dx: 0, dy: 140 },
      { id: 'b1', direction: 'in', label: 'B1', dx: 0, dy: 160 },
      { id: 'b0', direction: 'in', label: 'B0', dx: 0, dy: 180 },
      { id: 'op1', direction: 'in', label: 'OP1', dx: 0, dy: 200 },
      { id: 'op0', direction: 'in', label: 'OP0', dx: 0, dy: 220 },
      { id: 'y3', direction: 'out', label: 'Y3', dx: 160, dy: 40 },
      { id: 'y2', direction: 'out', label: 'Y2', dx: 160, dy: 60 },
      { id: 'y1', direction: 'out', label: 'Y1', dx: 160, dy: 80 },
      { id: 'y0', direction: 'out', label: 'Y0', dx: 160, dy: 100 },
      { id: 'cout', direction: 'out', label: 'C', dx: 160, dy: 160 },
      { id: 'zero', direction: 'out', label: 'Z', dx: 160, dy: 200 },
    ],
  },
  DEC24: {
    type: 'DEC24',
    label: 'DEC 2:4',
    japaneseName: '2→4 デコーダ',
    shortHint: '2bit選択展開',
    category: 'advanced',
    description: '2bit 入力 (A1, A0) の値 0〜3 に対応する出力 Y0〜Y3 の 1 本だけを 1 にします。',
    width: 140,
    height: 120,
    ports: [
      { id: 'in1', direction: 'in', label: 'A1', dx: 0, dy: 40 },
      { id: 'in0', direction: 'in', label: 'A0', dx: 0, dy: 80 },
      { id: 'out0', direction: 'out', label: 'Y0', dx: 140, dy: 40 },
      { id: 'out1', direction: 'out', label: 'Y1', dx: 140, dy: 60 },
      { id: 'out2', direction: 'out', label: 'Y2', dx: 140, dy: 80 },
      { id: 'out3', direction: 'out', label: 'Y3', dx: 140, dy: 100 },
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
    case 'LEDMATRIX':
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
    case 'REG4':
    case 'ROM16':
    case 'ALU4':
    case 'DEC24':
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

export interface Alu4Result {
  y3: 0 | 1;
  y2: 0 | 1;
  y1: 0 | 1;
  y0: 0 | 1;
  cout: 0 | 1;
  zero: 0 | 1;
  value: number;
  opName: 'ADD' | 'SUB' | 'XOR' | 'AND';
}

export function evaluateAlu4(
  a3: 0 | 1,
  a2: 0 | 1,
  a1: 0 | 1,
  a0: 0 | 1,
  b3: 0 | 1,
  b2: 0 | 1,
  b1: 0 | 1,
  b0: 0 | 1,
  op1: 0 | 1,
  op0: 0 | 1,
): Alu4Result {
  const a = (a3 << 3) | (a2 << 2) | (a1 << 1) | a0;
  const b = (b3 << 3) | (b2 << 2) | (b1 << 1) | b0;
  const op = (op1 << 1) | op0;

  let value = 0;
  let cout: 0 | 1 = 0;
  let opName: Alu4Result['opName'] = 'ADD';

  if (op === 0) {
    opName = 'ADD';
    const sum = a + b;
    value = sum & 0xf;
    cout = sum > 15 ? 1 : 0;
  } else if (op === 1) {
    opName = 'SUB';
    const diff = a - b;
    value = diff & 0xf;
    cout = a < b ? 1 : 0;
  } else if (op === 2) {
    opName = 'XOR';
    value = (a ^ b) & 0xf;
    cout = 0;
  } else {
    opName = 'AND';
    value = (a & b) & 0xf;
    cout = 0;
  }

  return {
    y3: ((value >> 3) & 1) as 0 | 1,
    y2: ((value >> 2) & 1) as 0 | 1,
    y1: ((value >> 1) & 1) as 0 | 1,
    y0: (value & 1) as 0 | 1,
    cout,
    zero: value === 0 ? 1 : 0,
    value,
    opName,
  };
}

export function evaluateDec24(
  a1: 0 | 1,
  a0: 0 | 1,
): { out0: 0 | 1; out1: 0 | 1; out2: 0 | 1; out3: 0 | 1; selected: number } {
  const idx = (a1 << 1) | a0;
  return {
    out0: idx === 0 ? 1 : 0,
    out1: idx === 1 ? 1 : 0,
    out2: idx === 2 ? 1 : 0,
    out3: idx === 3 ? 1 : 0,
    selected: idx,
  };
}

/**
 * Default 16-byte LogiCPU-4 ROM program:
 * Computes Fibonacci (1, 1, 2, 3, 5, 8, 13[D]) -> Carry overflow -> Countdown loop (C -> 9 -> 6 -> 3 -> 0) -> Conditional branch JZ 0x0!
 */
export const DEFAULT_ROM16_DATA: number[] = [
  0x01, // 0: LDI A, 1
  0x11, // 1: LDI B, 1
  0x20, // 2: ADD A, B  -> A=2
  0x30, // 3: ADD B, A  -> B=3
  0x20, // 4: ADD A, B  -> A=5
  0x30, // 5: ADD B, A  -> B=8
  0x20, // 6: ADD A, B  -> A=13 (0xD)
  0x30, // 7: ADD B, A  -> B=5, C=1 (overflow!)
  0x0c, // 8: LDI A, C (12)
  0x13, // 9: LDI B, 3
  0x40, // A: SUB A, B  -> A=9, 6, 3, 0 (Z=1)
  0xc0, // B: JZ  0x0   -> Branch to 0 when Z=1
  0x8a, // C: JMP 0xA   -> Repeat subtraction loop
  0x00, // D: LDI A, 0
  0x00, // E: LDI A, 0
  0x80, // F: JMP 0x0
];

export const CPU_ROM_PRESETS: Array<{
  id: string;
  name: string;
  description: string;
  data: number[];
}> = [
  {
    id: 'fibonacci_loop',
    name: 'フィボナッチ＆減算ループ',
    description: '1→1→2→3→5→8→D を計算後、C→9→6→3→0 の条件分岐ループを実行',
    data: [...DEFAULT_ROM16_DATA],
  },
  {
    id: 'powers_of_two',
    name: '2の累乗シフト (1→2→4→8)',
    description: '加算でビットを左シフトし、桁あふれ・ゼロ判定で自動リセット',
    data: [
      0x01, // 0: LDI A, 1
      0x11, // 1: LDI B, 1
      0x20, // 2: ADD A, B (A=2)
      0x12, // 3: LDI B, 2
      0x20, // 4: ADD A, B (A=4)
      0x14, // 5: LDI B, 4
      0x20, // 6: ADD A, B (A=8)
      0x18, // 7: LDI B, 8
      0x20, // 8: ADD A, B (A=0, C=1, Z=1)
      0xc0, // 9: JZ 0x0
      0x80, // A: JMP 0x0
      0x00, 0x00, 0x00, 0x00, 0x80,
    ],
  },
  {
    id: 'xor_bitwise',
    name: 'XOR・AND ビット演算デモ',
    description: 'マスク値との XOR・AND 演算でビットパターンを高速に反転・抽出',
    data: [
      0x0a, // 0: LDI A, 0xA (1010)
      0x15, // 1: LDI B, 0x5 (0101)
      0x60, // 2: XOR A, B (A=F: 1111)
      0x13, // 3: LDI B, 0x3 (0011)
      0x60, // 4: XOR A, B (A=C: 1100)
      0x19, // 5: LDI B, 0x9 (1001)
      0x60, // 6: XOR A, B (A=5: 0101)
      0x1a, // 7: LDI B, 0xA (1010)
      0x70, // 8: AND A, B (A=0, Z=1)
      0xc0, // 9: JZ 0x0
      0x80, // A: JMP 0x0
      0x00, 0x00, 0x00, 0x00, 0x80,
    ],
  },
];

export function sanitizeRomData(raw?: number[]): number[] {
  const out = new Array<number>(16);
  for (let i = 0; i < 16; i += 1) {
    const v = Array.isArray(raw) && typeof raw[i] === 'number' && Number.isFinite(raw[i])
      ? Math.floor(raw[i]) & 0xff
      : DEFAULT_ROM16_DATA[i];
    out[i] = v;
  }
  return out;
}

export function disassembleCpuInstruction(byte: number): string {
  const b = byte & 0xff;
  const op = (b >> 4) & 0xf;
  const imm = (b & 0xf).toString(16).toUpperCase();
  if ((op & 0x8) !== 0) {
    return (op & 0x4) !== 0 ? `JZ ${imm}` : `JMP ${imm}`;
  }
  switch (op) {
    case 0:
      return `LDI A,${imm}`;
    case 1:
      return `LDI B,${imm}`;
    case 2:
      return 'ADD A,B';
    case 3:
      return 'ADD B,A';
    case 4:
      return 'SUB A,B';
    case 5:
      return 'SUB B,A';
    case 6:
      return 'XOR A,B';
    case 7:
      return 'AND A,B';
    default:
      return `OP ${b.toString(16).toUpperCase().padStart(2, '0')}`;
  }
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
