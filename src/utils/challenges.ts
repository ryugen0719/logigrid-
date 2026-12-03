import type {
  ChallengeDefinition,
  ChallengeGradeResult,
  ChallengeLevelMeta,
  ChallengeProgressMap,
  ChallengeProgressRecord,
  ChallengeTruthRowResult,
} from '../types/challenge';
import type { CircuitNode, CircuitWire, GateType } from '../types/circuit';
import { GATE_DEFINITIONS } from './gates';
import { simulateCircuit } from './simulation';

export const CHALLENGE_LEVELS: ChallengeLevelMeta[] = [
  {
    level: 1,
    label: 'Lv.1 基礎ゲート',
    shortLabel: 'Lv.1 基礎',
    description: 'NOT・AND・ORの基本動作と配線を身につける',
  },
  {
    level: 2,
    label: 'Lv.2 組み合わせ応用',
    shortLabel: 'Lv.2 応用',
    description: '複数ゲートや使用制限のもとで論理を組み立てる',
  },
  {
    level: 3,
    label: 'Lv.3 演算と選択',
    shortLabel: 'Lv.3 演算',
    description: '加算・多数決・データ選択など実用回路を構成する',
  },
  {
    level: 4,
    label: 'Lv.4 設計チャレンジ',
    shortLabel: 'Lv.4 上級',
    description: '全加算器・NAND万能性・2bit比較など最小構成に挑む',
  },
];

const CHALLENGE_ALLOWED_BASE_GATES: GateType[] = [
  'AND',
  'OR',
  'NOT',
  'NAND',
  'NOR',
  'XOR',
  'XNOR',
  'MUX2',
  'ADDER',
];

export const CHALLENGES: ChallengeDefinition[] = [
  // ---------------------------------------------------------------------------
  // Lv.1 基礎ゲート
  // ---------------------------------------------------------------------------
  {
    id: 'ch_lv1_not',
    slug: 'invert-signal',
    level: 1,
    order: 1,
    title: '反転スイッチ (NOT)',
    summary: '入力 A の 0 と 1 を逆にして出力 Y へつなぐ基本課題',
    mission:
      '入力 A が 0 のときに Y = 1、A が 1 のときに Y = 0 となる回路を作成してください。',
    inputs: [{ id: 'ch_in_a', label: 'A', x: 80, y: 180 }],
    outputs: [{ id: 'ch_out_y', label: 'Y', x: 520, y: 180 }],
    expectedOutputs: ({ ch_in_a }) => ({
      ch_out_y: ch_in_a === 1 ? 0 : 1,
    }),
    parGates: 1,
    goodGates: 2,
    hints: [
      '入力の 0 と 1 をそのまま逆転させる基本ゲートが 1 つあります。',
      'NOT ゲートを 1 つ配置し、A → NOT → Y の順に配線してください。',
    ],
  },
  {
    id: 'ch_lv1_and',
    slug: 'double-lock',
    level: 1,
    order: 2,
    title: 'ダブルロック (AND)',
    summary: '2つの鍵 A・B が両方 ON のときだけ解錠する回路',
    mission:
      '入力 A と B の両方が 1 のときだけ出力 Y が 1 になる回路を作成してください。',
    inputs: [
      { id: 'ch_in_a', label: 'A', x: 80, y: 120 },
      { id: 'ch_in_b', label: 'B', x: 80, y: 260 },
    ],
    outputs: [{ id: 'ch_out_y', label: 'Y', x: 520, y: 180 }],
    expectedOutputs: ({ ch_in_a, ch_in_b }) => ({
      ch_out_y: ch_in_a === 1 && ch_in_b === 1 ? 1 : 0,
    }),
    parGates: 1,
    goodGates: 2,
    hints: [
      '「A かつ B」の両条件がそろったときだけ 1 を出すゲートを選びましょう。',
      'AND ゲートを 1 つ置き、A と B を入力端子へ、出力を Y へ配線します。',
    ],
  },
  {
    id: 'ch_lv1_or',
    slug: 'safety-alarm',
    level: 1,
    order: 3,
    title: 'どちらかで点灯 (OR)',
    summary: '2つのセンサ A・B のどちらか一方でも 1 なら警報を出す',
    mission:
      '入力 A または B のどちらか一方（あるいは両方）が 1 のとき出力 Y が 1 になる回路を作成してください。',
    inputs: [
      { id: 'ch_in_a', label: 'A', x: 80, y: 120 },
      { id: 'ch_in_b', label: 'B', x: 80, y: 260 },
    ],
    outputs: [{ id: 'ch_out_y', label: 'Y', x: 520, y: 180 }],
    expectedOutputs: ({ ch_in_a, ch_in_b }) => ({
      ch_out_y: ch_in_a === 1 || ch_in_b === 1 ? 1 : 0,
    }),
    parGates: 1,
    goodGates: 2,
    hints: [
      '「A または B」のどちらかが 1 なら 1 を出力する基本ゲートを使います。',
      'OR ゲートを 1 つ配置し、A・B を入力へ、出力を Y へ接続してください。',
    ],
  },

  // ---------------------------------------------------------------------------
  // Lv.2 組み合わせ応用
  // ---------------------------------------------------------------------------
  {
    id: 'ch_lv2_nand_not',
    slug: 'nand-to-not',
    level: 2,
    order: 4,
    title: 'NANDだけでNOTを作る',
    summary: 'NANDゲートだけを使って入力 A を反転させる',
    mission:
      'NAND ゲートのみを使用して、入力 A の反転（0 → 1、1 → 0）を出力 Y に出してください。',
    inputs: [{ id: 'ch_in_a', label: 'A', x: 80, y: 180 }],
    outputs: [{ id: 'ch_out_y', label: 'Y', x: 520, y: 180 }],
    expectedOutputs: ({ ch_in_a }) => ({
      ch_out_y: ch_in_a === 1 ? 0 : 1,
    }),
    allowedGates: ['NAND'],
    parGates: 1,
    goodGates: 2,
    hints: [
      'NAND の 2 つの入力に「まったく同じ信号」を入れたときの出力を考えてみましょう。',
      'A の出力ポートから 2 本の配線を引き、1 つの NAND の上入力・下入力の両方につなぐと ¬A になります。',
    ],
  },
  {
    id: 'ch_lv2_xor_basic',
    slug: 'different-detector',
    level: 2,
    order: 5,
    title: '不一致チェッカー (基本ゲートでXOR)',
    summary: 'AND・OR・NOT だけで「A と B が異なる」を判定する',
    mission:
      'AND・OR・NOT の基本 3 ゲートのみを使い、A と B が異なるときだけ Y = 1 になる回路を作成してください。',
    inputs: [
      { id: 'ch_in_a', label: 'A', x: 80, y: 120 },
      { id: 'ch_in_b', label: 'B', x: 80, y: 280 },
    ],
    outputs: [{ id: 'ch_out_y', label: 'Y', x: 760, y: 200 }],
    expectedOutputs: ({ ch_in_a, ch_in_b }) => ({
      ch_out_y: ch_in_a !== ch_in_b ? 1 : 0,
    }),
    allowedGates: ['AND', 'OR', 'NOT'],
    parGates: 4,
    goodGates: 5,
    hints: [
      '「どちらか一方が 1（A∨B）」であり、かつ「両方とも 1 ではない（¬(A∧B)）」と言い換えられます。',
      '最小 4 ゲート構成：(A OR B) と NOT(A AND B) の結果を最後の AND でつなぐと XOR が完成します。',
    ],
  },
  {
    id: 'ch_lv2_xnor_basic',
    slug: 'parity-match',
    level: 2,
    order: 6,
    title: '一致チェッカー (同値判定)',
    summary: 'XNOR を使わずに「A と B が同じ値」を判定する',
    mission:
      'XNOR ゲートを使わずに、A と B が同じ（両方 0 または両方 1）のとき Y = 1 になる回路を作成してください。',
    inputs: [
      { id: 'ch_in_a', label: 'A', x: 80, y: 120 },
      { id: 'ch_in_b', label: 'B', x: 80, y: 280 },
    ],
    outputs: [{ id: 'ch_out_y', label: 'Y', x: 640, y: 200 }],
    expectedOutputs: ({ ch_in_a, ch_in_b }) => ({
      ch_out_y: ch_in_a === ch_in_b ? 1 : 0,
    }),
    forbiddenGates: ['XNOR'],
    parGates: 2,
    goodGates: 4,
    hints: [
      '「一致する」は「異なる（XOR）」のちょうど反対の結果になります。',
      'XOR ゲートで A と B の不一致を求め、その出力を NOT ゲートで反転して Y へつなぎましょう。',
    ],
  },

  // ---------------------------------------------------------------------------
  // Lv.3 演算と選択
  // ---------------------------------------------------------------------------
  {
    id: 'ch_lv3_half_adder',
    slug: 'half-adder-build',
    level: 3,
    order: 7,
    title: '半加算器 (Half Adder)',
    summary: '1bit の足し算を行い「和 S」と「桁上げ C」を出力する',
    mission:
      '2 つの 1bit 入力 A・B を足し算し、1 の位（和 S）と 2 の位（桁上げ C）を出力する半加算器を作成してください。',
    inputs: [
      { id: 'ch_in_a', label: 'A', x: 80, y: 120 },
      { id: 'ch_in_b', label: 'B', x: 80, y: 280 },
    ],
    outputs: [
      { id: 'ch_out_s', label: 'S', x: 600, y: 120 },
      { id: 'ch_out_c', label: 'C', x: 600, y: 280 },
    ],
    expectedOutputs: ({ ch_in_a, ch_in_b }) => {
      const sum = ch_in_a + ch_in_b;
      return {
        ch_out_s: (sum & 1) as 0 | 1,
        ch_out_c: (sum >= 2 ? 1 : 0) as 0 | 1,
      };
    },
    forbiddenGates: ['ADDER'],
    parGates: 2,
    goodGates: 5,
    hints: [
      '和 S は「A と B が異なるとき 1」、桁上げ C は「A と B が両方 1 のとき 1」になります。',
      'S = A XOR B、C = A AND B となるように XOR と AND の 2 ゲートへ A・B を分岐配線します。',
    ],
  },
  {
    id: 'ch_lv3_majority3',
    slug: 'majority-3',
    level: 3,
    order: 8,
    title: '3人多数決回路',
    summary: '入力 A・B・C のうち 2 つ以上が 1 のとき出力 Y = 1',
    mission:
      '3 人の投票 A・B・C のうち、過半数（2 つ以上）が 1 のときだけ出力 Y が 1 になる回路を作成してください。',
    inputs: [
      { id: 'ch_in_a', label: 'A', x: 80, y: 80 },
      { id: 'ch_in_b', label: 'B', x: 80, y: 200 },
      { id: 'ch_in_c', label: 'C', x: 80, y: 320 },
    ],
    outputs: [{ id: 'ch_out_y', label: 'Y', x: 760, y: 200 }],
    expectedOutputs: ({ ch_in_a, ch_in_b, ch_in_c }) => ({
      ch_out_y: ch_in_a + ch_in_b + ch_in_c >= 2 ? 1 : 0,
    }),
    forbiddenGates: ['ADDER'],
    parGates: 4,
    goodGates: 5,
    hints: [
      '「A・B が両方 1」または「C が 1 かつ A・B のどちらかが 1」とまとめると部品を減らせます。',
      '最小 4 ゲート構成：(A AND B) OR (C AND (A OR B)) を組むと 4 ゲートで完成します（3組のANDをORする 5 ゲート構成でも合格です）。',
    ],
  },
  {
    id: 'ch_lv3_mux2',
    slug: 'mux-2to1',
    level: 3,
    order: 9,
    title: '2:1 データセレクタ',
    summary: 'MUX2 を使わず選択信号 S で A と B を切り替える',
    mission:
      'MUX2 部品を使わずに、選択信号 S = 0 のときは A、S = 1 のときは B をそのまま出力 Y に通す回路を作成してください。',
    inputs: [
      { id: 'ch_in_a', label: 'A', x: 80, y: 80 },
      { id: 'ch_in_b', label: 'B', x: 80, y: 200 },
      { id: 'ch_in_s', label: 'S', x: 80, y: 320 },
    ],
    outputs: [{ id: 'ch_out_y', label: 'Y', x: 760, y: 200 }],
    expectedOutputs: ({ ch_in_a, ch_in_b, ch_in_s }) => ({
      ch_out_y: ch_in_s === 1 ? ch_in_b : ch_in_a,
    }),
    forbiddenGates: ['MUX2'],
    parGates: 4,
    goodGates: 5,
    hints: [
      'AND ゲートは片方に 1 を入れると信号を通し、0 を入れると遮断する「門（ゲート）」として使えます。',
      'Y = (A AND (NOT S)) OR (B AND S) の形で、NOT 1個・AND 2個・OR 1個を組み合わせてください。',
    ],
  },

  // ---------------------------------------------------------------------------
  // Lv.4 設計チャレンジ
  // ---------------------------------------------------------------------------
  {
    id: 'ch_lv4_full_adder',
    slug: 'full-adder-build',
    level: 4,
    order: 10,
    title: '全加算器 (Full Adder)',
    summary: '下位からの桁上げ Cin を含む 3 入力加算回路を組む',
    mission:
      'FULL ADD 部品を使わずに、A・B・Cin の 3 ビットを足し合わせて和 S と桁上げ Cout を出力してください。',
    inputs: [
      { id: 'ch_in_a', label: 'A', x: 60, y: 80 },
      { id: 'ch_in_b', label: 'B', x: 60, y: 200 },
      { id: 'ch_in_cin', label: 'Cin', x: 60, y: 320 },
    ],
    outputs: [
      { id: 'ch_out_s', label: 'S', x: 820, y: 120 },
      { id: 'ch_out_cout', label: 'Cout', x: 820, y: 280 },
    ],
    expectedOutputs: ({ ch_in_a, ch_in_b, ch_in_cin }) => {
      const total = ch_in_a + ch_in_b + ch_in_cin;
      return {
        ch_out_s: (total & 1) as 0 | 1,
        ch_out_cout: (total >= 2 ? 1 : 0) as 0 | 1,
      };
    },
    forbiddenGates: ['ADDER'],
    parGates: 5,
    goodGates: 7,
    hints: [
      '半加算器を 2 段つなぎ、1 段目の和 (A⊕B) と Cin を 2 段目の半加算器へ渡す構造が王道です。',
      '5 ゲート構成：S = (A⊕B)⊕Cin、Cout = (A∧B) ∨ ((A⊕B)∧Cin) を XOR×2・AND×2・OR×1 で構成します。',
    ],
  },
  {
    id: 'ch_lv4_nand_xor',
    slug: 'nand-only-xor',
    level: 4,
    order: 11,
    title: 'NANDゲートだけでXOR',
    summary: 'NAND のみを使い最小 4 ゲートで排他的論理和を実現',
    mission:
      'NAND ゲートのみを使って、A と B が異なるときだけ Y = 1 になる XOR 回路を設計してください。',
    inputs: [
      { id: 'ch_in_a', label: 'A', x: 80, y: 120 },
      { id: 'ch_in_b', label: 'B', x: 80, y: 280 },
    ],
    outputs: [{ id: 'ch_out_y', label: 'Y', x: 800, y: 200 }],
    expectedOutputs: ({ ch_in_a, ch_in_b }) => ({
      ch_out_y: ch_in_a !== ch_in_b ? 1 : 0,
    }),
    allowedGates: ['NAND'],
    parGates: 4,
    goodGates: 5,
    hints: [
      '最初に N1 = A NAND B を作り、この N1 を A・B それぞれと NAND にかけると対称な中間信号が得られます。',
      '4 ゲート構成：N1 = A NAND B、N2 = A NAND N1、N3 = B NAND N1、Y = N2 NAND N3 です。',
    ],
  },
  {
    id: 'ch_lv4_eq2bit',
    slug: 'two-bit-comparator',
    level: 4,
    order: 12,
    title: '2bit 一致判定器',
    summary: '2bit 数値 (A1,A0) と (B1,B0) が完全一致するとき EQ = 1',
    mission:
      '2 つの 2bit 数値 A=(A1, A0) と B=(B1, B0) の全ビットが一致（A1=B1 かつ A0=B0）のときだけ EQ = 1 を出力してください。',
    inputs: [
      { id: 'ch_in_a1', label: 'A1', x: 60, y: 60 },
      { id: 'ch_in_b1', label: 'B1', x: 60, y: 160 },
      { id: 'ch_in_a0', label: 'A0', x: 60, y: 280 },
      { id: 'ch_in_b0', label: 'B0', x: 60, y: 380 },
    ],
    outputs: [{ id: 'ch_out_eq', label: 'EQ', x: 700, y: 220 }],
    expectedOutputs: ({ ch_in_a1, ch_in_b1, ch_in_a0, ch_in_b0 }) => ({
      ch_out_eq: ch_in_a1 === ch_in_b1 && ch_in_a0 === ch_in_b0 ? 1 : 0,
    }),
    parGates: 3,
    goodGates: 5,
    hints: [
      '上位ビット同士 (A1, B1) の一致と、下位ビット同士 (A0, B0) の一致を別々に判定し、最後にまとめます。',
      '3 ゲート構成：(A1 XNOR B1) と (A0 XNOR B0) を AND ゲートで結ぶと最小 3 ゲートで完成します。',
    ],
  },
];

export function getChallengeById(id: string): ChallengeDefinition | undefined {
  return CHALLENGES.find((c) => c.id === id);
}

export function getChallengeBySlug(slug: string): ChallengeDefinition | undefined {
  const cleaned = slug.trim().replace(/^\/+|\/+$/g, '');
  return CHALLENGES.find((c) => c.slug === cleaned || c.id === cleaned);
}

export function getNextChallenge(currentId: string): ChallengeDefinition | undefined {
  const idx = CHALLENGES.findIndex((c) => c.id === currentId);
  if (idx < 0 || idx >= CHALLENGES.length - 1) return undefined;
  return CHALLENGES[idx + 1];
}

export function getChallengeFixedPinIds(challenge: ChallengeDefinition): Set<string> {
  const set = new Set<string>();
  for (const inp of challenge.inputs) set.add(inp.id);
  for (const out of challenge.outputs) set.add(out.id);
  return set;
}

export function isFixedChallengeNode(
  challenge: ChallengeDefinition | null | undefined,
  nodeId: string,
): boolean {
  if (!challenge) return false;
  return (
    challenge.inputs.some((p) => p.id === nodeId) ||
    challenge.outputs.some((p) => p.id === nodeId)
  );
}

/**
 * Returns whether a gate type can be added/used in the given challenge.
 * Fixed INPUT/OUTPUT pins are pre-placed on the canvas, so adding extra IO/sequential
 * blocks is disabled during combinational grading, while REROUTE is always allowed.
 */
export function isGateAllowedInChallenge(
  challenge: ChallengeDefinition,
  gateType: GateType,
): boolean {
  if (gateType === 'REROUTE') return true;
  if (!CHALLENGE_ALLOWED_BASE_GATES.includes(gateType)) return false;
  if (challenge.allowedGates && !challenge.allowedGates.includes(gateType)) {
    return false;
  }
  if (challenge.forbiddenGates && challenge.forbiddenGates.includes(gateType)) {
    return false;
  }
  return true;
}

export function getChallengeGateRestrictionReason(
  challenge: ChallengeDefinition,
  gateType: GateType,
): string | null {
  if (isGateAllowedInChallenge(challenge, gateType)) return null;
  if (gateType === 'INPUT' || gateType === 'OUTPUT') {
    return '課題の入出力ピンはキャンバスに固定配置されています';
  }
  if (gateType === 'CLOCK' || gateType === 'DFF' || gateType === 'HEX7SEG' || gateType === 'CUSTOM') {
    return 'この課題（組み合わせ論理採点）では使用できません';
  }
  if (challenge.allowedGates) {
    const names = challenge.allowedGates
      .map((g) => GATE_DEFINITIONS[g].label)
      .join('・');
    return `この課題は ${names} のみ使用できます`;
  }
  return `この課題では ${GATE_DEFINITIONS[gateType].label} の使用が制限されています`;
}

export function getChallengeRestrictionLabel(challenge: ChallengeDefinition): string {
  if (challenge.allowedGates && challenge.allowedGates.length > 0) {
    return `${challenge.allowedGates.map((g) => GATE_DEFINITIONS[g].label).join('・')}のみ`;
  }
  if (challenge.forbiddenGates && challenge.forbiddenGates.length > 0) {
    return `${challenge.forbiddenGates.map((g) => GATE_DEFINITIONS[g].label).join('・')}禁止`;
  }
  return '制限なし';
}

export function createInitialChallengeCircuit(challenge: ChallengeDefinition): {
  nodes: CircuitNode[];
  wires: CircuitWire[];
} {
  const nodes: CircuitNode[] = [
    ...challenge.inputs.map((pin) => ({
      id: pin.id,
      type: 'INPUT' as const,
      x: pin.x,
      y: pin.y,
      label: pin.label,
      value: 0 as 0 | 1,
    })),
    ...challenge.outputs.map((pin) => ({
      id: pin.id,
      type: 'OUTPUT' as const,
      x: pin.x,
      y: pin.y,
      label: pin.label,
    })),
  ];
  return { nodes, wires: [] };
}

/**
 * Ensures all fixed challenge I/O pins are present with canonical type/label,
 * while preserving the user's positioned coordinates and added logic gates/wires.
 */
export function ensureChallengeFixedPins(
  challenge: ChallengeDefinition,
  nodes: CircuitNode[],
  wires: CircuitWire[],
): { nodes: CircuitNode[]; wires: CircuitWire[] } {
  const existingById = new Map(nodes.map((n) => [n.id, n]));
  const fixedIds = getChallengeFixedPinIds(challenge);

  const canonicalFixedNodes: CircuitNode[] = [
    ...challenge.inputs.map((pin) => {
      const existing = existingById.get(pin.id);
      return {
        id: pin.id,
        type: 'INPUT' as const,
        x: existing ? existing.x : pin.x,
        y: existing ? existing.y : pin.y,
        label: pin.label,
        value: existing?.value === 1 ? (1 as const) : (0 as const),
      };
    }),
    ...challenge.outputs.map((pin) => {
      const existing = existingById.get(pin.id);
      return {
        id: pin.id,
        type: 'OUTPUT' as const,
        x: existing ? existing.x : pin.x,
        y: existing ? existing.y : pin.y,
        label: pin.label,
      };
    }),
  ];

  const userNodes = nodes.filter((n) => !fixedIds.has(n.id));
  const mergedNodes = [...canonicalFixedNodes, ...userNodes];
  const validNodeIds = new Set(mergedNodes.map((n) => n.id));
  const cleanWires = wires.filter(
    (w) => validNodeIds.has(w.fromNodeId) && validNodeIds.has(w.toNodeId),
  );
  return { nodes: mergedNodes, wires: cleanWires };
}

/**
 * Counts logic gates used in a challenge solution.
 * Excludes fixed INPUT/OUTPUT pins and REROUTE wire waypoints so neat routing is never penalized.
 */
export function countChallengeLogicGates(
  challenge: ChallengeDefinition,
  nodes: CircuitNode[],
): number {
  const fixedIds = getChallengeFixedPinIds(challenge);
  return nodes.filter((n) => !fixedIds.has(n.id) && n.type !== 'REROUTE').length;
}

/**
 * Deterministically grades a challenge circuit across all 2^N truth-table combinations.
 */
export function gradeChallengeCircuit(
  challenge: ChallengeDefinition,
  nodes: CircuitNode[],
  wires: CircuitWire[],
  hintsRevealed: 0 | 1 | 2 = 0,
): ChallengeGradeResult {
  const fixedIds = getChallengeFixedPinIds(challenge);
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  const missingFixedPins: string[] = [];
  for (const pin of challenge.inputs) {
    const n = nodeMap.get(pin.id);
    if (!n || n.type !== 'INPUT') missingFixedPins.push(pin.label);
  }
  for (const pin of challenge.outputs) {
    const n = nodeMap.get(pin.id);
    if (!n || n.type !== 'OUTPUT') missingFixedPins.push(pin.label);
  }

  const violationSet = new Set<GateType>();
  for (const node of nodes) {
    if (fixedIds.has(node.id)) continue;
    if (!isGateAllowedInChallenge(challenge, node.type)) {
      violationSet.add(node.type);
    }
  }
  const violationGates = Array.from(violationSet);

  const connectedTargetIds = new Set(wires.map((w) => w.toNodeId));
  const unconnectedOutputs = challenge.outputs
    .filter((pin) => !connectedTargetIds.has(pin.id))
    .map((pin) => pin.label);

  const gateCount = countChallengeLogicGates(challenge, nodes);
  const inputCount = challenge.inputs.length;
  const totalCount = 1 << inputCount;
  const rows: ChallengeTruthRowResult[] = [];
  let passedCount = 0;
  let anyCycle = false;

  for (let mask = 0; mask < totalCount; mask++) {
    const inputValues: Record<string, 0 | 1> = {};
    for (let i = 0; i < inputCount; i++) {
      const bit = ((mask >> (inputCount - 1 - i)) & 1) as 0 | 1;
      inputValues[challenge.inputs[i].id] = bit;
    }

    const expected = challenge.expectedOutputs(inputValues);
    const evalNodes: CircuitNode[] = nodes.map((n) =>
      n.type === 'INPUT' && inputValues[n.id] !== undefined
        ? { ...n, value: inputValues[n.id] }
        : n,
    );

    const sim = simulateCircuit(evalNodes, wires);
    if (sim.hasCycle) anyCycle = true;

    const actual: Record<string, 0 | 1> = {};
    let rowPassed = !sim.hasCycle;
    for (const outPin of challenge.outputs) {
      const val = (sim.nodeValues[outPin.id] ?? 0) as 0 | 1;
      actual[outPin.id] = val;
      if (val !== expected[outPin.id]) {
        rowPassed = false;
      }
    }

    if (rowPassed) passedCount += 1;
    rows.push({
      inputs: inputValues,
      expected,
      actual,
      passed: rowPassed,
      hasCycle: sim.hasCycle,
    });
  }

  const passed =
    missingFixedPins.length === 0 &&
    violationGates.length === 0 &&
    unconnectedOutputs.length === 0 &&
    !anyCycle &&
    passedCount === totalCount;

  let stars: 0 | 1 | 2 | 3 = 0;
  let summaryMessage = '';
  let starExplanation = '';

  if (passed) {
    if (gateCount <= challenge.parGates && hintsRevealed < 2) {
      stars = 3;
      summaryMessage = `全 ${totalCount} パターン合格！最小クラスの最適設計です。`;
      starExplanation = `目標 ${challenge.parGates} ゲート以内（実績 ${gateCount}）・ヒント2未使用で ★3 達成`;
    } else if (gateCount <= challenge.goodGates || hintsRevealed < 2) {
      stars = 2;
      summaryMessage = `全 ${totalCount} パターン合格！課題をクリアしました。`;
      starExplanation =
        hintsRevealed >= 2
          ? `構成ヒントを使用したため ★2（ヒント2未使用＆${challenge.parGates}ゲート以内で ★3）`
          : `あと ${Math.max(1, gateCount - challenge.parGates)} ゲート削減すると ★3 に到達します`;
    } else {
      stars = 1;
      summaryMessage = `全 ${totalCount} パターン合格！動作は完璧です。`;
      starExplanation = `ゲート数を ${challenge.parGates} 以下に整理すると高評価を狙えます`;
    }
  } else if (missingFixedPins.length > 0) {
    summaryMessage = `固定ピン（${missingFixedPins.join('・')}）が見つかりません。リセットして再試行してください。`;
    starExplanation = '固定された入出力ピンをすべて残した状態で採点します';
  } else if (violationGates.length > 0) {
    const names = violationGates.map((g) => GATE_DEFINITIONS[g].label).join('・');
    summaryMessage = `制限されたゲート（${names}）が使われています。`;
    starExplanation = `使用条件：${getChallengeRestrictionLabel(challenge)}`;
  } else if (unconnectedOutputs.length > 0) {
    summaryMessage = `出力ピン（${unconnectedOutputs.join('・')}）が未接続です。`;
    starExplanation = 'すべての出力ピンに信号線を接続してから採点してください';
  } else if (anyCycle) {
    summaryMessage = '配線に発振ループが検出されました。出力が入力へ戻らない構成にしてください。';
    starExplanation = '組み合わせ回路ではループのない一方向配線が必要です';
  } else {
    const failedCount = totalCount - passedCount;
    summaryMessage = `${totalCount} パターン中 ${passedCount} 件一致（${failedCount} 件不一致）。不一致行をクリックして入力を再現できます。`;
    starExplanation = '不一致の行を押すと、その入力をキャンバス上のスイッチに即座に反映します';
  }

  return {
    passed,
    stars,
    gateCount,
    parGates: challenge.parGates,
    rows,
    passedCount,
    totalCount,
    violationGates,
    missingFixedPins,
    unconnectedOutputs,
    hasCycle: anyCycle,
    summaryMessage,
    starExplanation,
  };
}

/**
 * Non-destructively merges local and cloud challenge progress maps.
 * Guarantees cleared status, best stars, and minimal gate count never regress.
 */
export function mergeChallengeProgressMaps(
  localMap: ChallengeProgressMap,
  cloudMap: ChallengeProgressMap,
): ChallengeProgressMap {
  const merged: ChallengeProgressMap = {};
  const allIds = new Set([...Object.keys(localMap), ...Object.keys(cloudMap)]);

  for (const id of allIds) {
    const local = localMap[id];
    const cloud = cloudMap[id];
    if (local && !cloud) {
      merged[id] = local;
      continue;
    }
    if (!local && cloud) {
      merged[id] = cloud;
      continue;
    }
    if (!local || !cloud) continue;

    const newer = cloud.updatedAt >= local.updatedAt ? cloud : local;
    const isCleared = local.status === 'cleared' || cloud.status === 'cleared';
    const status = isCleared
      ? 'cleared'
      : local.status === 'in_progress' || cloud.status === 'in_progress'
        ? 'in_progress'
        : 'untouched';

    const bestStars = Math.max(local.bestStars, cloud.bestStars) as 0 | 1 | 2 | 3;

    let bestGateCount: number | null = null;
    if (local.bestGateCount !== null && cloud.bestGateCount !== null) {
      bestGateCount = Math.min(local.bestGateCount, cloud.bestGateCount);
    } else {
      bestGateCount = local.bestGateCount ?? cloud.bestGateCount;
    }

    let clearedAt: number | null = null;
    if (local.clearedAt !== null && cloud.clearedAt !== null) {
      clearedAt = Math.min(local.clearedAt, cloud.clearedAt);
    } else {
      clearedAt = local.clearedAt ?? cloud.clearedAt;
    }

    merged[id] = {
      challengeId: id,
      status,
      bestStars,
      bestGateCount,
      hintsRevealed: newer.hintsRevealed,
      draftNodes: newer.draftNodes,
      draftWires: newer.draftWires,
      clearedAt,
      updatedAt: Math.max(local.updatedAt, cloud.updatedAt),
    };
  }

  return merged;
}

export function summarizeChallengeProgress(progressMap: ChallengeProgressMap): {
  clearedCount: number;
  totalCount: number;
  earnedStars: number;
  maxStars: number;
} {
  let clearedCount = 0;
  let earnedStars = 0;
  for (const ch of CHALLENGES) {
    const rec = progressMap[ch.id];
    if (rec?.status === 'cleared') {
      clearedCount += 1;
      earnedStars += rec.bestStars;
    }
  }
  return {
    clearedCount,
    totalCount: CHALLENGES.length,
    earnedStars,
    maxStars: CHALLENGES.length * 3,
  };
}

export function createEmptyChallengeProgress(
  challenge: ChallengeDefinition,
  now = Date.now(),
): ChallengeProgressRecord {
  const initial = createInitialChallengeCircuit(challenge);
  return {
    challengeId: challenge.id,
    status: 'untouched',
    bestStars: 0,
    bestGateCount: null,
    hintsRevealed: 0,
    draftNodes: initial.nodes,
    draftWires: initial.wires,
    clearedAt: null,
    updatedAt: now,
  };
}
