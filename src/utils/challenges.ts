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
    description: '基本ゲートと安全停止・条件判定などの基礎論理を身につける',
  },
  {
    level: 2,
    label: 'Lv.2 組み合わせ応用',
    shortLabel: 'Lv.2 応用',
    description: 'ド・モルガンの法則やNAND/NOR万能性・多入力構成を学ぶ',
  },
  {
    level: 3,
    label: 'Lv.3 演算と選択',
    shortLabel: 'Lv.3 演算',
    description: '加減算・パリティ検出・多数決・信号切替の実用回路を組む',
  },
  {
    level: 4,
    label: 'Lv.4 設計チャレンジ',
    shortLabel: 'Lv.4 上級',
    description: '全加算器・デコーダ・2bit比較・2bit加算などCPU要素に挑む',
  },
  {
    level: 5,
    label: 'Lv.5 実用ギミック',
    shortLabel: 'Lv.5 実用',
    description: '自販機・踏切・信号機・暗証番号など身近な制御ロジックを組む',
  },
  {
    level: 6,
    label: 'Lv.6 暗号・制御・総合',
    shortLabel: 'Lv.6 総合',
    description: '暗号器・グレイコード・サイコロ・通信検査・1bit ALUの総仕上げ',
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
  // Lv.1 基礎ゲート (6問)
  // ---------------------------------------------------------------------------
  {
    id: 'ch_lv1_not',
    slug: 'invert-signal',
    level: 1,
    order: 1,
    title: '反転スイッチ (NOT)',
    concept: '論理否定 (NOT)',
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
    explanation:
      'NOT（インバータ）は信号を反転させる最も基本的な素子です。リセット信号の反転や「〜でないとき」という条件を作る起点になります。',
  },
  {
    id: 'ch_lv1_and',
    slug: 'double-lock',
    level: 1,
    order: 2,
    title: 'ダブルロック (AND)',
    concept: '論理積 (AND)',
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
    explanation:
      'AND はすべての条件が満たされたときだけ信号を通す「門（ゲート）」として働きます。認証の二重確認やビットマスク処理の基本です。',
  },
  {
    id: 'ch_lv1_or',
    slug: 'safety-alarm',
    level: 1,
    order: 3,
    title: 'どちらかで点灯 (OR)',
    concept: '論理和 (OR)',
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
    explanation:
      'OR は複数系統の異常検知や割り込み信号（IRQ）を 1 本にまとめる用途で多用されます。いずれか 1 つでも 1 になれば即座に反応します。',
  },
  {
    id: 'ch_lv1_nor_zero',
    slug: 'all-off-detector',
    level: 1,
    order: 4,
    title: '全消灯チェック (NOR)',
    concept: '否定論理和 (NOR)',
    summary: '2つの警告 A・B がどちらも 0 のときだけ正常ランプ Y を点灯',
    mission:
      '入力 A と B がどちらも 0（すべて消灯）のときだけ出力 Y = 1 となり、どちらか一方でも 1 なら Y = 0 になる回路を作成してください。',
    inputs: [
      { id: 'ch_in_a', label: 'A', x: 80, y: 120 },
      { id: 'ch_in_b', label: 'B', x: 80, y: 260 },
    ],
    outputs: [{ id: 'ch_out_y', label: 'Y', x: 520, y: 180 }],
    expectedOutputs: ({ ch_in_a, ch_in_b }) => ({
      ch_out_y: ch_in_a === 0 && ch_in_b === 0 ? 1 : 0,
    }),
    parGates: 1,
    goodGates: 2,
    hints: [
      '「どちらか 1 つでも 1 なら 0、すべて 0 なら 1」は OR の結果をちょうど反転した動作です。',
      'NOR ゲートを 1 つ配置し、A と B を入力へ、出力を Y へ接続すると最小 1 ゲートで完成します。',
    ],
    explanation:
      'NOR は「すべてのビットが 0 かどうか」を 1 素子で判定できます。CPU の演算結果が 0 になったことを示す Zero フラグ（Z フラグ）の基本原理です。',
  },
  {
    id: 'ch_lv1_inhibit',
    slug: 'enable-blocker',
    level: 1,
    order: 5,
    title: '緊急停止つきゲート (禁止論理)',
    concept: '禁止回路 (A ∧ ¬B)',
    summary: '運転信号 A を通しつつ、停止信号 B = 1 のときだけ強制遮断する',
    mission:
      '運転信号 A が 1 のときに Y = 1 を出力しますが、緊急停止信号 B が 1 のときは A に関係なく Y = 0 に遮断する安全インターロック回路を作成してください。',
    inputs: [
      { id: 'ch_in_a', label: 'A', x: 80, y: 120 },
      { id: 'ch_in_b', label: 'B', x: 80, y: 260 },
    ],
    outputs: [{ id: 'ch_out_y', label: 'Y', x: 600, y: 180 }],
    expectedOutputs: ({ ch_in_a, ch_in_b }) => ({
      ch_out_y: ch_in_a === 1 && ch_in_b === 0 ? 1 : 0,
    }),
    parGates: 2,
    goodGates: 3,
    hints: [
      '「A が 1 であり、かつ B が 0（B でない）」という 2 つの条件に分解して考えましょう。',
      'B を NOT ゲートで反転して ¬B を作り、A と ¬B を AND ゲートへ入力して Y につなぎます。',
    ],
    explanation:
      'A ∧ ¬B は「禁止（Inhibit）論理」と呼ばれ、B を制御入力として信号の通過を止める安全回路やクロックゲート制御に広く使われます。',
  },
  {
    id: 'ch_lv1_imply',
    slug: 'if-then-rule',
    level: 1,
    order: 6,
    title: '「ならば」条件判定 (論理包含)',
    concept: '論理包含 (A → B)',
    summary: '「A が 1 ならば B も 1」というルール違反だけを 0 で検知する',
    mission:
      '「A が 1 なら B も 1 でなければならない」という規則を守っているとき Y = 1、規則違反（A = 1 かつ B = 0）のときだけ Y = 0 になる回路を作成してください。',
    inputs: [
      { id: 'ch_in_a', label: 'A', x: 80, y: 120 },
      { id: 'ch_in_b', label: 'B', x: 80, y: 260 },
    ],
    outputs: [{ id: 'ch_out_y', label: 'Y', x: 600, y: 180 }],
    expectedOutputs: ({ ch_in_a, ch_in_b }) => ({
      ch_out_y: ch_in_a === 1 && ch_in_b === 0 ? 0 : 1,
    }),
    parGates: 2,
    goodGates: 3,
    hints: [
      '「A が 0 ならそもそも違反しない（OK）、または B が 1 なら OK」と言い換えられます。',
      'A を NOT で反転して ¬A を作り、¬A と B を OR ゲートで結ぶと最小 2 ゲートで完成します（A→B ≡ ¬A∨B）。',
    ],
    explanation:
      '論理学の「A ならば B（A → B）」は、ブール代数では ¬A ∨ B と完全に等価です。仕様チェッカーや権限ルール検証の回路化に役立つ基本変形です。',
  },

  // ---------------------------------------------------------------------------
  // Lv.2 組み合わせ応用 (6問)
  // ---------------------------------------------------------------------------
  {
    id: 'ch_lv2_nand_not',
    slug: 'nand-to-not',
    level: 2,
    order: 7,
    title: 'NANDだけでNOTを作る',
    concept: 'NAND万能性',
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
    explanation:
      'A NAND A = ¬(A ∧ A) = ¬A です。NAND だけで NOT・AND・OR のすべてを組み立てられる性質を「機能完全性（万能性）」と呼び、半導体製造の基盤になっています。',
  },
  {
    id: 'ch_lv2_nand_or',
    slug: 'demorgan-nand-or',
    level: 2,
    order: 8,
    title: 'ド・モルガン変換：NANDだけでOR',
    concept: 'ド・モルガンの法則',
    summary: 'NAND 3個を組み合わせて論理和 (A ∨ B) を実現する',
    mission:
      'NAND ゲートのみを使い、入力 A または B のどちらか一方（あるいは両方）が 1 のときに Y = 1 となる OR 回路を構成してください。',
    inputs: [
      { id: 'ch_in_a', label: 'A', x: 80, y: 120 },
      { id: 'ch_in_b', label: 'B', x: 80, y: 280 },
    ],
    outputs: [{ id: 'ch_out_y', label: 'Y', x: 680, y: 200 }],
    expectedOutputs: ({ ch_in_a, ch_in_b }) => ({
      ch_out_y: ch_in_a === 1 || ch_in_b === 1 ? 1 : 0,
    }),
    allowedGates: ['NAND'],
    parGates: 3,
    goodGates: 4,
    hints: [
      'ド・モルガンの法則より、A ∨ B = ¬(¬A ∧ ¬B) と書き換えられます。つまり「¬A と ¬B の NAND」です。',
      'NAND 2 個で ¬A = A NAND A と ¬B = B NAND B を作り、3 個目の NAND に ¬A と ¬B を入力して Y へつなぎます。',
    ],
    explanation:
      'ド・モルガンの法則 A ∨ B = ¬(¬A ∧ ¬B) により、OR は「入力を反転した NAND」と等価になります。CMOS 回路でゲート種類を統一する最重要テクニックです。',
  },
  {
    id: 'ch_lv2_nor_and',
    slug: 'demorgan-nor-and',
    level: 2,
    order: 9,
    title: 'ド・モルガン変換：NORだけでAND',
    concept: 'NOR万能性',
    summary: 'NOR 3個を組み合わせて論理積 (A ∧ B) を実現する',
    mission:
      'NOR ゲートのみを使い、入力 A と B の両方が 1 のときだけ Y = 1 となる AND 回路を構成してください。',
    inputs: [
      { id: 'ch_in_a', label: 'A', x: 80, y: 120 },
      { id: 'ch_in_b', label: 'B', x: 80, y: 280 },
    ],
    outputs: [{ id: 'ch_out_y', label: 'Y', x: 680, y: 200 }],
    expectedOutputs: ({ ch_in_a, ch_in_b }) => ({
      ch_out_y: ch_in_a === 1 && ch_in_b === 1 ? 1 : 0,
    }),
    allowedGates: ['NOR'],
    parGates: 3,
    goodGates: 4,
    hints: [
      'A ∧ B = ¬(¬A ∨ ¬B) です。NOR も両入力に同じ信号を入れると NOT として動作します。',
      'NOR 2 個で ¬A = A NOR A と ¬B = B NOR B を作り、3 個目の NOR で ¬A と ¬B を結んで Y へ接続します。',
    ],
    explanation:
      'NOR も NAND と同様に万能ゲートです。アポロ計画の誘導コンピュータ（AGC）は、信頼性を極限まで高めるため NOR ゲート 1 種類だけで設計されました。',
  },
  {
    id: 'ch_lv2_xor_basic',
    slug: 'different-detector',
    level: 2,
    order: 10,
    title: '不一致チェッカー (基本ゲートでXOR)',
    concept: '基本ゲート分解',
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
    explanation:
      '加法標準形 (A∧¬B)∨(¬A∧B) は 5 ゲート必要ですが、(A∨B)∧¬(A∧B) と因数分解することで 4 ゲートへ最適化できます。論理式の変形がそのまま部品削減につながります。',
  },
  {
    id: 'ch_lv2_xnor_basic',
    slug: 'parity-match',
    level: 2,
    order: 11,
    title: '一致チェッカー (同値判定)',
    concept: '同値論理 (XNOR)',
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
    explanation:
      '1 ビット同士の一致判定は XNOR = ¬(A ⊕ B) で表せます。複数ビットの比較器やキャッシュメモリのタグ照合の最小単位になります。',
  },
  {
    id: 'ch_lv2_and3_all',
    slug: 'triple-monitor',
    level: 2,
    order: 12,
    title: '3センサ一括監視 (全ON＆全OFF)',
    concept: '多入力ツリーと同時出力',
    summary: '3入力 A・B・C の「全ON」と「全OFF」を 2 出力へ同時判定',
    mission:
      '3 つのセンサ A・B・C がすべて 1 のとき ALL = 1、すべて 0 のとき ZERO = 1 となる 2 出力の監視回路を作成してください。',
    inputs: [
      { id: 'ch_in_a', label: 'A', x: 80, y: 80 },
      { id: 'ch_in_b', label: 'B', x: 80, y: 200 },
      { id: 'ch_in_c', label: 'C', x: 80, y: 320 },
    ],
    outputs: [
      { id: 'ch_out_all', label: 'ALL', x: 700, y: 120 },
      { id: 'ch_out_zero', label: 'ZERO', x: 700, y: 280 },
    ],
    expectedOutputs: ({ ch_in_a, ch_in_b, ch_in_c }) => ({
      ch_out_all: ch_in_a === 1 && ch_in_b === 1 && ch_in_c === 1 ? 1 : 0,
      ch_out_zero: ch_in_a === 0 && ch_in_b === 0 && ch_in_c === 0 ? 1 : 0,
    }),
    parGates: 4,
    goodGates: 5,
    hints: [
      '2 入力ゲートを 2 段につなぐと 3 入力判定になります。「全 OFF」は「(A∨B) と C の NOR」で 2 ゲートにできます。',
      '4 ゲート構成：ALL = (A AND B) AND C（AND×2）、ZERO = (A OR B) NOR C（OR×1・NOR×1）で完成です。',
    ],
    explanation:
      'AND・OR は結合法則が成り立つため 2 入力ゲートを木構造に重ねて多入力化できます。最終段を NOR にすると NOT を追加せず全ゼロ検知（Zero フラグ）が作れます。',
  },

  // ---------------------------------------------------------------------------
  // Lv.3 演算と選択 (6問)
  // ---------------------------------------------------------------------------
  {
    id: 'ch_lv3_half_adder',
    slug: 'half-adder-build',
    level: 3,
    order: 13,
    title: '半加算器 (Half Adder)',
    concept: '2進加算の基礎',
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
    explanation:
      '2 進数の 1 桁加算は XOR（和）と AND（桁上げ）のわずか 2 ゲートで表現できます。下位からの桁上げ入力がないため「半」加算器と呼ばれます。',
  },
  {
    id: 'ch_lv3_half_sub',
    slug: 'half-subtractor',
    level: 3,
    order: 14,
    title: '半減算器 (Half Subtractor)',
    concept: '2進減算と借り',
    summary: '1bit の引き算 A − B を行い「差 D」と「借り Bout」を出力する',
    mission:
      '1bit の引き算 A − B を計算し、差 D と上位の桁からの借り（ボロー）Bout を出力してください（0 − 1 のとき D = 1, Bout = 1）。',
    inputs: [
      { id: 'ch_in_a', label: 'A', x: 80, y: 120 },
      { id: 'ch_in_b', label: 'B', x: 80, y: 280 },
    ],
    outputs: [
      { id: 'ch_out_d', label: 'D', x: 640, y: 120 },
      { id: 'ch_out_bout', label: 'Bout', x: 640, y: 280 },
    ],
    expectedOutputs: ({ ch_in_a, ch_in_b }) => ({
      ch_out_d: ch_in_a !== ch_in_b ? 1 : 0,
      ch_out_bout: ch_in_a === 0 && ch_in_b === 1 ? 1 : 0,
    }),
    forbiddenGates: ['ADDER'],
    parGates: 3,
    goodGates: 5,
    hints: [
      '差 D は半加算器の和とまったく同じ（A と B が異なるとき 1）です。借り Bout は「0 から 1 を引くとき」だけ 1 になります。',
      '3 ゲート構成：D = A XOR B、Bout = (NOT A) AND B となるよう XOR・NOT・AND を組み合わせてください。',
    ],
    explanation:
      '半加算器（C = A∧B）と半減算器（Bout = ¬A∧B）の違いは A の反転だけです。実際の CPU では 2 の補数を使って加算器だけで引き算を行うことも多くあります。',
  },
  {
    id: 'ch_lv3_parity3',
    slug: 'even-parity-3bit',
    level: 3,
    order: 15,
    title: '3bit 偶数パリティ生成器',
    concept: '誤り検出 (パリティ)',
    summary: 'データ A・B・C の「1」の個数が奇数のときだけパリティ P = 1',
    mission:
      '3bit データ A・B・C に含まれる「1」の個数が奇数のとき P = 1、偶数のとき P = 0 を出力し、全体（A・B・C・P）の 1 の個数が常に偶数になる回路を作成してください。',
    inputs: [
      { id: 'ch_in_a', label: 'A', x: 80, y: 80 },
      { id: 'ch_in_b', label: 'B', x: 80, y: 200 },
      { id: 'ch_in_c', label: 'C', x: 80, y: 320 },
    ],
    outputs: [{ id: 'ch_out_p', label: 'P', x: 640, y: 200 }],
    expectedOutputs: ({ ch_in_a, ch_in_b, ch_in_c }) => ({
      ch_out_p: ((ch_in_a + ch_in_b + ch_in_c) % 2) as 0 | 1,
    }),
    forbiddenGates: ['ADDER'],
    parGates: 2,
    goodGates: 4,
    hints: [
      'XOR ゲートは 2 入力の 1 の個数が「奇数か偶数か（mod 2 の和）」を出力します。',
      '2 ゲート構成：A と B を 1 個目の XOR へ入れ、その結果と C を 2 個目の XOR で結んで P へつなぎます。',
    ],
    explanation:
      'パリティビットは通信や ECC メモリで 1 ビット反転エラーを検出する基本技術です。XOR の結合法則により、何ビットでも XOR ツリーで高速に計算できます。',
  },
  {
    id: 'ch_lv3_majority3',
    slug: 'majority-3',
    level: 3,
    order: 16,
    title: '3人多数決回路',
    concept: '冗長系・多数決論理',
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
    explanation:
      '3 重冗長化（TMR）と呼ばれる宇宙機や航空機の耐故障設計では、3 台のコンピュータの多数決をとって 1 台の誤動作を吸収します。全加算器の桁上げ Cout と同じ論理です。',
  },
  {
    id: 'ch_lv3_mux2',
    slug: 'mux-2to1',
    level: 3,
    order: 17,
    title: '2:1 データセレクタ',
    concept: 'マルチプレクサ (MUX)',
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
    explanation:
      'マルチプレクサ（MUX）は CPU 内のデータ経路切り替え（ALU 出力かメモリ出力かなど）を担う要の部品です。条件分岐 if-else のハードウェア版と言えます。',
  },
  {
    id: 'ch_lv3_demux2',
    slug: 'demux-1to2',
    level: 3,
    order: 18,
    title: '1:2 デマルチプレクサ (信号振り分け)',
    concept: 'デマルチプレクサ (DEMUX)',
    summary: '選択信号 S に応じて入力データ D を Y0 または Y1 へ振り分ける',
    mission:
      'データ入力 D を、選択信号 S = 0 のときは Y0 へ、S = 1 のときは Y1 へそのまま出力し、選ばれていない側の出力は常に 0 にする回路を作成してください。',
    inputs: [
      { id: 'ch_in_d', label: 'D', x: 80, y: 120 },
      { id: 'ch_in_s', label: 'S', x: 80, y: 280 },
    ],
    outputs: [
      { id: 'ch_out_y0', label: 'Y0', x: 640, y: 120 },
      { id: 'ch_out_y1', label: 'Y1', x: 640, y: 280 },
    ],
    expectedOutputs: ({ ch_in_d, ch_in_s }) => ({
      ch_out_y0: ch_in_s === 0 ? ch_in_d : 0,
      ch_out_y1: ch_in_s === 1 ? ch_in_d : 0,
    }),
    parGates: 3,
    goodGates: 4,
    hints: [
      'Y0 は「S が 0 のときだけ D を通す」、Y1 は「S が 1 のときだけ D を通す」AND ゲートで作れます。',
      '3 ゲート構成：NOT で ¬S を作り、Y0 = D AND (NOT S)、Y1 = D AND S と配線します。',
    ],
    explanation:
      'デマルチプレクサは MUX の逆操作にあたり、1 本の共有バスから届いた信号を特定のレジスタや周辺機器へ振り分けるルータの役割を果たします。',
  },

  // ---------------------------------------------------------------------------
  // Lv.4 設計チャレンジ (6問)
  // ---------------------------------------------------------------------------
  {
    id: 'ch_lv4_full_adder',
    slug: 'full-adder-build',
    level: 4,
    order: 19,
    title: '全加算器 (Full Adder)',
    concept: '桁上げ付き加算',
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
    explanation:
      '全加算器を横一列に 64 個並べれば 64bit CPU の加算器になります。中間信号 A⊕B を和と桁上げの両方で再利用することで 5 ゲートに収まります。',
  },
  {
    id: 'ch_lv4_nand_xor',
    slug: 'nand-only-xor',
    level: 4,
    order: 20,
    title: 'NANDゲートだけでXOR',
    concept: '最小NAND設計',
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
    explanation:
      '素直に展開すると 5 個必要な NAND を、共通項 N1 = ¬(A∧B) の共有によって 4 個に圧縮する古典的名設計です。1 チップ 4 ゲート入りの 7400 IC ちょうど 1 個で XOR が作れます。',
  },
  {
    id: 'ch_lv4_eq2bit',
    slug: 'two-bit-comparator',
    level: 4,
    order: 21,
    title: '2bit 一致判定器',
    concept: 'ビット一致比較',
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
    explanation:
      '各ビットを並列に XNOR 比較して AND で集約する構造は、桁数が増えても遅延が少なく、CPU の条件分岐（== 演算）やアドレス照合にそのまま使われます。',
  },
  {
    id: 'ch_lv4_decoder2to4',
    slug: 'decoder-2to4',
    level: 4,
    order: 22,
    title: '2→4 アドレスデコーダ',
    concept: 'アドレスデコーダ',
    summary: '2bit アドレス (A1,A0) に対応する Y0〜Y3 の 1 本だけを 1 にする',
    mission:
      '2bit の 2 進アドレス (A1, A0) が表す番号 0〜3 に対応し、Y0〜Y3 のうち該当する 1 本だけを 1、残りをすべて 0 にするデコーダを設計してください。',
    inputs: [
      { id: 'ch_in_a1', label: 'A1', x: 80, y: 120 },
      { id: 'ch_in_a0', label: 'A0', x: 80, y: 280 },
    ],
    outputs: [
      { id: 'ch_out_y0', label: 'Y0', x: 720, y: 60 },
      { id: 'ch_out_y1', label: 'Y1', x: 720, y: 160 },
      { id: 'ch_out_y2', label: 'Y2', x: 720, y: 260 },
      { id: 'ch_out_y3', label: 'Y3', x: 720, y: 360 },
    ],
    expectedOutputs: ({ ch_in_a1, ch_in_a0 }) => ({
      ch_out_y0: ch_in_a1 === 0 && ch_in_a0 === 0 ? 1 : 0,
      ch_out_y1: ch_in_a1 === 0 && ch_in_a0 === 1 ? 1 : 0,
      ch_out_y2: ch_in_a1 === 1 && ch_in_a0 === 0 ? 1 : 0,
      ch_out_y3: ch_in_a1 === 1 && ch_in_a0 === 1 ? 1 : 0,
    }),
    parGates: 6,
    goodGates: 8,
    hints: [
      'まず ¬A1 と ¬A0 を 1 個ずつ作っておけば、4 つの出力すべてで反転信号を使い回せます。',
      '6 ゲート構成：NOT×2 で ¬A1・¬A0 を作り、Y0=¬A1∧¬A0、Y1=¬A1∧A0、Y2=A1∧¬A0、Y3=A1∧A0 を AND×4 で組みます。',
    ],
    explanation:
      'デコーダは 2 進数のアドレスを「ワンホット（1 本だけ ON）」信号へ変換します。RAM のワード線選択や CPU の命令コード（オペコード）解読の心臓部です。',
  },
  {
    id: 'ch_lv4_gt2bit',
    slug: 'two-bit-greater',
    level: 4,
    order: 23,
    title: '2bit 大小比較器 (A > B)',
    concept: '数値大小比較 (ALU)',
    summary: '2bit 整数 A=(A1,A0) が B=(B1,B0) より大きいとき GT = 1',
    mission:
      '2bit の符号なし整数 A=(A1, A0) と B=(B1, B0) を比較し、A > B のときだけ GT = 1 を出力する比較器を設計してください（FULL ADD・MUX2 禁止）。',
    inputs: [
      { id: 'ch_in_a1', label: 'A1', x: 60, y: 60 },
      { id: 'ch_in_a0', label: 'A0', x: 60, y: 160 },
      { id: 'ch_in_b1', label: 'B1', x: 60, y: 280 },
      { id: 'ch_in_b0', label: 'B0', x: 60, y: 380 },
    ],
    outputs: [{ id: 'ch_out_gt', label: 'GT', x: 840, y: 220 }],
    expectedOutputs: ({ ch_in_a1, ch_in_a0, ch_in_b1, ch_in_b0 }) => {
      const a = ch_in_a1 * 2 + ch_in_a0;
      const b = ch_in_b1 * 2 + ch_in_b0;
      return { ch_out_gt: a > b ? 1 : 0 };
    },
    forbiddenGates: ['ADDER', 'MUX2'],
    parGates: 7,
    goodGates: 9,
    hints: [
      '「上位桁で A1 > B1（A1=1 かつ B1=0）」、または「上位桁が等しく（A1 XNOR B1）かつ下位桁で A0 > B0」の 2 ケースに分けます。',
      '7 ゲート構成：gt1 = A1∧¬B1、eq1 = A1 XNOR B1、gt0 = A0∧¬B0 を作り、GT = gt1 ∨ (eq1 ∧ gt0) で完成します。',
    ],
    explanation:
      '上位ビットから順に大小を確定し、同値のときだけ下位ビットの判定を引き継ぐ階層構造は、マグニチュードコンパレータ（数値比較器）の標準設計です。',
  },
  {
    id: 'ch_lv4_adder2bit',
    slug: 'two-bit-adder',
    level: 4,
    order: 24,
    title: '2bit 加算器 (リップルキャリー)',
    concept: '多ビット加算器 (CPU)',
    summary: '2bit 整数 A + B を計算し 3bit 結果 (Cout, S1, S0) を出力',
    mission:
      'FULL ADD・MUX2 を使わずに、2bit 整数 A=(A1, A0) と B=(B1, B0) を足し算し、下位和 S0・上位和 S1・桁上げ Cout を出力してください。',
    inputs: [
      { id: 'ch_in_a1', label: 'A1', x: 60, y: 60 },
      { id: 'ch_in_a0', label: 'A0', x: 60, y: 160 },
      { id: 'ch_in_b1', label: 'B1', x: 60, y: 280 },
      { id: 'ch_in_b0', label: 'B0', x: 60, y: 380 },
    ],
    outputs: [
      { id: 'ch_out_cout', label: 'Cout', x: 920, y: 100 },
      { id: 'ch_out_s1', label: 'S1', x: 920, y: 220 },
      { id: 'ch_out_s0', label: 'S0', x: 920, y: 340 },
    ],
    expectedOutputs: ({ ch_in_a1, ch_in_a0, ch_in_b1, ch_in_b0 }) => {
      const sum = (ch_in_a1 * 2 + ch_in_a0) + (ch_in_b1 * 2 + ch_in_b0);
      return {
        ch_out_cout: ((sum >> 2) & 1) as 0 | 1,
        ch_out_s1: ((sum >> 1) & 1) as 0 | 1,
        ch_out_s0: (sum & 1) as 0 | 1,
      };
    },
    forbiddenGates: ['ADDER', 'MUX2'],
    parGates: 7,
    goodGates: 9,
    hints: [
      '下位桁 (A0, B0) は半加算器（2 ゲート）で S0 と桁上げ C0 を求め、上位桁 (A1, B1, C0) を全加算器（5 ゲート）で足します。',
      '7 ゲート構成：S0 = A0⊕B0、C0 = A0∧B0。上位は P1 = A1⊕B1 を使い、S1 = P1⊕C0、Cout = (A1∧B1)∨(P1∧C0) と接続します。',
    ],
    explanation:
      '下位の桁上げを上位へ鎖のようにつなぐ方式をリップルキャリー加算器と呼びます。半加算器と全加算器を組み合わせることで、どんな桁数の足し算も構築できます。',
  },

  // ---------------------------------------------------------------------------
  // Lv.5 実用ギミック (6問)
  // ---------------------------------------------------------------------------
  {
    id: 'ch_lv5_vending',
    slug: 'smart-vending',
    level: 5,
    order: 25,
    title: '自販機の販売判定',
    concept: '条件制御 (自動販売機)',
    summary: '金額・在庫・メンテ状態から商品排出 Y と売切ランプ E を制御',
    mission:
      '金額OK (M=1)・在庫あり (S=1)・メンテナンス中でない (X=0) のすべてを満たすときだけ商品排出 Y = 1、また在庫なし (S=0) のときに売切ランプ E = 1 になる回路を設計してください。',
    inputs: [
      { id: 'ch_in_m', label: 'M', x: 60, y: 80 },
      { id: 'ch_in_s', label: 'S', x: 60, y: 200 },
      { id: 'ch_in_x', label: 'X', x: 60, y: 320 },
    ],
    outputs: [
      { id: 'ch_out_y', label: 'Y', x: 680, y: 120 },
      { id: 'ch_out_e', label: 'E', x: 680, y: 280 },
    ],
    expectedOutputs: ({ ch_in_m, ch_in_s, ch_in_x }) => ({
      ch_out_y: ch_in_m === 1 && ch_in_s === 1 && ch_in_x === 0 ? 1 : 0,
      ch_out_e: ch_in_s === 0 ? 1 : 0,
    }),
    forbiddenGates: ['ADDER', 'MUX2'],
    parGates: 3,
    goodGates: 5,
    hints: [
      '売切ランプ E = ¬S を先に作ると、その反転信号をド・モルガンの法則で Y 側にも再利用できます。',
      '3 ゲート最小構成：E = NOT(S)、S∧¬X = NOR(E, X)、Y = AND(M, S∧¬X) で完成します（素直な 4 ゲート構成でもクリア可能です）。',
    ],
    explanation:
      '自動販売機などの組み込み機器では「販売条件」と「売切表示」を共通の中間信号から同時に生成します。¬S を NOR と組み合わせることでゲート数を削減できます。',
  },
  {
    id: 'ch_lv5_crossing',
    slug: 'railroad-crossing',
    level: 5,
    order: 26,
    title: '踏切の警報＆遮断機',
    concept: '安全インターロック',
    summary: '上下線センサ A・B と保守解除 M から警報音 W と遮断機 G を制御',
    mission:
      '上りセンサ A または下りセンサ B が反応したら常に警報音 W = 1 にし、さらに保守解除 M が 0 のときだけ遮断機 G = 1 を降ろす安全制御回路を作成してください。',
    inputs: [
      { id: 'ch_in_a', label: 'A', x: 60, y: 80 },
      { id: 'ch_in_b', label: 'B', x: 60, y: 200 },
      { id: 'ch_in_m', label: 'M', x: 60, y: 320 },
    ],
    outputs: [
      { id: 'ch_out_w', label: 'W', x: 680, y: 120 },
      { id: 'ch_out_g', label: 'G', x: 680, y: 280 },
    ],
    expectedOutputs: ({ ch_in_a, ch_in_b, ch_in_m }) => {
      const train: 0 | 1 = ch_in_a === 1 || ch_in_b === 1 ? 1 : 0;
      return {
        ch_out_w: train,
        ch_out_g: train === 1 && ch_in_m === 0 ? 1 : 0,
      };
    },
    forbiddenGates: ['ADDER', 'MUX2'],
    parGates: 3,
    goodGates: 5,
    hints: [
      'まず「列車が近づいているか」を A OR B で 1 本の信号 W にまとめましょう。',
      '3 ゲート構成：W = OR(A, B) を出力へ分岐しつつ、NOT(M) と W を AND に通して G を出力します。',
    ],
    explanation:
      '保守作業中でも列車接近の警報音だけは止めない設計は、現実の鉄道保安でも重要な安全原則です。共通の検知信号 W を分岐させることで無駄のない配線になります。',
  },
  {
    id: 'ch_lv5_traffic',
    slug: 'traffic-light',
    level: 5,
    order: 27,
    title: 'フェイルセーフ3色信号機',
    concept: 'フェイルセーフデコード',
    summary: '2bit制御 (S1,S0) から青・黄・赤を排他点灯（異常値 11 も安全に赤）',
    mission:
      '制御コード (S1, S0) に応じて、00=青(G)、01=黄(Y)、10=赤(R) を点灯させてください。未定義コード 11 が入力された場合も安全側（フェイルセーフ）として赤 R = 1 を点灯させます。',
    inputs: [
      { id: 'ch_in_s1', label: 'S1', x: 60, y: 120 },
      { id: 'ch_in_s0', label: 'S0', x: 60, y: 280 },
    ],
    outputs: [
      { id: 'ch_out_g', label: 'G', x: 680, y: 80 },
      { id: 'ch_out_y', label: 'Y', x: 680, y: 200 },
      { id: 'ch_out_r', label: 'R', x: 680, y: 320 },
    ],
    expectedOutputs: ({ ch_in_s1, ch_in_s0 }) => ({
      ch_out_g: ch_in_s1 === 0 && ch_in_s0 === 0 ? 1 : 0,
      ch_out_y: ch_in_s1 === 0 && ch_in_s0 === 1 ? 1 : 0,
      ch_out_r: ch_in_s1 === 1 ? 1 : 0,
    }),
    forbiddenGates: ['ADDER', 'MUX2'],
    parGates: 3,
    goodGates: 5,
    hints: [
      '赤 R が点灯する 10 と 11 に共通するビットに注目すると、R はゲート不要で直結できます。',
      '3 ゲート最小構成：R は S1 を直結、G = NOR(S1, S0)、Y = AND(NOT(S1), S0) で全条件を満たします。',
    ],
    explanation:
      '未定義状態（11）を安全な「赤」へまとめることで、安全性が高まるだけでなく回路も劇的に簡略化されます。このように不要状態を安全側へ吸収する工夫は実務のハードウェア設計で頻繁に使われます。',
  },
  {
    id: 'ch_lv5_pinlock',
    slug: 'pin-lock-1010',
    level: 5,
    order: 28,
    title: '4bit 暗証番号ロック',
    concept: 'パターン一致デコード',
    summary: '4bit入力が秘密コード 1010 のときだけ解錠 OPEN、それ以外は LOCK',
    mission:
      '4bit 入力 (B3, B2, B1, B0) が暗証コード「1010」と完全一致したときだけ解錠 OPEN = 1、それ以外のすべての組み合わせでは施錠表示 LOCK = 1 になる電子錠を作成してください。',
    inputs: [
      { id: 'ch_in_b3', label: 'B3', x: 60, y: 60 },
      { id: 'ch_in_b2', label: 'B2', x: 60, y: 160 },
      { id: 'ch_in_b1', label: 'B1', x: 60, y: 260 },
      { id: 'ch_in_b0', label: 'B0', x: 60, y: 360 },
    ],
    outputs: [
      { id: 'ch_out_open', label: 'OPEN', x: 760, y: 140 },
      { id: 'ch_out_lock', label: 'LOCK', x: 760, y: 280 },
    ],
    expectedOutputs: ({ ch_in_b3, ch_in_b2, ch_in_b1, ch_in_b0 }) => {
      const ok: 0 | 1 =
        ch_in_b3 === 1 && ch_in_b2 === 0 && ch_in_b1 === 1 && ch_in_b0 === 0
          ? 1
          : 0;
      return {
        ch_out_open: ok,
        ch_out_lock: ok === 1 ? 0 : 1,
      };
    },
    forbiddenGates: ['ADDER', 'MUX2'],
    parGates: 4,
    goodGates: 7,
    hints: [
      '「1 であるべき組 (B3, B1)」は AND でまとめ、「0 であるべき組 (B2, B0)」は 1 つのゲートで同時にチェックできます。',
      '4 ゲート最小構成：AND(B3, B1) と NOR(B2, B0) を作り、両者を AND で結合して OPEN、さらに NOT(OPEN) で LOCK を出力します。',
    ],
    explanation:
      '特定のビット列を検出するアドレスデコーダや電子錠では、「0 になるべきビット群を NOR で一括判定」すると NOT ゲートを大幅に節約できます。',
  },
  {
    id: 'ch_lv5_elevator',
    slug: 'elevator-priority',
    level: 5,
    order: 29,
    title: 'エレベーター優先呼出',
    concept: 'プライオリティエンコーダ',
    summary: '3F・2F・1Fボタンから最上階を優先して 2bit 行先 (D1,D0) を出力',
    mission:
      '各階の呼出ボタン (F3, F2, F1) から最も高い階を優先し、2bit 行先コード (D1, D0) を出力してください（3F=11, 2F=10, 1F=01, 呼出なし=00）。',
    inputs: [
      { id: 'ch_in_f3', label: 'F3', x: 60, y: 80 },
      { id: 'ch_in_f2', label: 'F2', x: 60, y: 200 },
      { id: 'ch_in_f1', label: 'F1', x: 60, y: 320 },
    ],
    outputs: [
      { id: 'ch_out_d1', label: 'D1', x: 740, y: 120 },
      { id: 'ch_out_d0', label: 'D0', x: 740, y: 280 },
    ],
    expectedOutputs: ({ ch_in_f3, ch_in_f2, ch_in_f1 }) => {
      if (ch_in_f3 === 1) return { ch_out_d1: 1, ch_out_d0: 1 };
      if (ch_in_f2 === 1) return { ch_out_d1: 1, ch_out_d0: 0 };
      if (ch_in_f1 === 1) return { ch_out_d1: 0, ch_out_d0: 1 };
      return { ch_out_d1: 0, ch_out_d0: 0 };
    },
    forbiddenGates: ['ADDER', 'MUX2'],
    parGates: 4,
    goodGates: 6,
    hints: [
      '上位ビット D1 は 3F または 2F のときに 1 になります。下位ビット D0 は「3F」または「2F が押されておらず 1F」のとき 1 です。',
      '4 ゲート構成：D1 = OR(F3, F2)、D0 = OR(F3, AND(NOT(F2), F1)) で完成します。',
    ],
    explanation:
      '複数入力から優先順位の高い番号を 2 進数へ変換する回路を「プライオリティエンコーダ」と呼びます。CPU の割り込み優先度調停やキーボード入力処理の要となる回路です。',
  },
  {
    id: 'ch_lv5_tank',
    slug: 'water-tank-control',
    level: 5,
    order: 30,
    title: '自動給水＆異常検知タンク',
    concept: 'センサ矛盾検知＆自動制御',
    summary: '電源 P と満水 H・下限 L センサから給水 PUMP と異常 ERR を制御',
    mission:
      '電源 P=1 で水が空（満水 H=0 かつ 下限 L=0）のとき給水 PUMP = 1。また物理的にありえない「上だけ濡れている (H=1, L=0)」状態を検知したら電源にかかわらず ERR = 1 を出力してください。',
    inputs: [
      { id: 'ch_in_p', label: 'P', x: 60, y: 80 },
      { id: 'ch_in_h', label: 'H', x: 60, y: 200 },
      { id: 'ch_in_l', label: 'L', x: 60, y: 320 },
    ],
    outputs: [
      { id: 'ch_out_pump', label: 'PUMP', x: 740, y: 120 },
      { id: 'ch_out_err', label: 'ERR', x: 740, y: 280 },
    ],
    expectedOutputs: ({ ch_in_p, ch_in_h, ch_in_l }) => ({
      ch_out_pump: ch_in_p === 1 && ch_in_h === 0 && ch_in_l === 0 ? 1 : 0,
      ch_out_err: ch_in_h === 1 && ch_in_l === 0 ? 1 : 0,
    }),
    forbiddenGates: ['ADDER', 'MUX2'],
    parGates: 4,
    goodGates: 6,
    hints: [
      '「H=0 かつ L=0」は NOR ゲート 1 個で判定できます。ERR は「H=1 かつ L=0」をそのまま組みましょう。',
      '4 ゲート構成：PUMP = AND(P, NOR(H, L))、ERR = AND(H, NOT(L)) でスマートに組めます。',
    ],
    explanation:
      '産業プラントや家電の水位制御では、単にポンプを動かすだけでなくセンサ故障（上下センサの矛盾）を同時に監視し、暴走を防ぐ設計が不可欠です。',
  },

  // ---------------------------------------------------------------------------
  // Lv.6 暗号・制御・総合 (6問)
  // ---------------------------------------------------------------------------
  {
    id: 'ch_lv6_cipher',
    slug: 'xor-cipher-alert',
    level: 6,
    order: 31,
    title: '2bit 暗号器＆弱鍵アラート',
    concept: 'ストリーム暗号 (XOR)',
    summary: '2bitデータと鍵を XOR 暗号化しつつ、鍵 00 のときに警告 WEAK を点灯',
    mission:
      '2bit データ (D1, D0) と 2bit 秘密鍵 (K1, K0) をビットごとに XOR して暗号文 (C1, C0) を出力してください。さらに鍵が 00（平文がそのまま漏れる弱鍵）のとき WEAK = 1 を点灯させます。',
    inputs: [
      { id: 'ch_in_d1', label: 'D1', x: 60, y: 60 },
      { id: 'ch_in_d0', label: 'D0', x: 60, y: 160 },
      { id: 'ch_in_k1', label: 'K1', x: 60, y: 260 },
      { id: 'ch_in_k0', label: 'K0', x: 60, y: 360 },
    ],
    outputs: [
      { id: 'ch_out_c1', label: 'C1', x: 680, y: 80 },
      { id: 'ch_out_c0', label: 'C0', x: 680, y: 200 },
      { id: 'ch_out_weak', label: 'WEAK', x: 680, y: 320 },
    ],
    expectedOutputs: ({ ch_in_d1, ch_in_d0, ch_in_k1, ch_in_k0 }) => ({
      ch_out_c1: (ch_in_d1 ^ ch_in_k1) as 0 | 1,
      ch_out_c0: (ch_in_d0 ^ ch_in_k0) as 0 | 1,
      ch_out_weak: ch_in_k1 === 0 && ch_in_k0 === 0 ? 1 : 0,
    }),
    forbiddenGates: ['ADDER', 'MUX2'],
    parGates: 3,
    goodGates: 5,
    hints: [
      'XOR は同じ鍵でもう一度 XOR すると元のデータに戻る可逆性があり、暗号化の基本演算です。',
      '3 ゲート構成：C1 = XOR(D1, K1)、C0 = XOR(D0, K0)、WEAK = NOR(K1, K0) で完成します。',
    ],
    explanation:
      'ワンタイムパッドや ChaCha20 などのストリーム暗号は、平文と鍵ストリームの XOR で暗号化・復号を行います。鍵が全ゼロだと平文が露出するため弱鍵チェックが重要です。',
  },
  {
    id: 'ch_lv6_gray',
    slug: 'gray-code-3bit',
    level: 6,
    order: 32,
    title: '3bit グレイコード変換器',
    concept: 'グレイコード (誤読防止)',
    summary: '3bit 2進数 (B2,B1,B0) を隣接変化が常に 1bit のグレイコードへ変換',
    mission:
      '3bit の 2 進数 (B2, B1, B0) を、数値が 1 増えても必ず 1 ビットしか変化しない「グレイコード (G2, G1, G0)」へ変換してください（G2 = B2, G1 = B2⊕B1, G0 = B1⊕B0）。',
    inputs: [
      { id: 'ch_in_b2', label: 'B2', x: 60, y: 80 },
      { id: 'ch_in_b1', label: 'B1', x: 60, y: 200 },
      { id: 'ch_in_b0', label: 'B0', x: 60, y: 320 },
    ],
    outputs: [
      { id: 'ch_out_g2', label: 'G2', x: 680, y: 80 },
      { id: 'ch_out_g1', label: 'G1', x: 680, y: 200 },
      { id: 'ch_out_g0', label: 'G0', x: 680, y: 320 },
    ],
    expectedOutputs: ({ ch_in_b2, ch_in_b1, ch_in_b0 }) => ({
      ch_out_g2: ch_in_b2,
      ch_out_g1: (ch_in_b2 ^ ch_in_b1) as 0 | 1,
      ch_out_g0: (ch_in_b1 ^ ch_in_b0) as 0 | 1,
    }),
    forbiddenGates: ['ADDER', 'MUX2'],
    parGates: 2,
    goodGates: 4,
    hints: [
      '最上位ビット G2 は元の B2 をそのまま使えます。残りの桁は隣り合う 2 ビットの差をとるだけです。',
      '2 ゲート構成：G2 は B2 を直結し、G1 = XOR(B2, B1)、G0 = XOR(B1, B0) を配線します。',
    ],
    explanation:
      '通常の 2 進数では 3(011)→4(100) で 3 ビット同時に切り替わるため、機械式エンコーダや異クロック間の転送で誤読が起きます。グレイコードは常に 1 ビット変化に抑えて誤読を防ぎます。',
  },
  {
    id: 'ch_lv6_dice',
    slug: 'electronic-dice-check',
    level: 6,
    order: 33,
    title: '電子サイコロ判定器',
    concept: '範囲判定＆属性デコード',
    summary: '3bit出目から有効目(1〜6)・大きい目(4〜6)・有効な偶数(2,4,6)を同時判定',
    mission:
      '3bit のサイコロ出目 (D2, D1, D0)（0〜7）を受け取り、有効な目 (1〜6) なら OK = 1、大きい有効目 (4〜6) なら BIG = 1、有効な偶数 (2, 4, 6) なら EVEN = 1 を出力してください（0 と 7 はすべて 0）。',
    inputs: [
      { id: 'ch_in_d2', label: 'D2', x: 60, y: 80 },
      { id: 'ch_in_d1', label: 'D1', x: 60, y: 200 },
      { id: 'ch_in_d0', label: 'D0', x: 60, y: 320 },
    ],
    outputs: [
      { id: 'ch_out_ok', label: 'OK', x: 820, y: 80 },
      { id: 'ch_out_big', label: 'BIG', x: 820, y: 200 },
      { id: 'ch_out_even', label: 'EVEN', x: 820, y: 320 },
    ],
    expectedOutputs: ({ ch_in_d2, ch_in_d1, ch_in_d0 }) => {
      const val = ch_in_d2 * 4 + ch_in_d1 * 2 + ch_in_d0;
      const ok = val >= 1 && val <= 6;
      return {
        ch_out_ok: ok ? 1 : 0,
        ch_out_big: ok && val >= 4 ? 1 : 0,
        ch_out_even: ok && val % 2 === 0 ? 1 : 0,
      };
    },
    forbiddenGates: ['ADDER', 'MUX2'],
    parGates: 6,
    goodGates: 9,
    hints: [
      '無効な目「000」と「111」に共通するのは「3 ビットすべて同じ」という性質です。つまりどれか隣同士が異なれば OK = 1 になります。',
      '6 ゲート最小構成：OK = OR(XOR(D2, D1), XOR(D1, D0))。この OK を再利用し、BIG = AND(D2, OK)、EVEN = AND(OK, NOT(D0)) で完成します。',
    ],
    explanation:
      '「0 と 7 を除外する」条件を「ビット間に 1 か所以上の違いがある (D2⊕D1)∨(D1⊕D0)」と捉え直すと、驚くほど少ないゲートで OK・BIG・EVEN の 3 出力を共有構成できます。',
  },
  {
    id: 'ch_lv6_parity_err',
    slug: 'comm-error-checker',
    level: 6,
    order: 34,
    title: '通信エラー＆無信号チェッカ',
    concept: '誤り検出＆回線監視',
    summary: '3bitデータ＋パリティ P から 1bit誤り ERR と無信号 IDLE を同時検出',
    mission:
      '受信パケット (D2, D1, D0) と偶数パリティ P を検査し、4 ビット中の 1 の個数が奇数なら通信誤り ERR = 1、4 ビットすべてが 0 なら回線無信号 IDLE = 1 を出力してください。',
    inputs: [
      { id: 'ch_in_d2', label: 'D2', x: 60, y: 60 },
      { id: 'ch_in_d1', label: 'D1', x: 60, y: 160 },
      { id: 'ch_in_d0', label: 'D0', x: 60, y: 260 },
      { id: 'ch_in_p', label: 'P', x: 60, y: 360 },
    ],
    outputs: [
      { id: 'ch_out_err', label: 'ERR', x: 760, y: 140 },
      { id: 'ch_out_idle', label: 'IDLE', x: 760, y: 280 },
    ],
    expectedOutputs: ({ ch_in_d2, ch_in_d1, ch_in_d0, ch_in_p }) => {
      const ones = ch_in_d2 + ch_in_d1 + ch_in_d0 + ch_in_p;
      return {
        ch_out_err: ones % 2 === 1 ? 1 : 0,
        ch_out_idle: ones === 0 ? 1 : 0,
      };
    },
    forbiddenGates: ['ADDER', 'MUX2'],
    parGates: 6,
    goodGates: 8,
    hints: [
      'ERR は 4 入力すべての XOR ツリー、IDLE は 4 入力すべての OR を最後に否定（NOR）するツリーで作れます。',
      '6 ゲート構成：ERR = XOR(XOR(D2, D1), XOR(D0, P))、IDLE = NOR(OR(D2, D1), OR(D0, P)) で対称に組めます。',
    ],
    explanation:
      'UART などのシリアル通信やメモリ ECC では、パリティ検査でビット反転を検知しつつ、全ゼロ（回線断線や無送信状態）も並行して監視します。2 分木構造にすると信号遅延も最小になります。',
  },
  {
    id: 'ch_lv6_door',
    slug: 'smart-door-safety',
    level: 6,
    order: 35,
    title: '自動ドア安全コントローラ',
    concept: '優先割り込み制御',
    summary: '内外センサ・夜間施錠に加え、挟み込み検知 B を最優先開放＆異常警告',
    mission:
      '通常は施錠なし (L=0) かつ内側 I または外側 O が反応したらドアを開けます (OPEN=1)。ただし安全ビーム B=1 が反応したら施錠中でも最優先で OPEN=1 とし、施錠中かつ B=1 のときは異常警告 WARN=1 を出してください。',
    inputs: [
      { id: 'ch_in_i', label: 'I', x: 60, y: 60 },
      { id: 'ch_in_o', label: 'O', x: 60, y: 160 },
      { id: 'ch_in_b', label: 'B', x: 60, y: 260 },
      { id: 'ch_in_l', label: 'L', x: 60, y: 360 },
    ],
    outputs: [
      { id: 'ch_out_open', label: 'OPEN', x: 800, y: 140 },
      { id: 'ch_out_warn', label: 'WARN', x: 800, y: 280 },
    ],
    expectedOutputs: ({ ch_in_i, ch_in_o, ch_in_b, ch_in_l }) => {
      const normalOpen = ch_in_l === 0 && (ch_in_i === 1 || ch_in_o === 1);
      return {
        ch_out_open: ch_in_b === 1 || normalOpen ? 1 : 0,
        ch_out_warn: ch_in_b === 1 && ch_in_l === 1 ? 1 : 0,
      };
    },
    forbiddenGates: ['ADDER', 'MUX2'],
    parGates: 5,
    goodGates: 7,
    hints: [
      '通常開放条件は「¬L ∧ (I ∨ O)」です。最後に安全ビーム B を OR で合流させると最優先で上書きできます。',
      '5 ゲート構成：OPEN = OR(B, AND(NOT(L), OR(I, O)))、WARN = AND(B, L) で完成します。',
    ],
    explanation:
      '自動ドアやエレベーター扉では、人命に関わる挟み込み防止センサが施錠モードより高い優先度を持ちます。通常条件と安全割り込みを分離することで、意図しない誤動作を防げます。',
  },
  {
    id: 'ch_lv6_mini_alu',
    slug: 'mini-alu-1bit',
    level: 6,
    order: 36,
    title: '1bit 万能ミニ ALU',
    concept: '演算装置 (ALU + MUX)',
    summary: '2bit命令 (OP1,OP0) で AND / OR / XOR / NAND の 4 演算を自在に切替',
    mission:
      '入力 A・B に対し、2bit 命令コード (OP1, OP0) に従って演算結果を Y へ出力する 1bit ミニ ALU を設計してください（00: AND, 01: OR, 10: XOR, 11: NAND）。MUX 2:1 を活用できます。',
    inputs: [
      { id: 'ch_in_a', label: 'A', x: 60, y: 60 },
      { id: 'ch_in_b', label: 'B', x: 60, y: 160 },
      { id: 'ch_in_op1', label: 'OP1', x: 60, y: 280 },
      { id: 'ch_in_op0', label: 'OP0', x: 60, y: 380 },
    ],
    outputs: [{ id: 'ch_out_y', label: 'Y', x: 920, y: 220 }],
    expectedOutputs: ({ ch_in_a, ch_in_b, ch_in_op1, ch_in_op0 }) => {
      const op = ch_in_op1 * 2 + ch_in_op0;
      if (op === 0) return { ch_out_y: ch_in_a === 1 && ch_in_b === 1 ? 1 : 0 };
      if (op === 1) return { ch_out_y: ch_in_a === 1 || ch_in_b === 1 ? 1 : 0 };
      if (op === 2) return { ch_out_y: (ch_in_a ^ ch_in_b) as 0 | 1 };
      return { ch_out_y: ch_in_a === 1 && ch_in_b === 1 ? 0 : 1 };
    },
    forbiddenGates: ['ADDER'],
    parGates: 7,
    goodGates: 10,
    hints: [
      'まず A と B から AND・OR・XOR・NAND の 4 つの結果を並列に計算しておき、MUX 2:1 のトーナメント（2段構成）で 1 つを選びます。',
      '7 ゲート構成：MUX1(AND, OR, S=OP0) と MUX2(XOR, NAND, S=OP0) の出力を、最終段の MUX3(MUX1, MUX2, S=OP1) で切り替えて Y へつなぎます。',
    ],
    explanation:
      'すべての候補演算を並列に実行し、命令コード（オペコード）でマルチプレクサを切り替える構造こそが、本物の CPU に搭載される ALU（算術論理演算装置）の心臓部です。全36問の総仕上げです！',
  },
];

export function getChallengeById(id: string): ChallengeDefinition | undefined {
  return CHALLENGES.find((c) => c.id === id);
}

export function getChallengeBySlug(slug: string): ChallengeDefinition | undefined {
  const cleaned = slug.trim().replace(/^\/+|\/+$/g, '');
  return CHALLENGES.find((c) => c.slug === cleaned || c.id === cleaned);
}

export function getPreviousChallenge(currentId: string): ChallengeDefinition | undefined {
  const idx = CHALLENGES.findIndex((c) => c.id === currentId);
  if (idx <= 0) return undefined;
  return CHALLENGES[idx - 1];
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
  if (
    gateType === 'CLOCK' ||
    gateType === 'DFF' ||
    gateType === 'REG4' ||
    gateType === 'ROM16' ||
    gateType === 'ALU4' ||
    gateType === 'DEC24' ||
    gateType === 'HEX7SEG' ||
    gateType === 'LEDMATRIX' ||
    gateType === 'CUSTOM'
  ) {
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
