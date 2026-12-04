import type {
  CircuitDocument,
  CircuitNode,
  CircuitState,
  CustomBlockLibraryItem,
  GateType,
} from '../types/circuit';
import {
  bundleNodesIntoCustomBlock,
  type CustomPinConfigOverride,
} from './circuitOps';
import { simulateCircuit } from './simulation';

export const CUSTOM_IC_LIMITS = {
  MAX_TITLE_LENGTH: 48,
  MAX_MEMO_LENGTH: 300,
  MAX_INTERNAL_NODES: 250,
  MAX_INTERNAL_WIRES: 600,
  MAX_INPUT_PINS: 32,
  MAX_OUTPUT_PINS: 32,
  MAX_NESTING_DEPTH: 6,
  WARN_PIN_COUNT: 12,
} as const;

export const DISALLOWED_CUSTOM_INTERNAL_TYPES = new Set<GateType>([
  'HEX7SEG',
  'LEDMATRIX',
]);

export type CustomValidationCode =
  | 'EMPTY_SELECTION'
  | 'ONLY_REROUTE'
  | 'DISPLAY_ONLY_DEVICE'
  | 'NO_OUTPUT_PINS'
  | 'CIRCULAR_REFERENCE'
  | 'MAX_DEPTH_EXCEEDED'
  | 'LIMIT_EXCEEDED'
  | 'INVALID_TITLE'
  | 'NO_INPUT_PINS'
  | 'INTERNAL_CLOCK'
  | 'COMBINATIONAL_CYCLE'
  | 'MANY_PINS'
  | 'DUPLICATE_PIN_LABELS';

export interface CustomValidationIssue {
  code: CustomValidationCode;
  severity: 'error' | 'warning';
  message: string;
}

export interface CustomBlockValidationResult {
  canCreate: boolean;
  errors: CustomValidationIssue[];
  warnings: CustomValidationIssue[];
}

/**
 * Computes the maximum nesting depth of CUSTOM blocks within a node list.
 * Returns 0 if there are no CUSTOM nodes, 1 if there is a flat CUSTOM node, etc.
 */
export function getCustomNestingDepth(nodes: CircuitNode[], guard = 0): number {
  if (guard >= 16) return guard;
  let maxDepth = 0;
  for (const node of nodes) {
    if (node.type === 'CUSTOM' && node.custom) {
      const innerDepth = 1 + getCustomNestingDepth(node.custom.nodes, guard + 1);
      if (innerDepth > maxDepth) maxDepth = innerDepth;
    }
  }
  return maxDepth;
}

/**
 * Recursively collects every libraryId referenced by CUSTOM nodes inside a node tree.
 */
export function collectReferencedLibraryIds(
  nodes: CircuitNode[],
  out: Set<string> = new Set(),
  guard = 0,
): Set<string> {
  if (guard >= 16) return out;
  for (const node of nodes) {
    if (node.type === 'CUSTOM' && node.custom) {
      if (node.custom.libraryId) {
        out.add(node.custom.libraryId);
      }
      collectReferencedLibraryIds(node.custom.nodes, out, guard + 1);
    }
  }
  return out;
}

/**
 * Returns true if placing `candidateLibraryId` inside `editingLibraryId`
 * would introduce direct self-recursion or a transitive circular dependency (A -> B -> A).
 */
export function wouldCreateCircularDependency(
  editingLibraryId: string | undefined,
  candidateLibraryId: string,
  customLibrary: CustomBlockLibraryItem[],
): boolean {
  if (!editingLibraryId) return false;
  if (candidateLibraryId === editingLibraryId) return true;

  const byId = new Map(customLibrary.map((item) => [item.id, item]));
  const visited = new Set<string>([candidateLibraryId]);
  const queue: string[] = [candidateLibraryId];

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    const item = byId.get(currentId);
    if (!item) continue;
    const refs = collectReferencedLibraryIds(item.block.nodes);
    for (const refId of refs) {
      if (refId === editingLibraryId) return true;
      if (!visited.has(refId)) {
        visited.add(refId);
        queue.push(refId);
      }
    }
  }

  return false;
}

function collectDisallowedDisplayTypes(
  nodes: CircuitNode[],
  found: Set<GateType> = new Set(),
  guard = 0,
): Set<GateType> {
  if (guard >= 12) return found;
  for (const node of nodes) {
    if (DISALLOWED_CUSTOM_INTERNAL_TYPES.has(node.type)) {
      found.add(node.type);
    }
    if (node.type === 'CUSTOM' && node.custom) {
      collectDisallowedDisplayTypes(node.custom.nodes, found, guard + 1);
    }
  }
  return found;
}

function containsClockNode(nodes: CircuitNode[], guard = 0): boolean {
  if (guard >= 12) return false;
  for (const node of nodes) {
    if (node.type === 'CLOCK') return true;
    if (node.type === 'CUSTOM' && node.custom) {
      if (containsClockNode(node.custom.nodes, guard + 1)) return true;
    }
  }
  return false;
}

export function validateCustomBlockCandidate(params: {
  state: CircuitState;
  selectedNodeIds?: Set<string>;
  customLibrary?: CustomBlockLibraryItem[];
  editingLibraryId?: string;
  inputOverrides?: CustomPinConfigOverride[];
  outputOverrides?: CustomPinConfigOverride[];
  title?: string;
}): CustomBlockValidationResult {
  const {
    state,
    customLibrary = [],
    editingLibraryId,
    inputOverrides,
    outputOverrides,
    title,
  } = params;
  const selectedIds =
    params.selectedNodeIds ?? new Set(state.nodes.map((n) => n.id));

  const errors: CustomValidationIssue[] = [];
  const warnings: CustomValidationIssue[] = [];

  const selectedNodes = state.nodes.filter((n) => selectedIds.has(n.id));
  if (selectedNodes.length === 0) {
    errors.push({
      code: 'EMPTY_SELECTION',
      severity: 'error',
      message: 'カスタムICにする部品が選択されていません。',
    });
    return { canCreate: false, errors, warnings };
  }

  const nonRerouteNodes = selectedNodes.filter((n) => n.type !== 'REROUTE');
  if (nonRerouteNodes.length === 0) {
    errors.push({
      code: 'ONLY_REROUTE',
      severity: 'error',
      message: '中継点（REROUTE）だけではカスタムICを作成できません。論理ゲートなどの部品を含めてください。',
    });
    return { canCreate: false, errors, warnings };
  }

  // 1. Disallow display-only / visual sink devices inside a black-box IC
  const displayDevices = collectDisallowedDisplayTypes(selectedNodes);
  if (displayDevices.size > 0) {
    const names = Array.from(displayDevices)
      .map((t) => (t === 'HEX7SEG' ? '7セグメント表示器' : 'LEDマトリクス'))
      .join('・');
    errors.push({
      code: 'DISPLAY_ONLY_DEVICE',
      severity: 'error',
      message: `${names}などの表示専用部品は、カスタムIC化すると外から見えなくなるため含められません。出力ピン経由で外側に接続してください。`,
    });
  }

  // 2. Check circular reference against editingLibraryId
  if (editingLibraryId) {
    const referencedIds = collectReferencedLibraryIds(selectedNodes);
    for (const refId of referencedIds) {
      if (wouldCreateCircularDependency(editingLibraryId, refId, customLibrary)) {
        errors.push({
          code: 'CIRCULAR_REFERENCE',
          severity: 'error',
          message: '自分自身や循環参照となるカスタムICを内部に含めることはできません。',
        });
        break;
      }
    }
  }

  // 3. Check nesting depth limit (adding 1 level for the new wrapper)
  const resultingDepth = 1 + getCustomNestingDepth(selectedNodes);
  if (resultingDepth > CUSTOM_IC_LIMITS.MAX_NESTING_DEPTH) {
    errors.push({
      code: 'MAX_DEPTH_EXCEEDED',
      severity: 'error',
      message: `カスタムICの入れ子階層が上限（${CUSTOM_IC_LIMITS.MAX_NESTING_DEPTH}階層）を超えています。`,
    });
  }

  // 4. Optional title validation when explicitly provided
  if (title !== undefined) {
    const trimmed = title.trim();
    if (trimmed.length === 0) {
      errors.push({
        code: 'INVALID_TITLE',
        severity: 'error',
        message: 'カスタムICの名前を入力してください（1〜48文字）。',
      });
    } else if (trimmed.length > CUSTOM_IC_LIMITS.MAX_TITLE_LENGTH) {
      errors.push({
        code: 'INVALID_TITLE',
        severity: 'error',
        message: `カスタムICの名前は${CUSTOM_IC_LIMITS.MAX_TITLE_LENGTH}文字以内にしてください。`,
      });
    }
  }

  // 5. Dry-run bundle to inspect pin counts, internal size, and simulation behavior
  const dryRun = bundleNodesIntoCustomBlock(state, selectedIds, {
    title: title?.trim() || 'プレビュー',
    snap: false,
    inputOverrides,
    outputOverrides,
  });

  if (!dryRun.ok || !dryRun.customNode.custom) {
    errors.push({
      code: 'EMPTY_SELECTION',
      severity: 'error',
      message: dryRun.ok ? 'カスタムICの構造を解析できませんでした。' : dryRun.error,
    });
    return { canCreate: false, errors, warnings };
  }

  const block = dryRun.customNode.custom;

  // Must have at least 1 external output pin
  if (block.outputs.length === 0) {
    errors.push({
      code: 'NO_OUTPUT_PINS',
      severity: 'error',
      message: '外部出力ピンが0本のためカスタムICにできません。出力につながる部品、またはOUTPUT端子を含めてください。',
    });
  }

  // Firestore & performance safety bounds
  if (block.nodes.length > CUSTOM_IC_LIMITS.MAX_INTERNAL_NODES) {
    errors.push({
      code: 'LIMIT_EXCEEDED',
      severity: 'error',
      message: `内部部品数が上限（${CUSTOM_IC_LIMITS.MAX_INTERNAL_NODES}個）を超えています（現在 ${block.nodes.length}個）。`,
    });
  }
  if (block.wires.length > CUSTOM_IC_LIMITS.MAX_INTERNAL_WIRES) {
    errors.push({
      code: 'LIMIT_EXCEEDED',
      severity: 'error',
      message: `内部配線数が上限（${CUSTOM_IC_LIMITS.MAX_INTERNAL_WIRES}本）を超えています（現在 ${block.wires.length}本）。`,
    });
  }
  if (block.inputs.length > CUSTOM_IC_LIMITS.MAX_INPUT_PINS) {
    errors.push({
      code: 'LIMIT_EXCEEDED',
      severity: 'error',
      message: `外部入力ピンが上限（${CUSTOM_IC_LIMITS.MAX_INPUT_PINS}本）を超えています（現在 ${block.inputs.length}本）。`,
    });
  }
  if (block.outputs.length > CUSTOM_IC_LIMITS.MAX_OUTPUT_PINS) {
    errors.push({
      code: 'LIMIT_EXCEEDED',
      severity: 'error',
      message: `外部出力ピンが上限（${CUSTOM_IC_LIMITS.MAX_OUTPUT_PINS}本）を超えています（現在 ${block.outputs.length}本）。`,
    });
  }

  // Friendly non-blocking warnings
  if (block.inputs.length === 0) {
    warnings.push({
      code: 'NO_INPUT_PINS',
      severity: 'warning',
      message: '外部入力ピンがありません（定数や固定信号を生成するICとして作成されます）。',
    });
  }

  if (containsClockNode(selectedNodes)) {
    warnings.push({
      code: 'INTERNAL_CLOCK',
      severity: 'warning',
      message: '内部にCLOCKが含まれています。外部からクロック制御したい場合は、CLOCKを外側へ出して入力ピンとして接続するのがおすすめです。',
    });
  }

  const sim = simulateCircuit(block.nodes, block.wires);
  const hasStaticCombCycle = (() => {
    const seqTypes = new Set<GateType>(['DFF', 'REG4', 'ROM16', 'INPUT', 'CLOCK', 'OUTPUT']);
    const adj = new Map<string, string[]>();
    const nodeTypeMap = new Map(block.nodes.map((n) => [n.id, n.type]));
    for (const w of block.wires) {
      const fromType = nodeTypeMap.get(w.fromNodeId);
      const toType = nodeTypeMap.get(w.toNodeId);
      if (!fromType || !toType) continue;
      if (seqTypes.has(fromType) || seqTypes.has(toType)) continue;
      const list = adj.get(w.fromNodeId);
      if (list) list.push(w.toNodeId);
      else adj.set(w.fromNodeId, [w.toNodeId]);
    }
    const color = new Map<string, 1 | 2>();
    const dfs = (id: string): boolean => {
      color.set(id, 1);
      for (const nxt of adj.get(id) ?? []) {
        const c = color.get(nxt);
        if (c === 1) return true;
        if (!c && dfs(nxt)) return true;
      }
      color.set(id, 2);
      return false;
    };
    for (const id of adj.keys()) {
      if (!color.has(id) && dfs(id)) return true;
    }
    return false;
  })();

  if (sim.hasCycle || hasStaticCombCycle) {
    warnings.push({
      code: 'COMBINATIONAL_CYCLE',
      severity: 'warning',
      message: '組み合わせ回路のフィードバックループが検出されました（SRラッチ等の意図的な構成でない場合、動作が不安定になることがあります）。',
    });
  }

  if (
    block.inputs.length > CUSTOM_IC_LIMITS.WARN_PIN_COUNT ||
    block.outputs.length > CUSTOM_IC_LIMITS.WARN_PIN_COUNT
  ) {
    warnings.push({
      code: 'MANY_PINS',
      severity: 'warning',
      message: `ピン数が多いためブロックが大きくなります（入力${block.inputs.length} / 出力${block.outputs.length}）。必要に応じて小分けにすると扱いやすくなります。`,
    });
  }

  const inLabels = block.inputs.map((p) => p.label.trim().toUpperCase());
  const outLabels = block.outputs.map((p) => p.label.trim().toUpperCase());
  const hasDupIn = new Set(inLabels).size !== inLabels.length;
  const hasDupOut = new Set(outLabels).size !== outLabels.length;
  if (hasDupIn || hasDupOut) {
    warnings.push({
      code: 'DUPLICATE_PIN_LABELS',
      severity: 'warning',
      message: '同じ名前のピンが含まれています。配線時の見分けやすさのため別の名前にするのがおすすめです。',
    });
  }

  return {
    canCreate: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Recursively renames all CUSTOM instances linked to `libraryId` inside a CircuitState.
 */
export function renameCustomLibraryItemInState(
  state: CircuitState,
  libraryId: string,
  newTitle: string,
  newMemo?: string,
): { state: CircuitState; updatedCount: number } {
  const cleanTitle = newTitle.trim().slice(0, CUSTOM_IC_LIMITS.MAX_TITLE_LENGTH);
  if (!cleanTitle) return { state, updatedCount: 0 };

  let updatedCount = 0;

  const walk = (nodes: CircuitNode[]): CircuitNode[] => {
    let changed = false;
    const mapped = nodes.map((n) => {
      if (n.type !== 'CUSTOM' || !n.custom) return n;
      const innerNodes = walk(n.custom.nodes);
      const isMatch = n.custom.libraryId === libraryId;
      if (!isMatch && innerNodes === n.custom.nodes) {
        return n;
      }
      changed = true;
      if (isMatch) updatedCount += 1;
      return {
        ...n,
        custom: {
          ...n.custom,
          ...(isMatch
            ? {
                title: cleanTitle,
                ...(newMemo !== undefined
                  ? newMemo.trim()
                    ? { memo: newMemo.trim().slice(0, CUSTOM_IC_LIMITS.MAX_MEMO_LENGTH) }
                    : { memo: undefined }
                  : {}),
              }
            : {}),
          nodes: innerNodes,
        },
      };
    });
    return changed ? mapped : nodes;
  };

  const nextNodes = walk(state.nodes);
  if (nextNodes === state.nodes) {
    return { state, updatedCount: 0 };
  }

  return {
    state: {
      nodes: nextNodes,
      wires: state.wires,
      ...(state.groups ? { groups: state.groups } : {}),
    },
    updatedCount,
  };
}

/**
 * Recursively detaches `libraryId` from all CUSTOM nodes referencing a deleted library item
 * so existing placed blocks continue functioning cleanly as standalone custom circuits.
 */
export function detachDeletedLibraryIdInState(
  state: CircuitState,
  deletedLibraryId: string,
): { state: CircuitState; detachedCount: number } {
  let detachedCount = 0;

  const walk = (nodes: CircuitNode[]): CircuitNode[] => {
    let changed = false;
    const mapped = nodes.map((n) => {
      if (n.type !== 'CUSTOM' || !n.custom) return n;
      const innerNodes = walk(n.custom.nodes);
      const isMatch = n.custom.libraryId === deletedLibraryId;
      if (!isMatch && innerNodes === n.custom.nodes) {
        return n;
      }
      changed = true;
      if (isMatch) detachedCount += 1;
      const nextCustom = { ...n.custom, nodes: innerNodes };
      if (isMatch) {
        delete nextCustom.libraryId;
      }
      return {
        ...n,
        custom: nextCustom,
      };
    });
    return changed ? mapped : nodes;
  };

  const nextNodes = walk(state.nodes);
  if (nextNodes === state.nodes) {
    return { state, detachedCount: 0 };
  }

  return {
    state: {
      nodes: nextNodes,
      wires: state.wires,
      ...(state.groups ? { groups: state.groups } : {}),
    },
    detachedCount,
  };
}

/**
 * Counts how many saved circuits and total placed instances reference a given libraryId.
 */
export function countLibraryUsageAcrossCircuits(
  circuits: CircuitDocument[],
  libraryId: string,
): { circuitCount: number; instanceCount: number } {
  let circuitCount = 0;
  let instanceCount = 0;

  const countInNodes = (nodes: CircuitNode[], guard = 0): number => {
    if (guard >= 12) return 0;
    let total = 0;
    for (const n of nodes) {
      if (n.type === 'CUSTOM' && n.custom) {
        if (n.custom.libraryId === libraryId) total += 1;
        total += countInNodes(n.custom.nodes, guard + 1);
      }
    }
    return total;
  };

  for (const doc of circuits) {
    const count = countInNodes(doc.nodes);
    if (count > 0) {
      circuitCount += 1;
      instanceCount += count;
    }
  }

  return { circuitCount, instanceCount };
}
