import type {
  CircuitDocument,
  CircuitGroup,
  CircuitNode,
  CircuitState,
  CircuitWire,
  ClipboardData,
  CustomBlockData,
  CustomBlockLibraryItem,
  CustomPortMapping,
  GateType,
  GroupColor,
  PortRef,
  WireStyle,
} from '../types/circuit';
import {
  DEFAULT_ROM16_DATA,
  GATE_DEFINITIONS,
  getNodeDefinition,
  getNodePortSpec,
  GRID_SIZE,
  sanitizeRomData,
} from './gates';

let idCounter = 0;

export function generateId(prefix: string): string {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter.toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

export function snapValue(val: number, snap: boolean): number {
  if (!snap) return Math.round(val);
  return Math.round(val / GRID_SIZE) * GRID_SIZE;
}

export function cloneNode(node: CircuitNode): CircuitNode {
  const romPatch = node.romData ? { romData: [...node.romData] } : {};
  if (!node.custom) {
    return { ...node, ...romPatch };
  }
  return {
    ...node,
    ...romPatch,
    custom: {
      ...node.custom,
      nodes: node.custom.nodes.map((n) => cloneNode(n)),
      wires: node.custom.wires.map((w) => ({ ...w })),
      inputs: node.custom.inputs.map((m) => ({
        ...m,
        ...(m.extraTargets
          ? { extraTargets: m.extraTargets.map((t) => ({ ...t })) }
          : {}),
      })),
      outputs: node.custom.outputs.map((m) => ({
        ...m,
        ...(m.extraTargets
          ? { extraTargets: m.extraTargets.map((t) => ({ ...t })) }
          : {}),
      })),
    },
  };
}

export function createNode(
  type: GateType,
  x: number,
  y: number,
  snap = true,
  label?: string,
): CircuitNode {
  const def = GATE_DEFINITIONS[type];
  return {
    id: generateId('node'),
    type,
    x: snapValue(x - def.width / 2, snap),
    y: snapValue(y - def.height / 2, snap),
    ...(type === 'INPUT' ? { value: 0 as const } : {}),
    ...(type === 'ROM16' ? { romData: [...DEFAULT_ROM16_DATA] } : {}),
    ...(label ? { label } : {}),
  };
}

export function getPortWorldPosition(
  node: CircuitNode,
  portId: string,
): { x: number; y: number } | null {
  const spec = getNodePortSpec(node, portId);
  if (!spec) return null;
  return {
    x: node.x + spec.dx,
    y: node.y + spec.dy,
  };
}

export interface ConnectValidation {
  valid: boolean;
  reason?: string;
  from?: PortRef;
  to?: PortRef;
}

/**
 * Validates whether two ports can be connected.
 * Allows connecting in either order (out -> in OR in -> out), normalizing to from(out) -> to(in).
 */
export function validateConnection(
  nodes: CircuitNode[],
  wires: CircuitWire[],
  portA: PortRef,
  portB: PortRef,
): ConnectValidation {
  const nodeA = nodes.find((n) => n.id === portA.nodeId);
  const nodeB = nodes.find((n) => n.id === portB.nodeId);
  if (!nodeA || !nodeB) {
    return { valid: false, reason: '端子が見つかりません' };
  }

  const specA = getNodePortSpec(nodeA, portA.portId);
  const specB = getNodePortSpec(nodeB, portB.portId);
  if (!specA || !specB) {
    return { valid: false, reason: '無効な端子です' };
  }

  if (portA.nodeId === portB.nodeId) {
    return { valid: false, reason: '同じ部品の端子同士は接続できません' };
  }

  if (specA.direction === specB.direction) {
    return {
      valid: false,
      reason:
        specA.direction === 'out'
          ? '出力端子同士は接続できません'
          : '入力端子同士は接続できません',
    };
  }

  const from = specA.direction === 'out' ? portA : portB;
  const to = specA.direction === 'in' ? portA : portB;

  const duplicate = wires.some(
    (w) =>
      w.fromNodeId === from.nodeId &&
      w.fromPortId === from.portId &&
      w.toNodeId === to.nodeId &&
      w.toPortId === to.portId,
  );
  if (duplicate) {
    return { valid: false, reason: 'すでに接続されています' };
  }

  return { valid: true, from, to };
}

/**
 * Adds a wire between two ports. Because an input port only accepts one driver wire,
 * any existing wire attached to the target input port is cleanly replaced.
 * Output ports support unlimited branching!
 */
export function connectPorts(
  state: CircuitState,
  portA: PortRef,
  portB: PortRef,
): { state: CircuitState; added: boolean; error?: string } {
  const validation = validateConnection(state.nodes, state.wires, portA, portB);
  if (!validation.valid || !validation.from || !validation.to) {
    return { state, added: false, error: validation.reason };
  }

  const { from, to } = validation;
  const filteredWires = state.wires.filter(
    (w) => !(w.toNodeId === to.nodeId && w.toPortId === to.portId),
  );

  const newWire: CircuitWire = {
    id: generateId('wire'),
    fromNodeId: from.nodeId,
    fromPortId: from.portId,
    toNodeId: to.nodeId,
    toPortId: to.portId,
  };

  return {
    state: {
      nodes: state.nodes,
      wires: [...filteredWires, newWire],
      ...(state.groups ? { groups: state.groups } : {}),
    },
    added: true,
  };
}

/**
 * Re-wires an existing wire so its anchored endpoint now connects to a new target port.
 * If the new connection is invalid, leaves the circuit unchanged and returns the reason.
 */
export function rewireConnection(
  state: CircuitState,
  replacingWireId: string,
  anchorPort: PortRef,
  newPort: PortRef,
): { state: CircuitState; rewired: boolean; error?: string } {
  const existingWire = state.wires.find((w) => w.id === replacingWireId);
  if (!existingWire) {
    const res = connectPorts(state, anchorPort, newPort);
    return { state: res.state, rewired: res.added, error: res.error };
  }

  const isSameAsFrom =
    existingWire.fromNodeId === newPort.nodeId &&
    existingWire.fromPortId === newPort.portId;
  const isSameAsTo =
    existingWire.toNodeId === newPort.nodeId &&
    existingWire.toPortId === newPort.portId;
  if (isSameAsFrom || isSameAsTo) {
    return { state, rewired: false };
  }

  const wiresWithoutOld = state.wires.filter((w) => w.id !== replacingWireId);
  const validation = validateConnection(
    state.nodes,
    wiresWithoutOld,
    anchorPort,
    newPort,
  );
  if (!validation.valid || !validation.from || !validation.to) {
    return { state, rewired: false, error: validation.reason };
  }

  const { from, to } = validation;
  const cleanedWires = wiresWithoutOld.filter(
    (w) => !(w.toNodeId === to.nodeId && w.toPortId === to.portId),
  );

  const updatedWire: CircuitWire = {
    id: existingWire.id,
    fromNodeId: from.nodeId,
    fromPortId: from.portId,
    toNodeId: to.nodeId,
    toPortId: to.portId,
  };

  return {
    state: {
      nodes: state.nodes,
      wires: [...cleanedWires, updatedWire],
      ...(state.groups ? { groups: state.groups } : {}),
    },
    rewired: true,
  };
}

export function deleteNodesAndWires(
  state: CircuitState,
  nodeIdsToDelete: Set<string>,
  wireIdsToDelete: Set<string>,
  groupIdsToDelete?: Set<string>,
): CircuitState {
  const nodes = state.nodes.filter((n) => !nodeIdsToDelete.has(n.id));
  const wires = state.wires.filter(
    (w) =>
      !wireIdsToDelete.has(w.id) &&
      !nodeIdsToDelete.has(w.fromNodeId) &&
      !nodeIdsToDelete.has(w.toNodeId),
  );
  const groups = groupIdsToDelete
    ? (state.groups ?? []).filter((g) => !groupIdsToDelete.has(g.id))
    : state.groups;

  return {
    nodes,
    wires,
    ...(groups && groups.length > 0 ? { groups } : {}),
  };
}

export function copySelectionToClipboard(
  state: CircuitState,
  selectedNodeIds: Set<string>,
): ClipboardData | null {
  if (selectedNodeIds.size === 0) return null;
  const selectedNodes = state.nodes
    .filter((n) => selectedNodeIds.has(n.id))
    .map((n) => cloneNode(n));
  const internalWires = state.wires
    .filter(
      (w) =>
        selectedNodeIds.has(w.fromNodeId) && selectedNodeIds.has(w.toNodeId),
    )
    .map((w) => ({ ...w }));

  return {
    nodes: selectedNodes,
    wires: internalWires,
    pasteCount: 0,
  };
}

export function pasteFromClipboard(
  state: CircuitState,
  clipboard: ClipboardData,
  snap = true,
  targetCenter?: { x: number; y: number },
): {
  nextState: CircuitState;
  pastedNodeIds: string[];
  nextClipboard: ClipboardData;
} {
  if (clipboard.nodes.length === 0) {
    return { nextState: state, pastedNodeIds: [], nextClipboard: clipboard };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const n of clipboard.nodes) {
    const def = getNodeDefinition(n);
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + def.width);
    maxY = Math.max(maxY, n.y + def.height);
  }

  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  const step = clipboard.pasteCount + 1;

  const dx = targetCenter ? targetCenter.x - centerX : step * 40;
  const dy = targetCenter ? targetCenter.y - centerY : step * 40;

  const idMap = new Map<string, string>();
  const newNodes: CircuitNode[] = clipboard.nodes.map((n) => {
    const cloned = cloneNode(n);
    const newId = generateId('node');
    idMap.set(n.id, newId);
    return {
      ...cloned,
      id: newId,
      x: snapValue(cloned.x + dx, snap),
      y: snapValue(cloned.y + dy, snap),
    };
  });

  const newWires: CircuitWire[] = [];
  for (const w of clipboard.wires) {
    const mappedFrom = idMap.get(w.fromNodeId);
    const mappedTo = idMap.get(w.toNodeId);
    if (!mappedFrom || !mappedTo) continue;
    newWires.push({
      ...w,
      id: generateId('wire'),
      fromNodeId: mappedFrom,
      toNodeId: mappedTo,
    });
  }

  return {
    nextState: {
      nodes: [...state.nodes, ...newNodes],
      wires: [...state.wires, ...newWires],
      ...(state.groups ? { groups: state.groups } : {}),
    },
    pastedNodeIds: newNodes.map((n) => n.id),
    nextClipboard: {
      ...clipboard,
      pasteCount: targetCenter ? clipboard.pasteCount : step,
    },
  };
}

// ============================================================================
// Group Frames & Bundled Custom Blocks
// ============================================================================

export function getNodesInsideGroup(
  group: CircuitGroup,
  nodes: CircuitNode[],
): CircuitNode[] {
  return nodes.filter((node) => {
    const def = getNodeDefinition(node);
    const cx = node.x + def.width / 2;
    const cy = node.y + def.height / 2;
    return (
      cx >= group.x &&
      cx <= group.x + group.width &&
      cy >= group.y &&
      cy <= group.y + group.height
    );
  });
}

export function computeNodesBoundingRect(
  nodes: CircuitNode[],
  padding = { top: 64, right: 24, bottom: 24, left: 24 },
): { x: number; y: number; width: number; height: number } | null {
  if (nodes.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const n of nodes) {
    const def = getNodeDefinition(n);
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + def.width);
    maxY = Math.max(maxY, n.y + def.height);
  }

  return {
    x: Math.round(minX - padding.left),
    y: Math.round(minY - padding.top),
    width: Math.max(180, Math.round(maxX - minX + padding.left + padding.right)),
    height: Math.max(120, Math.round(maxY - minY + padding.top + padding.bottom)),
  };
}

export function createGroupForNodes(
  nodes: CircuitNode[],
  selectedNodeIds: Set<string>,
  options?: {
    title?: string;
    memo?: string;
    color?: GroupColor;
    snap?: boolean;
  },
): CircuitGroup | null {
  const targetNodes = nodes.filter((n) => selectedNodeIds.has(n.id));
  const bounds = computeNodesBoundingRect(targetNodes);
  if (!bounds) return null;

  const snap = options?.snap ?? false;
  return {
    id: generateId('group'),
    title: options?.title?.trim() || '機能エリア',
    memo: options?.memo ?? '',
    x: snapValue(bounds.x, snap),
    y: snapValue(bounds.y, snap),
    width: Math.max(120, Math.round(bounds.width)),
    height: Math.max(100, Math.round(bounds.height)),
    color: options?.color ?? 'sky',
  };
}

export function createEmptyGroupAt(
  worldX: number,
  worldY: number,
  snap = true,
  options?: { title?: string; memo?: string; color?: GroupColor },
): CircuitGroup {
  const width = 320;
  const height = 220;
  return {
    id: generateId('group'),
    title: options?.title?.trim() || '機能エリア',
    memo: options?.memo ?? '',
    x: snapValue(worldX - width / 2, snap),
    y: snapValue(worldY - height / 2, snap),
    width,
    height,
    color: options?.color ?? 'sky',
  };
}

export function fitGroupToNodes(
  group: CircuitGroup,
  nodes: CircuitNode[],
  snap = false,
): CircuitGroup {
  const inside = getNodesInsideGroup(group, nodes);
  const bounds = computeNodesBoundingRect(inside);
  if (!bounds) return group;
  return {
    ...group,
    x: snapValue(bounds.x, snap),
    y: snapValue(bounds.y, snap),
    width: Math.max(120, Math.round(bounds.width)),
    height: Math.max(100, Math.round(bounds.height)),
  };
}

function sanitizePinLabel(raw: string | undefined, fallback: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, 6);
}

export interface CustomPinConfigOverride {
  originalPortId: string;
  label: string;
}

export function bundleNodesIntoCustomBlock(
  state: CircuitState,
  selectedNodeIds: Set<string>,
  options?: {
    title?: string;
    memo?: string;
    snap?: boolean;
    libraryId?: string;
    inputOverrides?: CustomPinConfigOverride[];
    outputOverrides?: CustomPinConfigOverride[];
  },
):
  | { ok: true; state: CircuitState; customNode: CircuitNode }
  | { ok: false; error: string } {
  if (selectedNodeIds.size < 1) {
    return { ok: false, error: 'まとめる部品を選択してください' };
  }

  const selectedNodes = state.nodes
    .filter((n) => selectedNodeIds.has(n.id))
    .sort((a, b) => a.y - b.y || a.x - b.x);

  if (selectedNodes.length === 0) {
    return { ok: false, error: '選択された部品が見つかりません' };
  }

  const snap = options?.snap ?? true;
  const selectedMap = new Map(selectedNodes.map((n) => [n.id, n]));
  const nodeMap = new Map(state.nodes.map((n) => [n.id, n]));

  const internalWires: CircuitWire[] = [];
  const incomingWires: CircuitWire[] = [];
  const outgoingWires: CircuitWire[] = [];
  const untouchedWires: CircuitWire[] = [];

  for (const w of state.wires) {
    const fromIn = selectedNodeIds.has(w.fromNodeId);
    const toIn = selectedNodeIds.has(w.toNodeId);
    if (fromIn && toIn) {
      internalWires.push({ ...w });
    } else if (!fromIn && toIn) {
      incomingWires.push({ ...w });
    } else if (fromIn && !toIn) {
      outgoingWires.push({ ...w });
    } else {
      untouchedWires.push({ ...w });
    }
  }

  // Compute bounding center of selected nodes so internal coordinates are centered at (0,0)
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of selectedNodes) {
    const def = getNodeDefinition(n);
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + def.width);
    maxY = Math.max(maxY, n.y + def.height);
  }
  const origCenterX = (minX + maxX) / 2;
  const origCenterY = (minY + maxY) / 2;

  const normalizedInternalNodes: CircuitNode[] = selectedNodes.map((n) => {
    const cloned = cloneNode(n);
    return {
      ...cloned,
      x: Math.round(cloned.x - origCenterX),
      y: Math.round(cloned.y - origCenterY),
    };
  });

  // Derive INPUT pin mappings
  // 1. Group external incoming wires by (fromNodeId, fromPortId) to preserve shared fanout (e.g. Half Adder A -> XOR & AND)
  const incomingBySource = new Map<
    string,
    {
      fromNodeId: string;
      fromPortId: string;
      targets: { nodeId: string; portId: string; sortY: number }[];
    }
  >();

  for (const w of incomingWires) {
    const key = `${w.fromNodeId}:${w.fromPortId}`;
    const toNode = selectedMap.get(w.toNodeId);
    const portSpec = toNode ? getNodePortSpec(toNode, w.toPortId) : undefined;
    const sortY = (toNode?.y ?? 0) + (portSpec?.dy ?? 0);

    let group = incomingBySource.get(key);
    if (!group) {
      group = {
        fromNodeId: w.fromNodeId,
        fromPortId: w.fromPortId,
        targets: [],
      };
      incomingBySource.set(key, group);
    }
    group.targets.push({ nodeId: w.toNodeId, portId: w.toPortId, sortY });
  }

  const sortedIncomingGroups = Array.from(incomingBySource.values()).sort((a, b) => {
    const aMinY = Math.min(...a.targets.map((t) => t.sortY));
    const bMinY = Math.min(...b.targets.map((t) => t.sortY));
    return aMinY - bMinY;
  });

  const inputMappings: CustomPortMapping[] = [];
  const newExternalWires: CircuitWire[] = [];

  for (const srcGroup of sortedIncomingGroups) {
    const portId = `in${inputMappings.length}`;
    const srcNode = nodeMap.get(srcGroup.fromNodeId);
    const defaultLabel = `IN${inputMappings.length + 1}`;
    const pinLabel = sanitizePinLabel(
      srcNode?.type === 'INPUT' ? srcNode.label : undefined,
      defaultLabel,
    );
    const sortedTargets = [...srcGroup.targets].sort((a, b) => a.sortY - b.sortY);
    const primary = sortedTargets[0];
    const extras = sortedTargets.slice(1).map(({ nodeId, portId: pid }) => ({
      nodeId,
      portId: pid,
    }));

    inputMappings.push({
      portId,
      direction: 'in',
      label: pinLabel,
      targetNodeId: primary.nodeId,
      targetPortId: primary.portId,
      ...(extras.length > 0 ? { extraTargets: extras } : {}),
    });

    newExternalWires.push({
      id: generateId('wire'),
      fromNodeId: srcGroup.fromNodeId,
      fromPortId: srcGroup.fromPortId,
      toNodeId: '__NEW_CUSTOM_ID__',
      toPortId: portId,
    });
  }

  // Also include any INPUT nodes directly inside the bundled selection as input pins
  const internalInputNodes = selectedNodes.filter((n) => n.type === 'INPUT');
  for (const inNode of internalInputNodes) {
    const portId = `in${inputMappings.length}`;
    inputMappings.push({
      portId,
      direction: 'in',
      label: sanitizePinLabel(inNode.label, `IN${inputMappings.length + 1}`),
      targetNodeId: inNode.id,
      targetPortId: 'out0',
    });
  }

  // If neither incoming external wires nor internal INPUT nodes exist, expose unconnected gate inputs
  if (inputMappings.length === 0) {
    const internallyDrivenPorts = new Set(
      internalWires.map((w) => `${w.toNodeId}:${w.toPortId}`),
    );
    for (const node of selectedNodes) {
      const def = getNodeDefinition(node);
      const freeInputs = def.ports.filter(
        (p) =>
          p.direction === 'in' &&
          !internallyDrivenPorts.has(`${node.id}:${p.id}`),
      );
      for (const p of freeInputs) {
        const portId = `in${inputMappings.length}`;
        inputMappings.push({
          portId,
          direction: 'in',
          label: sanitizePinLabel(p.label, `IN${inputMappings.length + 1}`),
          targetNodeId: node.id,
          targetPortId: p.id,
        });
      }
    }
  }

  // Derive OUTPUT pin mappings
  // 1. Group outgoing wires by (fromNodeId, fromPortId) so branched outputs share one IC output pin
  const outgoingBySource = new Map<
    string,
    {
      fromNodeId: string;
      fromPortId: string;
      sortY: number;
      wires: CircuitWire[];
    }
  >();

  for (const w of outgoingWires) {
    const key = `${w.fromNodeId}:${w.fromPortId}`;
    const fromNode = selectedMap.get(w.fromNodeId);
    const portSpec = fromNode ? getNodePortSpec(fromNode, w.fromPortId) : undefined;
    const sortY = (fromNode?.y ?? 0) + (portSpec?.dy ?? 0);

    let group = outgoingBySource.get(key);
    if (!group) {
      group = {
        fromNodeId: w.fromNodeId,
        fromPortId: w.fromPortId,
        sortY,
        wires: [],
      };
      outgoingBySource.set(key, group);
    }
    group.wires.push(w);
  }

  const sortedOutgoingGroups = Array.from(outgoingBySource.values()).sort(
    (a, b) => a.sortY - b.sortY,
  );

  const outputMappings: CustomPortMapping[] = [];

  for (const outGroup of sortedOutgoingGroups) {
    const portId = `out${outputMappings.length}`;
    const firstDestNode = nodeMap.get(outGroup.wires[0].toNodeId);
    const defaultLabel = `OUT${outputMappings.length + 1}`;
    const pinLabel = sanitizePinLabel(
      firstDestNode?.type === 'OUTPUT' ? firstDestNode.label : undefined,
      defaultLabel,
    );

    outputMappings.push({
      portId,
      direction: 'out',
      label: pinLabel,
      targetNodeId: outGroup.fromNodeId,
      targetPortId: outGroup.fromPortId,
    });

    for (const w of outGroup.wires) {
      newExternalWires.push({
        id: w.id,
        fromNodeId: '__NEW_CUSTOM_ID__',
        fromPortId: portId,
        toNodeId: w.toNodeId,
        toPortId: w.toPortId,
      });
    }
  }

  // Also include any OUTPUT nodes inside the selection as output pins
  const internalOutputNodes = selectedNodes.filter((n) => n.type === 'OUTPUT');
  for (const outNode of internalOutputNodes) {
    const portId = `out${outputMappings.length}`;
    outputMappings.push({
      portId,
      direction: 'out',
      label: sanitizePinLabel(outNode.label, `OUT${outputMappings.length + 1}`),
      targetNodeId: outNode.id,
      targetPortId: 'in0',
    });
  }

  // If no outgoing wires and no internal OUTPUT nodes, expose leaf outputs inside selection
  if (outputMappings.length === 0) {
    const internallyUsedOutputs = new Set(
      internalWires.map((w) => `${w.fromNodeId}:${w.fromPortId}`),
    );
    for (const node of selectedNodes) {
      if (node.type === 'INPUT' || node.type === 'OUTPUT' || node.type === 'HEX7SEG') {
        continue;
      }
      const def = getNodeDefinition(node);
      const leafOutputs = def.ports.filter(
        (p) =>
          p.direction === 'out' &&
          !internallyUsedOutputs.has(`${node.id}:${p.id}`),
      );
      for (const p of leafOutputs) {
        const portId = `out${outputMappings.length}`;
        outputMappings.push({
          portId,
          direction: 'out',
          label: sanitizePinLabel(
            node.label ?? (leafOutputs.length === 1 ? `OUT${outputMappings.length + 1}` : p.label),
            `OUT${outputMappings.length + 1}`,
          ),
          targetNodeId: node.id,
          targetPortId: p.id,
        });
      }
    }
  }

  // Check if an enclosing group can supply default title & memo
  let inheritedTitle = options?.title?.trim();
  let inheritedMemo = options?.memo?.trim();
  const remainingGroups: CircuitGroup[] = [];

  for (const g of state.groups ?? []) {
    const enclosed = getNodesInsideGroup(g, state.nodes);
    const enclosedIds = new Set(enclosed.map((n) => n.id));
    const allEnclosedSelected =
      enclosed.length > 0 && enclosed.every((n) => selectedNodeIds.has(n.id));
    const coversSelection = selectedNodes.every((n) => enclosedIds.has(n.id));

    if (allEnclosedSelected && coversSelection) {
      if (!inheritedTitle && g.title.trim()) inheritedTitle = g.title.trim();
      if (!inheritedMemo && g.memo.trim()) inheritedMemo = g.memo.trim();
      // Drop the superseded group frame since those nodes are now 1 custom block
    } else {
      remainingGroups.push(g);
    }
  }

  // Apply optional user pin reordering & renaming overrides while keeping external wires aligned
  let finalInputMappings = inputMappings;
  const inputPortRemap = new Map<string, string>();
  if (options?.inputOverrides && options.inputOverrides.length > 0) {
    const byOrig = new Map(inputMappings.map((m) => [m.portId, m]));
    const reordered: CustomPortMapping[] = [];
    const used = new Set<string>();
    for (const ov of options.inputOverrides) {
      const match = byOrig.get(ov.originalPortId);
      if (!match || used.has(match.portId)) continue;
      used.add(match.portId);
      const nextPortId = `in${reordered.length}`;
      inputPortRemap.set(match.portId, nextPortId);
      reordered.push({
        ...match,
        portId: nextPortId,
        label: sanitizePinLabel(ov.label, match.label),
      });
    }
    for (const m of inputMappings) {
      if (used.has(m.portId)) continue;
      const nextPortId = `in${reordered.length}`;
      inputPortRemap.set(m.portId, nextPortId);
      reordered.push({ ...m, portId: nextPortId });
    }
    finalInputMappings = reordered;
  }

  let finalOutputMappings = outputMappings;
  const outputPortRemap = new Map<string, string>();
  if (options?.outputOverrides && options.outputOverrides.length > 0) {
    const byOrig = new Map(outputMappings.map((m) => [m.portId, m]));
    const reordered: CustomPortMapping[] = [];
    const used = new Set<string>();
    for (const ov of options.outputOverrides) {
      const match = byOrig.get(ov.originalPortId);
      if (!match || used.has(match.portId)) continue;
      used.add(match.portId);
      const nextPortId = `out${reordered.length}`;
      outputPortRemap.set(match.portId, nextPortId);
      reordered.push({
        ...match,
        portId: nextPortId,
        label: sanitizePinLabel(ov.label, match.label),
      });
    }
    for (const m of outputMappings) {
      if (used.has(m.portId)) continue;
      const nextPortId = `out${reordered.length}`;
      outputPortRemap.set(m.portId, nextPortId);
      reordered.push({ ...m, portId: nextPortId });
    }
    finalOutputMappings = reordered;
  }

  const customData: CustomBlockData = {
    title: (inheritedTitle || 'オリジナル回路').slice(0, 48),
    ...(inheritedMemo ? { memo: inheritedMemo.slice(0, 300) } : {}),
    ...(options?.libraryId ? { libraryId: options.libraryId } : {}),
    nodes: normalizedInternalNodes,
    wires: internalWires,
    inputs: finalInputMappings,
    outputs: finalOutputMappings,
  };

  const tempNodeForMeasure: CircuitNode = {
    id: 'temp',
    type: 'CUSTOM',
    x: 0,
    y: 0,
    custom: customData,
  };
  const customDef = getNodeDefinition(tempNodeForMeasure);
  const customId = generateId('custom');

  const customNode: CircuitNode = {
    id: customId,
    type: 'CUSTOM',
    x: snapValue(origCenterX - customDef.width / 2, snap),
    y: snapValue(origCenterY - customDef.height / 2, snap),
    custom: customData,
  };

  const finalizedExternalWires = newExternalWires.map((w) => {
    const isFromCustom = w.fromNodeId === '__NEW_CUSTOM_ID__';
    const isToCustom = w.toNodeId === '__NEW_CUSTOM_ID__';
    return {
      ...w,
      fromNodeId: isFromCustom ? customId : w.fromNodeId,
      fromPortId: isFromCustom
        ? outputPortRemap.get(w.fromPortId) ?? w.fromPortId
        : w.fromPortId,
      toNodeId: isToCustom ? customId : w.toNodeId,
      toPortId: isToCustom
        ? inputPortRemap.get(w.toPortId) ?? w.toPortId
        : w.toPortId,
    };
  });

  const remainingNodes = state.nodes.filter((n) => !selectedNodeIds.has(n.id));

  return {
    ok: true,
    customNode,
    state: {
      nodes: [...remainingNodes, customNode],
      wires: [...untouchedWires, ...finalizedExternalWires],
      ...(remainingGroups.length > 0 ? { groups: remainingGroups } : {}),
    },
  };
}

export function unpackCustomBlock(
  state: CircuitState,
  customNodeId: string,
  snap = true,
):
  | { ok: true; state: CircuitState; unpackedNodeIds: string[] }
  | { ok: false; error: string } {
  const customNode = state.nodes.find((n) => n.id === customNodeId);
  if (!customNode || customNode.type !== 'CUSTOM' || !customNode.custom) {
    return { ok: false, error: '展開できる機能ブロックが見つかりません' };
  }

  const def = getNodeDefinition(customNode);
  const blockCenterX = customNode.x + def.width / 2;
  const blockCenterY = customNode.y + def.height / 2;

  const idMap = new Map<string, string>();
  const unpackedNodes: CircuitNode[] = customNode.custom.nodes.map((inner) => {
    const cloned = cloneNode(inner);
    const newId = generateId('node');
    idMap.set(inner.id, newId);
    return {
      ...cloned,
      id: newId,
      x: snapValue(blockCenterX + cloned.x, snap),
      y: snapValue(blockCenterY + cloned.y, snap),
    };
  });

  const unpackedInternalWires: CircuitWire[] = [];
  for (const w of customNode.custom.wires) {
    const mappedFrom = idMap.get(w.fromNodeId);
    const mappedTo = idMap.get(w.toNodeId);
    if (!mappedFrom || !mappedTo) continue;
    unpackedInternalWires.push({
      id: generateId('wire'),
      fromNodeId: mappedFrom,
      fromPortId: w.fromPortId,
      toNodeId: mappedTo,
      toPortId: w.toPortId,
    });
  }

  const inputMapByPort = new Map(
    customNode.custom.inputs.map((m) => [m.portId, m]),
  );
  const outputMapByPort = new Map(
    customNode.custom.outputs.map((m) => [m.portId, m]),
  );
  const unpackedNodeMap = new Map(unpackedNodes.map((n) => [n.id, n]));

  const nextWires: CircuitWire[] = [];
  const bypassedInternalInputIds = new Set<string>();
  for (const w of state.wires) {
    if (w.fromNodeId !== customNodeId && w.toNodeId !== customNodeId) {
      nextWires.push(w);
      continue;
    }

    // Reconnect external wire feeding INTO customNode
    if (w.toNodeId === customNodeId) {
      const mapping = inputMapByPort.get(w.toPortId);
      if (!mapping) continue;
      const targets = [
        { nodeId: mapping.targetNodeId, portId: mapping.targetPortId },
        ...(mapping.extraTargets ?? []),
      ];
      for (const t of targets) {
        const mappedToId = idMap.get(t.nodeId);
        if (!mappedToId) continue;
        const targetNode = unpackedNodeMap.get(mappedToId);
        const spec = targetNode ? getNodePortSpec(targetNode, t.portId) : undefined;
        if (spec && spec.direction === 'in') {
          nextWires.push({
            id: generateId('wire'),
            fromNodeId: w.fromNodeId,
            fromPortId: w.fromPortId,
            toNodeId: mappedToId,
            toPortId: t.portId,
          });
        } else if (targetNode && targetNode.type === 'INPUT' && t.portId === 'out0') {
          // Mapping pointed to an internal INPUT terminal: bypass it directly to its downstream internal targets
          const downstream = unpackedInternalWires.filter(
            (iw) => iw.fromNodeId === mappedToId && iw.fromPortId === 'out0',
          );
          if (downstream.length > 0) {
            bypassedInternalInputIds.add(mappedToId);
            for (const dw of downstream) {
              nextWires.push({
                id: generateId('wire'),
                fromNodeId: w.fromNodeId,
                fromPortId: w.fromPortId,
                toNodeId: dw.toNodeId,
                toPortId: dw.toPortId,
              });
            }
          }
        }
      }
      continue;
    }

    // Reconnect external wire coming OUT of customNode
    if (w.fromNodeId === customNodeId) {
      const mapping = outputMapByPort.get(w.fromPortId);
      if (!mapping) continue;
      const mappedFromId = idMap.get(mapping.targetNodeId);
      if (!mappedFromId) continue;
      const fromNode = unpackedNodeMap.get(mappedFromId);
      const spec = fromNode
        ? getNodePortSpec(fromNode, mapping.targetPortId)
        : undefined;

      if (spec && spec.direction === 'out') {
        nextWires.push({
          id: generateId('wire'),
          fromNodeId: mappedFromId,
          fromPortId: mapping.targetPortId,
          toNodeId: w.toNodeId,
          toPortId: w.toPortId,
        });
      } else {
        // If mapping pointed to an internal OUTPUT node's 'in0', find its inner driver wire
        const innerDriver = unpackedInternalWires.find(
          (iw) => iw.toNodeId === mappedFromId && iw.toPortId === mapping.targetPortId,
        );
        if (innerDriver) {
          nextWires.push({
            id: generateId('wire'),
            fromNodeId: innerDriver.fromNodeId,
            fromPortId: innerDriver.fromPortId,
            toNodeId: w.toNodeId,
            toPortId: w.toPortId,
          });
        }
      }
    }
  }

  const finalUnpackedNodes = unpackedNodes.filter(
    (n) => !bypassedInternalInputIds.has(n.id),
  );
  const finalUnpackedWires = unpackedInternalWires.filter(
    (w) =>
      !bypassedInternalInputIds.has(w.fromNodeId) &&
      !bypassedInternalInputIds.has(w.toNodeId),
  );
  const remainingNodes = state.nodes.filter((n) => n.id !== customNodeId);

  return {
    ok: true,
    unpackedNodeIds: finalUnpackedNodes.map((n) => n.id),
    state: {
      nodes: [...remainingNodes, ...finalUnpackedNodes],
      wires: [...nextWires, ...finalUnpackedWires],
      ...(state.groups ? { groups: state.groups } : {}),
    },
  };
}

// ============================================================================
// Sanitization & JSON Serialization
// ============================================================================

const VALID_GATE_TYPES = new Set<string>(Object.keys(GATE_DEFINITIONS));
const VALID_GROUP_COLORS = new Set<GroupColor>([
  'sky',
  'emerald',
  'amber',
  'violet',
]);

function sanitizeCustomPortMappings(
  rawList: unknown,
  direction: 'in' | 'out',
  innerNodeMap: Map<string, CircuitNode>,
): { mappings: CustomPortMapping[]; repaired: boolean } | null {
  if (!Array.isArray(rawList)) return null;
  let repaired = false;
  const mappings: CustomPortMapping[] = [];
  const seenPorts = new Set<string>();

  for (const item of rawList) {
    if (!item || typeof item !== 'object') {
      repaired = true;
      continue;
    }
    const m = item as Record<string, unknown>;
    if (
      typeof m.portId !== 'string' ||
      !m.portId.trim() ||
      typeof m.targetNodeId !== 'string' ||
      typeof m.targetPortId !== 'string' ||
      seenPorts.has(m.portId)
    ) {
      repaired = true;
      continue;
    }
    const targetNode = innerNodeMap.get(m.targetNodeId);
    if (!targetNode || !getNodePortSpec(targetNode, m.targetPortId)) {
      repaired = true;
      continue;
    }
    seenPorts.add(m.portId);

    const extraTargets: { nodeId: string; portId: string }[] = [];
    if (Array.isArray(m.extraTargets)) {
      for (const ext of m.extraTargets) {
        if (!ext || typeof ext !== 'object') {
          repaired = true;
          continue;
        }
        const e = ext as Record<string, unknown>;
        if (typeof e.nodeId !== 'string' || typeof e.portId !== 'string') {
          repaired = true;
          continue;
        }
        const extNode = innerNodeMap.get(e.nodeId);
        if (!extNode || !getNodePortSpec(extNode, e.portId)) {
          repaired = true;
          continue;
        }
        extraTargets.push({ nodeId: e.nodeId, portId: e.portId });
      }
    }

    mappings.push({
      portId: m.portId,
      direction,
      label:
        typeof m.label === 'string' && m.label.trim()
          ? m.label.trim().slice(0, 12)
          : m.portId,
      targetNodeId: m.targetNodeId,
      targetPortId: m.targetPortId,
      ...(extraTargets.length > 0 ? { extraTargets } : {}),
    });
  }

  return { mappings, repaired };
}

function sanitizeCustomBlockData(
  raw: unknown,
  depth: number,
): { custom: CustomBlockData; repaired: boolean } | null {
  if (!raw || typeof raw !== 'object' || depth >= 8) return null;
  const c = raw as Record<string, unknown>;
  const inner = sanitizeCircuitState(c.nodes, c.wires, undefined, depth + 1);
  if (!inner) return null;

  const innerNodeMap = new Map(inner.state.nodes.map((n) => [n.id, n]));
  const inSan = sanitizeCustomPortMappings(c.inputs, 'in', innerNodeMap);
  const outSan = sanitizeCustomPortMappings(c.outputs, 'out', innerNodeMap);
  if (!inSan || !outSan) return null;

  const title =
    typeof c.title === 'string' && c.title.trim()
      ? c.title.trim().slice(0, 48)
      : '機能ブロック';
  const memo =
    typeof c.memo === 'string' && c.memo.trim()
      ? c.memo.trim().slice(0, 300)
      : undefined;

  const libraryId =
    typeof c.libraryId === 'string' && c.libraryId.trim()
      ? c.libraryId.trim().slice(0, 128)
      : undefined;

  return {
    custom: {
      title,
      ...(memo ? { memo } : {}),
      ...(libraryId ? { libraryId } : {}),
      nodes: inner.state.nodes,
      wires: inner.state.wires,
      inputs: inSan.mappings,
      outputs: outSan.mappings,
    },
    repaired: inner.repaired || inSan.repaired || outSan.repaired,
  };
}

export function sanitizeGroups(
  rawGroups: unknown,
): { groups: CircuitGroup[]; repaired: boolean } {
  if (rawGroups === undefined) return { groups: [], repaired: false };
  if (!Array.isArray(rawGroups)) return { groups: [], repaired: true };

  let repaired = false;
  const seenIds = new Set<string>();
  const groups: CircuitGroup[] = [];

  for (const item of rawGroups) {
    if (!item || typeof item !== 'object') {
      repaired = true;
      continue;
    }
    const g = item as Record<string, unknown>;
    if (
      typeof g.id !== 'string' ||
      !g.id.trim() ||
      seenIds.has(g.id) ||
      typeof g.x !== 'number' ||
      typeof g.y !== 'number' ||
      typeof g.width !== 'number' ||
      typeof g.height !== 'number' ||
      !Number.isFinite(g.x) ||
      !Number.isFinite(g.y) ||
      !Number.isFinite(g.width) ||
      !Number.isFinite(g.height)
    ) {
      repaired = true;
      continue;
    }
    seenIds.add(g.id);
    const color: GroupColor =
      typeof g.color === 'string' && VALID_GROUP_COLORS.has(g.color as GroupColor)
        ? (g.color as GroupColor)
        : 'sky';

    groups.push({
      id: g.id,
      title:
        typeof g.title === 'string' && g.title.trim()
          ? g.title.trim().slice(0, 48)
          : '機能エリア',
      memo: typeof g.memo === 'string' ? g.memo.slice(0, 300) : '',
      x: Math.round(g.x),
      y: Math.round(g.y),
      width: Math.max(120, Math.round(g.width)),
      height: Math.max(90, Math.round(g.height)),
      color,
    });
  }

  return { groups, repaired };
}

export function sanitizeCircuitState(
  rawNodes: unknown,
  rawWires: unknown,
  rawGroups?: unknown,
  depth = 0,
): { state: CircuitState; repaired: boolean } | null {
  if (!Array.isArray(rawNodes) || !Array.isArray(rawWires)) {
    return null;
  }

  let repaired = false;
  const nodeMap = new Map<string, CircuitNode>();

  for (const item of rawNodes) {
    if (!item || typeof item !== 'object') {
      repaired = true;
      continue;
    }
    const n = item as Record<string, unknown>;
    if (
      typeof n.id !== 'string' ||
      !n.id.trim() ||
      typeof n.type !== 'string' ||
      !VALID_GATE_TYPES.has(n.type) ||
      typeof n.x !== 'number' ||
      typeof n.y !== 'number' ||
      !Number.isFinite(n.x) ||
      !Number.isFinite(n.y)
    ) {
      repaired = true;
      continue;
    }
    if (nodeMap.has(n.id)) {
      repaired = true;
      continue;
    }
    const type = n.type as GateType;

    let customData: CustomBlockData | undefined;
    if (type === 'CUSTOM') {
      const sanCustom = sanitizeCustomBlockData(n.custom, depth);
      if (!sanCustom) {
        repaired = true;
        continue;
      }
      if (sanCustom.repaired) repaired = true;
      customData = sanCustom.custom;
    }

    nodeMap.set(n.id, {
      id: n.id,
      type,
      x: Math.round(n.x),
      y: Math.round(n.y),
      ...(typeof n.label === 'string' && n.label.length > 0
        ? { label: n.label.slice(0, 48) }
        : {}),
      ...(type === 'INPUT' ? { value: n.value === 1 ? 1 : 0 } : {}),
      ...(type === 'ROM16'
        ? {
            romData: sanitizeRomData(
              Array.isArray(n.romData) ? (n.romData as number[]) : undefined,
            ),
          }
        : {}),
      ...(customData ? { custom: customData } : {}),
    });
  }

  const wireIds = new Set<string>();
  const drivenInputs = new Set<string>();
  const wires: CircuitWire[] = [];

  for (const item of rawWires) {
    if (!item || typeof item !== 'object') {
      repaired = true;
      continue;
    }
    const w = item as Record<string, unknown>;
    if (
      typeof w.id !== 'string' ||
      !w.id.trim() ||
      typeof w.fromNodeId !== 'string' ||
      typeof w.fromPortId !== 'string' ||
      typeof w.toNodeId !== 'string' ||
      typeof w.toPortId !== 'string'
    ) {
      repaired = true;
      continue;
    }

    const fromNode = nodeMap.get(w.fromNodeId);
    const toNode = nodeMap.get(w.toNodeId);
    if (!fromNode || !toNode || fromNode.id === toNode.id) {
      repaired = true;
      continue;
    }

    const fromSpec = getNodePortSpec(fromNode, w.fromPortId);
    const toSpec = getNodePortSpec(toNode, w.toPortId);
    if (
      !fromSpec ||
      !toSpec ||
      fromSpec.direction !== 'out' ||
      toSpec.direction !== 'in'
    ) {
      repaired = true;
      continue;
    }

    const inputKey = `${toNode.id}:${toSpec.id}`;
    if (drivenInputs.has(inputKey)) {
      repaired = true;
      continue;
    }
    drivenInputs.add(inputKey);

    let wireId = w.id;
    if (wireIds.has(wireId)) {
      wireId = generateId('wire');
      repaired = true;
    }
    wireIds.add(wireId);

    wires.push({
      id: wireId,
      fromNodeId: fromNode.id,
      fromPortId: fromSpec.id,
      toNodeId: toNode.id,
      toPortId: toSpec.id,
    });
  }

  const groupSan = sanitizeGroups(rawGroups);
  if (groupSan.repaired) repaired = true;

  return {
    state: {
      nodes: Array.from(nodeMap.values()),
      wires,
      ...(groupSan.groups.length > 0 ? { groups: groupSan.groups } : {}),
    },
    repaired,
  };
}

export function sanitizeCircuitDocument(raw: unknown): CircuitDocument | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Record<string, unknown>;
  if (typeof d.id !== 'string' || !d.id.trim()) return null;

  const sanitized = sanitizeCircuitState(d.nodes, d.wires, d.groups);
  if (!sanitized) return null;

  const name =
    typeof d.name === 'string' && d.name.trim()
      ? d.name.trim().slice(0, 80)
      : '無題の回路';
  const updatedAt =
    typeof d.updatedAt === 'number' && Number.isFinite(d.updatedAt) && d.updatedAt > 0
      ? d.updatedAt
      : Date.now();

  return {
    id: d.id,
    name,
    updatedAt,
    nodes: sanitized.state.nodes,
    wires: sanitized.state.wires,
    ...(sanitized.state.groups && sanitized.state.groups.length > 0
      ? { groups: sanitized.state.groups }
      : {}),
  };
}

export function serializeCircuitJson(doc: CircuitDocument): string {
  return JSON.stringify(
    {
      version: 1,
      app: 'LogiGrid',
      name: doc.name,
      nodes: doc.nodes,
      wires: doc.wires,
      ...(doc.groups && doc.groups.length > 0 ? { groups: doc.groups } : {}),
    },
    null,
    2,
  );
}

export function serializeAllCircuitsJson(circuits: CircuitDocument[]): string {
  return JSON.stringify(
    {
      version: 2,
      app: 'LogiGrid',
      exportedAt: Date.now(),
      circuits: circuits.map((c) => ({
        id: c.id,
        name: c.name,
        updatedAt: c.updatedAt,
        nodes: c.nodes,
        wires: c.wires,
        ...(c.groups && c.groups.length > 0 ? { groups: c.groups } : {}),
      })),
    },
    null,
    2,
  );
}

export type ParsedCircuitImport =
  | { ok: true; kind: 'single'; name: string; state: CircuitState }
  | { ok: true; kind: 'bundle'; circuits: CircuitDocument[] }
  | { ok: false; error: string };

export function parseCircuitJson(raw: string): ParsedCircuitImport {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'JSONの形式が正しくありません' };
    }

    // Multi-circuit backup bundle (v2)
    if (Array.isArray(parsed.circuits)) {
      const recovered: CircuitDocument[] = [];
      for (const item of parsed.circuits) {
        if (!item || typeof item !== 'object') continue;
        const rawDoc = item as Record<string, unknown>;
        const sanitized = sanitizeCircuitState(
          rawDoc.nodes,
          rawDoc.wires,
          rawDoc.groups,
        );
        if (!sanitized) continue;
        recovered.push({
          id:
            typeof rawDoc.id === 'string' && rawDoc.id.trim()
              ? rawDoc.id
              : generateId('circuit'),
          name:
            typeof rawDoc.name === 'string' && rawDoc.name.trim()
              ? rawDoc.name.trim().slice(0, 80)
              : `インポート回路 ${recovered.length + 1}`,
          updatedAt:
            typeof rawDoc.updatedAt === 'number' && Number.isFinite(rawDoc.updatedAt)
              ? rawDoc.updatedAt
              : Date.now(),
          nodes: sanitized.state.nodes,
          wires: sanitized.state.wires,
          ...(sanitized.state.groups && sanitized.state.groups.length > 0
            ? { groups: sanitized.state.groups }
            : {}),
        });
      }
      if (recovered.length === 0) {
        return { ok: false, error: '有効な回路データがバックアップ内に見つかりません' };
      }
      return { ok: true, kind: 'bundle', circuits: recovered };
    }

    // Single circuit (v1)
    if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.wires)) {
      return { ok: false, error: 'nodes または wires 配列が見つかりません' };
    }

    for (const item of parsed.nodes) {
      if (!item || typeof item !== 'object') {
        return { ok: false, error: '無効な部品データが含まれています' };
      }
      const n = item as Record<string, unknown>;
      if (
        typeof n.id !== 'string' ||
        typeof n.type !== 'string' ||
        !VALID_GATE_TYPES.has(n.type) ||
        typeof n.x !== 'number' ||
        typeof n.y !== 'number' ||
        !Number.isFinite(n.x) ||
        !Number.isFinite(n.y)
      ) {
        return { ok: false, error: '部品のフィールドが不正です' };
      }
    }

    const sanitized = sanitizeCircuitState(
      parsed.nodes,
      parsed.wires,
      parsed.groups,
    );
    if (!sanitized) {
      return { ok: false, error: '回路データの検証に失敗しました' };
    }

    const name =
      typeof parsed.name === 'string' && parsed.name.trim()
        ? parsed.name.trim().slice(0, 80)
        : 'インポート回路';

    return { ok: true, kind: 'single', name, state: sanitized.state };
  } catch {
    return { ok: false, error: 'JSONの解析に失敗しました' };
  }
}

export function buildBezierPath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): string {
  const dx = Math.abs(x2 - x1);
  const offset = Math.max(44, Math.min(160, dx * 0.55));
  const cx1 = x1 + offset;
  const cx2 = x2 - offset;
  return `M ${x1} ${y1} C ${cx1} ${y1}, ${cx2} ${y2}, ${x2} ${y2}`;
}

export function buildStraightPath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): string {
  return `M ${x1} ${y1} L ${x2} ${y2}`;
}

export function buildWirePath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  style: WireStyle = 'bezier',
): string {
  return style === 'straight'
    ? buildStraightPath(x1, y1, x2, y2)
    : buildBezierPath(x1, y1, x2, y2);
}

export function evaluateBezierPoint(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  t: number,
): { x: number; y: number } {
  const dx = Math.abs(x2 - x1);
  const offset = Math.max(44, Math.min(160, dx * 0.55));
  const cx1 = x1 + offset;
  const cx2 = x2 - offset;
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;

  return {
    x: uuu * x1 + 3 * uu * t * cx1 + 3 * u * tt * cx2 + ttt * x2,
    y: uuu * y1 + 3 * uu * t * y1 + 3 * u * tt * y2 + ttt * y2,
  };
}

export function evaluateWirePoint(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  t: number,
  style: WireStyle = 'bezier',
): { x: number; y: number } {
  const clampedT = Math.max(0, Math.min(1, t));
  if (style === 'straight') {
    return {
      x: x1 + (x2 - x1) * clampedT,
      y: y1 + (y2 - y1) * clampedT,
    };
  }
  return evaluateBezierPoint(x1, y1, x2, y2, clampedT);
}

export type NodeAlignment = 'left' | 'top' | 'distribute-v' | 'distribute-h';

export function alignSelectedNodes(
  state: CircuitState,
  selectedNodeIds: Set<string>,
  alignment: NodeAlignment,
  snap = true,
): CircuitState {
  const targets = state.nodes.filter((n) => selectedNodeIds.has(n.id));
  if (targets.length < 2) return state;

  const updates = new Map<string, { x: number; y: number }>();

  if (alignment === 'left') {
    const minX = Math.min(...targets.map((n) => n.x));
    for (const n of targets) {
      updates.set(n.id, { x: snapValue(minX, snap), y: n.y });
    }
  } else if (alignment === 'top') {
    const minY = Math.min(...targets.map((n) => n.y));
    for (const n of targets) {
      updates.set(n.id, { x: n.x, y: snapValue(minY, snap) });
    }
  } else if (alignment === 'distribute-v' && targets.length >= 3) {
    const sorted = [...targets].sort((a, b) => a.y - b.y);
    const firstY = sorted[0].y;
    const lastY = sorted[sorted.length - 1].y;
    const step = (lastY - firstY) / (sorted.length - 1);
    sorted.forEach((n, idx) => {
      updates.set(n.id, { x: n.x, y: snapValue(firstY + step * idx, snap) });
    });
  } else if (alignment === 'distribute-h' && targets.length >= 3) {
    const sorted = [...targets].sort((a, b) => a.x - b.x);
    const firstX = sorted[0].x;
    const lastX = sorted[sorted.length - 1].x;
    const step = (lastX - firstX) / (sorted.length - 1);
    sorted.forEach((n, idx) => {
      updates.set(n.id, { x: snapValue(firstX + step * idx, snap), y: n.y });
    });
  } else {
    return state;
  }

  return {
    ...state,
    nodes: state.nodes.map((n) => {
      const next = updates.get(n.id);
      return next ? { ...n, x: next.x, y: next.y } : n;
    }),
  };
}

export function sanitizeCustomBlockLibraryItem(
  raw: unknown,
): CustomBlockLibraryItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  if (typeof item.id !== 'string' || !item.id.trim()) return null;
  const sanBlock = sanitizeCustomBlockData(item.block, 0);
  if (!sanBlock) return null;

  const title =
    typeof item.title === 'string' && item.title.trim()
      ? item.title.trim().slice(0, 48)
      : sanBlock.custom.title;
  const memo =
    typeof item.memo === 'string' && item.memo.trim()
      ? item.memo.trim().slice(0, 300)
      : sanBlock.custom.memo;
  const updatedAt =
    typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt) && item.updatedAt > 0
      ? item.updatedAt
      : Date.now();

  // Omit libraryId inside CustomBlockLibraryItem.block for strict Firestore schema compliance
  const { libraryId: _ignoredLibId, ...pureBlock } = sanBlock.custom;
  void _ignoredLibId;

  return {
    id: item.id.trim().slice(0, 128),
    title,
    ...(memo ? { memo } : {}),
    block: {
      ...pureBlock,
      title,
      ...(memo ? { memo } : {}),
    },
    updatedAt,
  };
}

export function instantiateCustomBlockNode(
  item: CustomBlockLibraryItem,
  worldX: number,
  worldY: number,
  snap = true,
): CircuitNode {
  const clonedBlock: CustomBlockData = {
    title: item.title,
    ...(item.memo ? { memo: item.memo } : {}),
    libraryId: item.id,
    nodes: item.block.nodes.map((n) => cloneNode(n)),
    wires: item.block.wires.map((w) => ({ ...w })),
    inputs: item.block.inputs.map((m) => ({
      ...m,
      ...(m.extraTargets
        ? { extraTargets: m.extraTargets.map((t) => ({ ...t })) }
        : {}),
    })),
    outputs: item.block.outputs.map((m) => ({
      ...m,
      ...(m.extraTargets
        ? { extraTargets: m.extraTargets.map((t) => ({ ...t })) }
        : {}),
    })),
  };

  const temp: CircuitNode = {
    id: 'temp',
    type: 'CUSTOM',
    x: 0,
    y: 0,
    custom: clonedBlock,
  };
  const def = getNodeDefinition(temp);
  return {
    id: generateId('custom'),
    type: 'CUSTOM',
    x: snapValue(worldX - def.width / 2, snap),
    y: snapValue(worldY - def.height / 2, snap),
    custom: clonedBlock,
  };
}

export interface CircuitMetrics {
  totalNodes: number;
  totalWires: number;
  gateCount: number;
  sequentialCount: number;
  customBlockCount: number;
  expandedGateCount: number;
}

function countExpandedNodes(nodes: CircuitNode[], depth = 0): number {
  if (depth > 8) return nodes.length;
  let total = 0;
  for (const n of nodes) {
    if (n.type === 'CUSTOM' && n.custom) {
      total += countExpandedNodes(n.custom.nodes, depth + 1);
    } else if (n.type !== 'REROUTE') {
      total += 1;
    }
  }
  return total;
}

export function computeCircuitMetrics(
  nodes: CircuitNode[],
  wires: CircuitWire[],
): CircuitMetrics {
  let gateCount = 0;
  let sequentialCount = 0;
  let customBlockCount = 0;

  for (const n of nodes) {
    if (n.type === 'DFF' || n.type === 'CLOCK' || n.type === 'REG4') {
      sequentialCount += 1;
    } else if (n.type === 'CUSTOM') {
      customBlockCount += 1;
    } else if (
      n.type !== 'INPUT' &&
      n.type !== 'OUTPUT' &&
      n.type !== 'HEX7SEG' &&
      n.type !== 'LEDMATRIX' &&
      n.type !== 'REROUTE'
    ) {
      gateCount += 1;
    }
  }

  return {
    totalNodes: nodes.length,
    totalWires: wires.length,
    gateCount,
    sequentialCount,
    customBlockCount,
    expandedGateCount: countExpandedNodes(nodes),
  };
}

export interface ReplaceGateResult {
  state: CircuitState;
  replaced: boolean;
  keptWires: number;
  droppedWires: number;
}

/**
 * Replaces a node's gate type in place without deleting or re-placing it.
 * Preserves node ID, custom label, visual position (exact when same size, center-aligned
 * and grid-snapped when dimensions differ), and maps connected input/output wires by port index.
 * Any excess wires whose port index no longer exists on the target gate are cleanly removed.
 */
export function replaceGateType(
  state: CircuitState,
  nodeId: string,
  nextType: GateType,
  snap = true,
): ReplaceGateResult {
  if (nextType === 'CUSTOM' || nextType === 'REROUTE') {
    return { state, replaced: false, keptWires: 0, droppedWires: 0 };
  }
  const target = state.nodes.find((n) => n.id === nodeId);
  if (!target || target.type === nextType || target.type === 'REROUTE') {
    return { state, replaced: false, keptWires: 0, droppedWires: 0 };
  }

  const oldDef = getNodeDefinition(target);
  const newDef = GATE_DEFINITIONS[nextType];

  const oldInputs = oldDef.ports.filter((p) => p.direction === 'in');
  const newInputs = newDef.ports.filter((p) => p.direction === 'in');
  const oldOutputs = oldDef.ports.filter((p) => p.direction === 'out');
  const newOutputs = newDef.ports.filter((p) => p.direction === 'out');

  const inPortMap = new Map<string, string>();
  const sharedInputs = Math.min(oldInputs.length, newInputs.length);
  for (let i = 0; i < sharedInputs; i += 1) {
    inPortMap.set(oldInputs[i].id, newInputs[i].id);
  }

  const outPortMap = new Map<string, string>();
  const sharedOutputs = Math.min(oldOutputs.length, newOutputs.length);
  for (let i = 0; i < sharedOutputs; i += 1) {
    outPortMap.set(oldOutputs[i].id, newOutputs[i].id);
  }

  const sameSize =
    oldDef.width === newDef.width && oldDef.height === newDef.height;
  const nextX = sameSize
    ? target.x
    : snapValue(target.x + (oldDef.width - newDef.width) / 2, snap);
  const nextY = sameSize
    ? target.y
    : snapValue(target.y + (oldDef.height - newDef.height) / 2, snap);

  const trimmedLabel = target.label?.trim();
  const oldDefaultLabels = new Set<string>([
    target.type,
    oldDef.label,
    ...(target.type === 'INPUT' ? ['IN', '入力', '入力 IN'] : []),
    ...(target.type === 'OUTPUT' ? ['OUT', '出力', '出力 OUT'] : []),
    ...(target.type === 'CLOCK' ? ['CLK', 'CLOCK'] : []),
    ...(target.type === 'HEX7SEG' ? ['HEX', '7SEG', '4bit 7SEG'] : []),
  ]);
  const keepLabel =
    trimmedLabel && !oldDefaultLabels.has(trimmedLabel)
      ? trimmedLabel
      : undefined;

  const nextNode: CircuitNode = {
    id: target.id,
    type: nextType,
    x: nextX,
    y: nextY,
    ...(keepLabel ? { label: keepLabel } : {}),
    ...(nextType === 'INPUT' ? { value: target.value ?? 0 } : {}),
    ...(nextType === 'ROM16'
      ? { romData: target.romData ? sanitizeRomData(target.romData) : [...DEFAULT_ROM16_DATA] }
      : {}),
  };

  let keptWires = 0;
  let droppedWires = 0;
  const nextWires: CircuitWire[] = [];

  for (const w of state.wires) {
    const touchesFrom = w.fromNodeId === nodeId;
    const touchesTo = w.toNodeId === nodeId;
    if (!touchesFrom && !touchesTo) {
      nextWires.push(w);
      continue;
    }

    let nextFromPort = w.fromPortId;
    let nextToPort = w.toPortId;

    if (touchesFrom) {
      const mapped = outPortMap.get(w.fromPortId);
      if (!mapped) {
        droppedWires += 1;
        continue;
      }
      nextFromPort = mapped;
    }
    if (touchesTo) {
      const mapped = inPortMap.get(w.toPortId);
      if (!mapped) {
        droppedWires += 1;
        continue;
      }
      nextToPort = mapped;
    }

    keptWires += 1;
    nextWires.push({
      ...w,
      fromPortId: nextFromPort,
      toPortId: nextToPort,
    });
  }

  return {
    state: {
      nodes: state.nodes.map((n) => (n.id === nodeId ? nextNode : n)),
      wires: nextWires,
      ...(state.groups ? { groups: state.groups } : {}),
    },
    replaced: true,
    keptWires,
    droppedWires,
  };
}

export interface ReplacementGateGroup {
  id: 'basic' | 'io' | 'advanced';
  label: string;
  gates: GateType[];
}

const REPLACEMENT_GROUPS: ReplacementGateGroup[] = [
  {
    id: 'basic',
    label: '基本ゲート',
    gates: ['AND', 'OR', 'NOT', 'NAND', 'NOR', 'XOR', 'XNOR'],
  },
  {
    id: 'io',
    label: '入出力部品',
    gates: ['INPUT', 'OUTPUT', 'HEX7SEG', 'LEDMATRIX'],
  },
  {
    id: 'advanced',
    label: '高度な回路',
    gates: ['CLOCK', 'DFF', 'REG4', 'ROM16', 'MUX2', 'ADDER', 'ALU4', 'DEC24'],
  },
];

/**
 * Returns replacement gate groups ordered so the current gate's own category comes first.
 */
export function getReplacementGateGroups(
  currentType: GateType,
): ReplacementGateGroup[] {
  const category = GATE_DEFINITIONS[currentType].category;
  const primary = REPLACEMENT_GROUPS.find((g) => g.id === category);
  const rest = REPLACEMENT_GROUPS.filter((g) => g.id !== category);
  return primary ? [primary, ...rest] : REPLACEMENT_GROUPS;
}

export interface InsertRerouteResult {
  state: CircuitState;
  rerouteNode: CircuitNode | null;
  inserted: boolean;
}

/**
 * Blender-style Reroute insertion: splits an existing wire at `(worldX, worldY)`
 * by inserting a compact centered REROUTE junction node (`from -> reroute.in0`,
 * `reroute.out0 -> to`). All future branches can fan out cleanly from `reroute.out0`.
 */
export function insertRerouteOnWire(
  state: CircuitState,
  wireId: string,
  worldX?: number,
  worldY?: number,
  snap = true,
): InsertRerouteResult {
  const wire = state.wires.find((w) => w.id === wireId);
  if (!wire) {
    return { state, rerouteNode: null, inserted: false };
  }
  const fromNode = state.nodes.find((n) => n.id === wire.fromNodeId);
  const toNode = state.nodes.find((n) => n.id === wire.toNodeId);
  if (!fromNode || !toNode) {
    return { state, rerouteNode: null, inserted: false };
  }
  const p1 = getPortWorldPosition(fromNode, wire.fromPortId);
  const p2 = getPortWorldPosition(toNode, wire.toPortId);
  if (!p1 || !p2) {
    return { state, rerouteNode: null, inserted: false };
  }

  const def = GATE_DEFINITIONS.REROUTE;
  const targetCenterX = worldX ?? (p1.x + p2.x) / 2;
  const targetCenterY = worldY ?? (p1.y + p2.y) / 2;
  const x = snapValue(targetCenterX - def.width / 2, snap);
  const y = snapValue(targetCenterY - def.height / 2, snap);

  const rerouteNode: CircuitNode = {
    id: generateId('reroute'),
    type: 'REROUTE',
    x,
    y,
  };

  const incomingWire: CircuitWire = {
    id: generateId('wire'),
    fromNodeId: wire.fromNodeId,
    fromPortId: wire.fromPortId,
    toNodeId: rerouteNode.id,
    toPortId: 'in0',
  };

  const outgoingWire: CircuitWire = {
    id: generateId('wire'),
    fromNodeId: rerouteNode.id,
    fromPortId: 'out0',
    toNodeId: wire.toNodeId,
    toPortId: wire.toPortId,
  };

  const nextWires = state.wires.flatMap((w) =>
    w.id === wireId ? [incomingWire, outgoingWire] : [w],
  );

  return {
    state: {
      nodes: [...state.nodes, rerouteNode],
      wires: nextWires,
      ...(state.groups ? { groups: state.groups } : {}),
    },
    rerouteNode,
    inserted: true,
  };
}

export interface DissolveRerouteResult {
  state: CircuitState;
  dissolved: boolean;
  reconnectedCount: number;
}

/**
 * Blender-style Dissolve Node (`Ctrl+X`): removes a REROUTE junction node while
 * reconnecting its incoming driver directly to every downstream target port so
 * existing signal paths stay intact.
 */
export function dissolveRerouteNode(
  state: CircuitState,
  nodeId: string,
): DissolveRerouteResult {
  const target = state.nodes.find((n) => n.id === nodeId);
  if (!target || target.type !== 'REROUTE') {
    return { state, dissolved: false, reconnectedCount: 0 };
  }

  const incoming = state.wires.find((w) => w.toNodeId === nodeId);
  const outgoing = state.wires.filter((w) => w.fromNodeId === nodeId);

  const remainingWires = state.wires.filter(
    (w) => w.fromNodeId !== nodeId && w.toNodeId !== nodeId,
  );

  let reconnectedCount = 0;
  const addedWires: CircuitWire[] = [];

  if (incoming) {
    for (const outWire of outgoing) {
      if (incoming.fromNodeId === outWire.toNodeId) continue;
      const alreadyExists = remainingWires.some(
        (w) =>
          w.fromNodeId === incoming.fromNodeId &&
          w.fromPortId === incoming.fromPortId &&
          w.toNodeId === outWire.toNodeId &&
          w.toPortId === outWire.toPortId,
      );
      if (alreadyExists) continue;
      addedWires.push({
        id: generateId('wire'),
        fromNodeId: incoming.fromNodeId,
        fromPortId: incoming.fromPortId,
        toNodeId: outWire.toNodeId,
        toPortId: outWire.toPortId,
      });
      reconnectedCount += 1;
    }
  }

  return {
    state: {
      nodes: state.nodes.filter((n) => n.id !== nodeId),
      wires: [...remainingWires, ...addedWires],
      ...(state.groups ? { groups: state.groups } : {}),
    },
    dissolved: true,
    reconnectedCount,
  };
}

/**
 * Finds the closest wire passing within `maxDistance` world pixels of `(worldX, worldY)`.
 * Used so dropping a REROUTE node from the palette directly onto a wire splices it in place.
 */
export function findWireNearPoint(
  nodes: CircuitNode[],
  wires: CircuitWire[],
  worldX: number,
  worldY: number,
  wireStyle: WireStyle = 'bezier',
  maxDistance = 22,
): CircuitWire | null {
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  let closestWire: CircuitWire | null = null;
  let bestDist = maxDistance;
  const SAMPLES = 24;

  for (const wire of wires) {
    const fromNode = nodeById.get(wire.fromNodeId);
    const toNode = nodeById.get(wire.toNodeId);
    if (!fromNode || !toNode) continue;
    const p1 = getPortWorldPosition(fromNode, wire.fromPortId);
    const p2 = getPortWorldPosition(toNode, wire.toPortId);
    if (!p1 || !p2) continue;

    // Quick bounding-box rejection
    const minX = Math.min(p1.x, p2.x) - maxDistance - 40;
    const maxX = Math.max(p1.x, p2.x) + maxDistance + 40;
    const minY = Math.min(p1.y, p2.y) - maxDistance - 40;
    const maxY = Math.max(p1.y, p2.y) + maxDistance + 40;
    if (worldX < minX || worldX > maxX || worldY < minY || worldY > maxY) {
      continue;
    }

    for (let i = 1; i < SAMPLES; i += 1) {
      const t = i / SAMPLES;
      const pt = evaluateWirePoint(p1.x, p1.y, p2.x, p2.y, t, wireStyle);
      const dist = Math.hypot(pt.x - worldX, pt.y - worldY);
      if (dist < bestDist) {
        bestDist = dist;
        closestWire = wire;
      }
    }
  }

  return closestWire;
}

// ============================================================================
// Custom Circuit Creation Preview, Sub-Circuit Editor & Instance Propagation
// ============================================================================

export function stripCustomBlockLibraryId(block: CustomBlockData): CustomBlockData {
  return {
    title: block.title,
    ...(block.memo ? { memo: block.memo } : {}),
    nodes: block.nodes.map((n) => cloneNode(n)),
    wires: block.wires.map((w) => ({ ...w })),
    inputs: block.inputs.map((m) => ({
      ...m,
      ...(m.extraTargets
        ? { extraTargets: m.extraTargets.map((t) => ({ ...t })) }
        : {}),
    })),
    outputs: block.outputs.map((m) => ({
      ...m,
      ...(m.extraTargets
        ? { extraTargets: m.extraTargets.map((t) => ({ ...t })) }
        : {}),
    })),
  };
}

export interface CustomBlockBundlePreview {
  title: string;
  memo: string;
  internalNodeCount: number;
  inputs: { originalPortId: string; label: string }[];
  outputs: { originalPortId: string; label: string }[];
}

export function previewCustomBlockBundle(
  state: CircuitState,
  selectedNodeIds: Set<string>,
  options?: { title?: string; memo?: string },
): { ok: true; preview: CustomBlockBundlePreview } | { ok: false; error: string } {
  const dryRun = bundleNodesIntoCustomBlock(state, selectedNodeIds, {
    title: options?.title,
    memo: options?.memo,
    snap: false,
  });
  if (!dryRun.ok || !dryRun.customNode.custom) {
    return {
      ok: false,
      error: dryRun.ok ? 'プレビューの生成に失敗しました' : dryRun.error,
    };
  }
  const c = dryRun.customNode.custom;
  return {
    ok: true,
    preview: {
      title: c.title,
      memo: c.memo ?? '',
      internalNodeCount: c.nodes.length,
      inputs: c.inputs.map((inp) => ({
        originalPortId: inp.portId,
        label: inp.label,
      })),
      outputs: c.outputs.map((outp) => ({
        originalPortId: outp.portId,
        label: outp.label,
      })),
    },
  };
}

/**
 * Unpacks a CustomBlockData into a full interactive CircuitState suitable for editing on the main canvas.
 * Ensures every external input/output pin is represented as an interactive INPUT / OUTPUT terminal block
 * so the user can live-test and edit pins seamlessly.
 */
export function extractSubCircuitForEditing(block: CustomBlockData): CircuitState {
  const OFFSET_X = 480;
  const OFFSET_Y = 260;

  const nodes: CircuitNode[] = block.nodes.map((n) => {
    const cloned = cloneNode(n);
    return {
      ...cloned,
      x: Math.round(cloned.x + OFFSET_X),
      y: Math.round(cloned.y + OFFSET_Y),
    };
  });
  const wires: CircuitWire[] = block.wires.map((w) => ({ ...w }));
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  let minX = OFFSET_X - 100;
  let maxX = OFFSET_X + 100;
  let minY = OFFSET_Y - 80;
  let maxY = OFFSET_Y + 80;
  if (nodes.length > 0) {
    minX = Math.min(...nodes.map((n) => n.x));
    maxX = Math.max(...nodes.map((n) => n.x + getNodeDefinition(n).width));
    minY = Math.min(...nodes.map((n) => n.y));
    maxY = Math.max(...nodes.map((n) => n.y + getNodeDefinition(n).height));
  }
  const midY = (minY + maxY) / 2;
  const IO_PITCH = 120; // 80px block height + 40px breathing room

  const pendingSyntheticInputs: Array<{
    inp: CustomPortMapping;
    targets: Array<{ nodeId: string; portId: string }>;
    idealY: number;
  }> = [];

  for (const inp of block.inputs) {
    const primaryNode = nodeMap.get(inp.targetNodeId);
    if (primaryNode && primaryNode.type === 'INPUT' && inp.targetPortId === 'out0') {
      primaryNode.label = inp.label;
      continue;
    }

    const targets = [
      { nodeId: inp.targetNodeId, portId: inp.targetPortId },
      ...(inp.extraTargets ?? []),
    ];
    const targetYs = targets
      .map((t) => nodeMap.get(t.nodeId)?.y)
      .filter((y): y is number => typeof y === 'number');
    const idealY =
      targetYs.length > 0
        ? targetYs.reduce((a, b) => a + b, 0) / targetYs.length
        : minY + pendingSyntheticInputs.length * IO_PITCH;

    pendingSyntheticInputs.push({ inp, targets, idealY });
  }

  const inputStartY = snapValue(
    midY - ((pendingSyntheticInputs.length - 1) * IO_PITCH + 80) / 2,
    true,
  );
  let prevInputY = -Infinity;
  pendingSyntheticInputs.forEach(({ inp, targets, idealY }, idx) => {
    const synId = generateId('sub_in');
    const desiredY =
      pendingSyntheticInputs.length > 1
        ? snapValue(inputStartY + idx * IO_PITCH, true)
        : snapValue(idealY, true);
    const y = snapValue(Math.max(desiredY, prevInputY + IO_PITCH), true);
    prevInputY = y;

    const synNode: CircuitNode = {
      id: synId,
      type: 'INPUT',
      x: snapValue(minX - 200, true),
      y,
      label: inp.label,
      value: 0,
    };
    nodes.push(synNode);
    nodeMap.set(synId, synNode);

    for (const t of targets) {
      const targetNode = nodeMap.get(t.nodeId);
      if (!targetNode) continue;
      const spec = getNodePortSpec(targetNode, t.portId);
      if (!spec || spec.direction !== 'in') continue;
      const alreadyDriven = wires.some(
        (w) => w.toNodeId === t.nodeId && w.toPortId === t.portId,
      );
      if (alreadyDriven) continue;
      wires.push({
        id: generateId('sub_w'),
        fromNodeId: synId,
        fromPortId: 'out0',
        toNodeId: t.nodeId,
        toPortId: t.portId,
      });
    }
  });

  const pendingSyntheticOutputs: Array<{
    outp: CustomPortMapping;
    srcNode?: CircuitNode;
    idealY: number;
  }> = [];

  for (const outp of block.outputs) {
    const primaryNode = nodeMap.get(outp.targetNodeId);
    if (
      primaryNode &&
      (primaryNode.type === 'OUTPUT' || primaryNode.type === 'HEX7SEG') &&
      outp.targetPortId === 'in0'
    ) {
      primaryNode.label = outp.label;
      continue;
    }

    const srcNode = nodeMap.get(outp.targetNodeId);
    const idealY = srcNode
      ? srcNode.y
      : minY + pendingSyntheticOutputs.length * IO_PITCH;
    pendingSyntheticOutputs.push({ outp, srcNode, idealY });
  }

  let prevOutputY = -Infinity;
  const outputStartY = snapValue(
    midY - ((pendingSyntheticOutputs.length - 1) * IO_PITCH + 80) / 2,
    true,
  );
  pendingSyntheticOutputs.forEach(({ outp, srcNode, idealY }, idx) => {
    const synId = generateId('sub_out');
    const desiredY =
      srcNode && pendingSyntheticOutputs.length <= 2
        ? snapValue(idealY, true)
        : snapValue(outputStartY + idx * IO_PITCH, true);
    const y = snapValue(Math.max(desiredY, prevOutputY + IO_PITCH), true);
    prevOutputY = y;

    const synNode: CircuitNode = {
      id: synId,
      type: 'OUTPUT',
      x: snapValue(maxX + 100, true),
      y,
      label: outp.label,
    };
    nodes.push(synNode);
    nodeMap.set(synId, synNode);

    if (srcNode) {
      const spec = getNodePortSpec(srcNode, outp.targetPortId);
      if (spec && spec.direction === 'out') {
        wires.push({
          id: generateId('sub_w'),
          fromNodeId: srcNode.id,
          fromPortId: outp.targetPortId,
          toNodeId: synId,
          toPortId: 'in0',
        });
      }
    }
  });

  return { nodes, wires };
}

/**
 * Rebuilds a clean CustomBlockData from an edited sub-circuit canvas state.
 * Resets internal INPUT default values to 0 so live-testing toggles inside the editor
 * don't leak constant HIGH values into unconnected pins.
 */
export function rebuildCustomBlockFromSubCircuit(
  editedState: CircuitState,
  meta: { title: string; memo?: string; libraryId?: string },
): { ok: true; block: CustomBlockData } | { ok: false; error: string } {
  if (editedState.nodes.length === 0) {
    return { ok: false, error: '内部に少なくとも1つの部品が必要です' };
  }

  const normalizedState: CircuitState = {
    nodes: editedState.nodes.map((n) =>
      n.type === 'INPUT' ? { ...cloneNode(n), value: 0 } : cloneNode(n),
    ),
    wires: editedState.wires.map((w) => ({ ...w })),
  };

  const allIds = new Set(normalizedState.nodes.map((n) => n.id));
  const bundled = bundleNodesIntoCustomBlock(normalizedState, allIds, {
    title: meta.title,
    memo: meta.memo,
    libraryId: meta.libraryId,
    snap: false,
  });

  if (!bundled.ok || !bundled.customNode.custom) {
    return {
      ok: false,
      error: bundled.ok ? 'カスタム回路の再構築に失敗しました' : bundled.error,
    };
  }

  return { ok: true, block: bundled.customNode.custom };
}

function cloneCustomBlockWithId(
  block: CustomBlockData,
  libraryId?: string,
): CustomBlockData {
  const pure = stripCustomBlockLibraryId(block);
  return {
    ...pure,
    ...(libraryId ? { libraryId } : {}),
  };
}

/**
 * Counts how many CUSTOM nodes in a circuit (top-level + nested) link to a given libraryId.
 */
export function countLinkedCustomInstances(
  state: CircuitState,
  libraryId: string,
): number {
  let count = 0;
  const walk = (nodes: CircuitNode[]) => {
    for (const n of nodes) {
      if (n.type === 'CUSTOM' && n.custom) {
        if (n.custom.libraryId === libraryId) {
          count += 1;
        }
        walk(n.custom.nodes);
      }
    }
  };
  walk(state.nodes);
  return count;
}

/**
 * Updates either a single CUSTOM node by nodeId or propagates an edited CustomBlockData
 * to all CUSTOM instances sharing the same libraryId (preserving valid external wires).
 */
export function propagateCustomBlockUpdate(
  state: CircuitState,
  target: { libraryId?: string; nodeId?: string; detachLibraryLink?: boolean },
  updatedBlock: CustomBlockData,
): { state: CircuitState; updatedCount: number } {
  let updatedCount = 0;

  const updateNodeList = (
    nodes: CircuitNode[],
    wires: CircuitWire[],
  ): { nodes: CircuitNode[]; wires: CircuitWire[] } => {
    const updatedNodeIds = new Set<string>();
    const nextNodes = nodes.map((n) => {
      if (n.type !== 'CUSTOM' || !n.custom) return n;

      const matchesById = target.nodeId && n.id === target.nodeId;
      const matchesByLib =
        !target.detachLibraryLink &&
        target.libraryId &&
        n.custom.libraryId === target.libraryId;

      if (matchesById || matchesByLib) {
        updatedCount += 1;
        updatedNodeIds.add(n.id);
        const nextLibId = target.detachLibraryLink
          ? undefined
          : target.libraryId ?? n.custom.libraryId;
        return {
          ...n,
          custom: cloneCustomBlockWithId(updatedBlock, nextLibId),
        };
      }

      // Recurse into nested custom blocks if propagating by libraryId
      if (target.libraryId && !target.detachLibraryLink) {
        const innerRes = updateNodeList(n.custom.nodes, n.custom.wires);
        if (innerRes.nodes !== n.custom.nodes || innerRes.wires !== n.custom.wires) {
          return {
            ...n,
            custom: {
              ...n.custom,
              nodes: innerRes.nodes,
              wires: innerRes.wires,
            },
          };
        }
      }
      return n;
    });

    if (updatedNodeIds.size === 0) {
      return { nodes: nextNodes, wires };
    }

    const validInPorts = new Set(updatedBlock.inputs.map((p) => p.portId));
    const validOutPorts = new Set(updatedBlock.outputs.map((p) => p.portId));
    const nextWires = wires.filter((w) => {
      if (updatedNodeIds.has(w.toNodeId) && !validInPorts.has(w.toPortId)) {
        return false;
      }
      if (updatedNodeIds.has(w.fromNodeId) && !validOutPorts.has(w.fromPortId)) {
        return false;
      }
      return true;
    });

    return { nodes: nextNodes, wires: nextWires };
  };

  const res = updateNodeList(state.nodes, state.wires);
  return {
    state: {
      nodes: res.nodes,
      wires: res.wires,
      ...(state.groups ? { groups: state.groups } : {}),
    },
    updatedCount,
  };
}




