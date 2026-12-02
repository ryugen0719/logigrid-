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
];

export const GATE_DEFINITIONS: Record<
  GateType,
  GateDefinition & { japaneseName: string; shortHint: string }
> = {
  INPUT: {
    type: 'INPUT',
    label: 'INPUT',
    japaneseName: '入力スイッチ',
    shortHint: 'タップで0/1',
    category: 'io',
    description: 'タップして信号 0（OFF）と 1（ON）を切り替える入力スイッチです。',
    width: 102,
    height: 64,
    ports: [{ id: 'out0', direction: 'out', label: 'OUT', dx: 102, dy: 32 }],
  },
  OUTPUT: {
    type: 'OUTPUT',
    label: 'OUTPUT',
    japaneseName: '出力ランプ',
    shortHint: '結果を表示',
    category: 'io',
    description: '回路の計算結果（0 または 1）を光って表示する出力部品です。',
    width: 102,
    height: 64,
    ports: [{ id: 'in0', direction: 'in', label: 'IN', dx: 0, dy: 32 }],
  },
  HEX7SEG: {
    type: 'HEX7SEG',
    label: '4bit 7SEG',
    japaneseName: '4bit 7セグ表示器',
    shortHint: '0〜F表示',
    category: 'io',
    description: '4つの入力（8・4・2・1）の2進数を 0〜F の7セグメント数字で表示します。',
    width: 112,
    height: 120,
    ports: [
      { id: 'in3', direction: 'in', label: '8', dx: 0, dy: 24 },
      { id: 'in2', direction: 'in', label: '4', dx: 0, dy: 48 },
      { id: 'in1', direction: 'in', label: '2', dx: 0, dy: 72 },
      { id: 'in0', direction: 'in', label: '1', dx: 0, dy: 96 },
    ],
  },
  AND: {
    type: 'AND',
    label: 'AND',
    japaneseName: '論理積 (AND)',
    shortHint: '両方1で1',
    category: 'basic',
    description: '入力 A と B の両方が 1 のときだけ 1 を出力します。',
    width: 116,
    height: 70,
    ports: [
      { id: 'in0', direction: 'in', label: 'A', dx: 0, dy: 21 },
      { id: 'in1', direction: 'in', label: 'B', dx: 0, dy: 49 },
      { id: 'out0', direction: 'out', label: 'Y', dx: 116, dy: 35 },
    ],
  },
  OR: {
    type: 'OR',
    label: 'OR',
    japaneseName: '論理和 (OR)',
    shortHint: 'どちらかで1',
    category: 'basic',
    description: '入力 A または B のどちらか一方でも 1 なら 1 を出力します。',
    width: 116,
    height: 70,
    ports: [
      { id: 'in0', direction: 'in', label: 'A', dx: 0, dy: 21 },
      { id: 'in1', direction: 'in', label: 'B', dx: 0, dy: 49 },
      { id: 'out0', direction: 'out', label: 'Y', dx: 116, dy: 35 },
    ],
  },
  NOT: {
    type: 'NOT',
    label: 'NOT',
    japaneseName: '否定 (NOT)',
    shortHint: '0と1を反転',
    category: 'basic',
    description: '入力信号を逆（0 → 1、1 → 0）に反転して出力します。',
    width: 112,
    height: 62,
    ports: [
      { id: 'in0', direction: 'in', label: 'A', dx: 0, dy: 31 },
      { id: 'out0', direction: 'out', label: 'Y', dx: 112, dy: 31 },
    ],
  },
  NAND: {
    type: 'NAND',
    label: 'NAND',
    japaneseName: '否定論理積 (NAND)',
    shortHint: '両方1で0',
    category: 'derived',
    description: 'AND の出力を反転します。両方 1 のときだけ 0 になります。',
    width: 120,
    height: 70,
    ports: [
      { id: 'in0', direction: 'in', label: 'A', dx: 0, dy: 21 },
      { id: 'in1', direction: 'in', label: 'B', dx: 0, dy: 49 },
      { id: 'out0', direction: 'out', label: 'Y', dx: 120, dy: 35 },
    ],
  },
  NOR: {
    type: 'NOR',
    label: 'NOR',
    japaneseName: '否定論理和 (NOR)',
    shortHint: '両方0で1',
    category: 'derived',
    description: 'OR の出力を反転します。両方 0 のときだけ 1 になります。',
    width: 120,
    height: 70,
    ports: [
      { id: 'in0', direction: 'in', label: 'A', dx: 0, dy: 21 },
      { id: 'in1', direction: 'in', label: 'B', dx: 0, dy: 49 },
      { id: 'out0', direction: 'out', label: 'Y', dx: 120, dy: 35 },
    ],
  },
  XOR: {
    type: 'XOR',
    label: 'XOR',
    japaneseName: '排他的論理和 (XOR)',
    shortHint: '異なるとき1',
    category: 'derived',
    description: '2つの入力が異なる（0と1）ときだけ 1 を出力します。',
    width: 120,
    height: 70,
    ports: [
      { id: 'in0', direction: 'in', label: 'A', dx: 0, dy: 21 },
      { id: 'in1', direction: 'in', label: 'B', dx: 0, dy: 49 },
      { id: 'out0', direction: 'out', label: 'Y', dx: 120, dy: 35 },
    ],
  },
  XNOR: {
    type: 'XNOR',
    label: 'XNOR',
    japaneseName: '一致回路 (XNOR)',
    shortHint: '同じとき1',
    category: 'derived',
    description: '2つの入力が同じ（両方0または両方1）とき 1 を出力します。',
    width: 120,
    height: 70,
    ports: [
      { id: 'in0', direction: 'in', label: 'A', dx: 0, dy: 21 },
      { id: 'in1', direction: 'in', label: 'B', dx: 0, dy: 49 },
      { id: 'out0', direction: 'out', label: 'Y', dx: 120, dy: 35 },
    ],
  },
  CUSTOM: {
    type: 'CUSTOM',
    label: 'BLOCK',
    japaneseName: '機能ブロック',
    shortHint: 'まとめ回路',
    category: 'derived',
    description: '複数の部品を1つにまとめたカスタム機能ブロックです。いつでも元の部品へ展開できます。',
    width: 144,
    height: 84,
    ports: [],
  },
};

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
  const pinStep = 24;
  const topSpace = 34;
  const bottomSpace = 18;
  const height = Math.max(82, topSpace + (maxPins - 1) * pinStep + bottomSpace);
  const maxInLabel = node.custom.inputs.reduce((m, p) => Math.max(m, p.label.length), 0);
  const maxOutLabel = node.custom.outputs.reduce((m, p) => Math.max(m, p.label.length), 0);
  const width = Math.max(148, 100 + (maxInLabel + maxOutLabel) * 7);

  const computePinYs = (count: number): number[] => {
    if (count <= 0) return [];
    if (count === 1) return [Math.round(topSpace + ((maxPins - 1) * pinStep) / 2)];
    const totalSpan = (maxPins - 1) * pinStep;
    const mySpan = (count - 1) * pinStep;
    const startY = topSpace + (totalSpan - mySpan) / 2;
    return Array.from({ length: count }, (_, idx) => Math.round(startY + idx * pinStep));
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

  switch (type) {
    case 'INPUT':
      return ownValue === 1 ? 1 : 0;
    case 'OUTPUT':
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
