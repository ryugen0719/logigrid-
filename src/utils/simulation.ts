import type {
  CircuitNode,
  CircuitWire,
  SimulationResult,
} from '../types/circuit';
import { evaluateGate, getNodeDefinition } from './gates';

const MAX_CYCLE_ITERATIONS = 32;
const MAX_CUSTOM_DEPTH = 8;

function evaluateCustomBlockNode(
  node: CircuitNode,
  incomingPortValues: Record<string, 0 | 1>,
  connectedInputPorts: Set<string>,
  depth: number,
): {
  primaryValue: 0 | 1;
  outputs: Record<string, 0 | 1>;
  hasCycle: boolean;
} {
  if (!node.custom || depth >= MAX_CUSTOM_DEPTH) {
    return { primaryValue: 0, outputs: {}, hasCycle: false };
  }

  const evalNodes: CircuitNode[] = node.custom.nodes.map((n) => ({ ...n }));
  const evalWires: CircuitWire[] = node.custom.wires.map((w) => ({ ...w }));
  const evalNodeMap = new Map(evalNodes.map((n) => [n.id, n]));

  for (const inputMap of node.custom.inputs) {
    const isExternallyDriven = connectedInputPorts.has(inputMap.portId);
    const signal: 0 | 1 = incomingPortValues[inputMap.portId] ?? 0;
    const targets = [
      { nodeId: inputMap.targetNodeId, portId: inputMap.targetPortId },
      ...(inputMap.extraTargets ?? []),
    ];

    const vInputId = `__custom_in_${inputMap.portId}`;
    let needsVirtualInput = false;

    for (const t of targets) {
      const internalTarget = evalNodeMap.get(t.nodeId);
      if (!internalTarget) continue;

      if (internalTarget.type === 'INPUT' && t.portId === 'out0') {
        if (isExternallyDriven) {
          internalTarget.value = signal;
        }
      } else {
        needsVirtualInput = true;
        evalWires.push({
          id: `__custom_w_${inputMap.portId}_${t.nodeId}_${t.portId}`,
          fromNodeId: vInputId,
          fromPortId: 'out0',
          toNodeId: t.nodeId,
          toPortId: t.portId,
        });
      }
    }

    if (needsVirtualInput) {
      evalNodes.push({
        id: vInputId,
        type: 'INPUT',
        x: 0,
        y: 0,
        value: signal,
      });
    }
  }

  const innerRes = simulateCircuit(evalNodes, evalWires, {}, depth + 1);
  const outputs: Record<string, 0 | 1> = {};

  for (const outMap of node.custom.outputs) {
    const val =
      innerRes.portValues[outMap.targetNodeId]?.[outMap.targetPortId] ??
      innerRes.nodeValues[outMap.targetNodeId] ??
      0;
    outputs[outMap.portId] = val;
  }

  const primaryValue: 0 | 1 =
    Object.values(outputs).some((v) => v === 1) ? 1 : 0;

  return {
    primaryValue,
    outputs,
    hasCycle: innerRes.hasCycle,
  };
}

/**
 * Deterministic logic circuit evaluator.
 * - Evaluates acyclic portions in topological order.
 * - Evaluates nested CUSTOM sub-circuit functional blocks recursively with per-pin outputs.
 * - Handles feedback loops / cycles gracefully using bounded iterative relaxation.
 */
export function simulateCircuit(
  nodes: CircuitNode[],
  wires: CircuitWire[],
  previousNodeValues: Record<string, 0 | 1> = {},
  depth = 0,
): SimulationResult {
  const nodeMap = new Map<string, CircuitNode>();
  for (const node of nodes) {
    nodeMap.set(node.id, node);
  }

  const incomingWireByPort = new Map<string, Map<string, CircuitWire>>();
  const outgoingEdges = new Map<string, string[]>();
  const inDegree = new Map<string, number>();

  for (const node of nodes) {
    incomingWireByPort.set(node.id, new Map());
    outgoingEdges.set(node.id, []);
    inDegree.set(node.id, 0);
  }

  const validWires: CircuitWire[] = [];
  for (const wire of wires) {
    const fromNode = nodeMap.get(wire.fromNodeId);
    const toNode = nodeMap.get(wire.toNodeId);
    if (!fromNode || !toNode) continue;

    const portMap = incomingWireByPort.get(toNode.id);
    if (!portMap) continue;
    portMap.set(wire.toPortId, wire);
    validWires.push(wire);
  }

  const uniqueDependencyPairs = new Set<string>();
  for (const [toNodeId, portMap] of incomingWireByPort.entries()) {
    for (const wire of portMap.values()) {
      const edgeKey = `${wire.fromNodeId}->${toNodeId}`;
      if (!uniqueDependencyPairs.has(edgeKey)) {
        uniqueDependencyPairs.add(edgeKey);
        outgoingEdges.get(wire.fromNodeId)?.push(toNodeId);
        inDegree.set(toNodeId, (inDegree.get(toNodeId) ?? 0) + 1);
      }
    }
  }

  const nodeValues: Record<string, 0 | 1> = {};
  const nodeOutputs: Record<string, Record<string, 0 | 1>> = {};

  for (const node of nodes) {
    if (node.type === 'INPUT') {
      const v: 0 | 1 = node.value === 1 ? 1 : 0;
      nodeValues[node.id] = v;
      nodeOutputs[node.id] = { out0: v };
    } else {
      const v = previousNodeValues[node.id] ?? 0;
      nodeValues[node.id] = v;
      nodeOutputs[node.id] = {};
    }
  }

  const getIncomingPortRecord = (node: CircuitNode): Record<string, 0 | 1> => {
    const def = getNodeDefinition(node);
    const inPorts = def.ports.filter((p) => p.direction === 'in');
    const portMap = incomingWireByPort.get(node.id);
    const record: Record<string, 0 | 1> = {};
    for (const port of inPorts) {
      const w = portMap?.get(port.id);
      record[port.id] = w
        ? (nodeOutputs[w.fromNodeId]?.[w.fromPortId] ??
          nodeValues[w.fromNodeId] ??
          0)
        : 0;
    }
    return record;
  };

  let innerHasCycle = false;

  const evaluateNodeNow = (node: CircuitNode): 0 | 1 => {
    const def = getNodeDefinition(node);
    const incomingRecord = getIncomingPortRecord(node);

    if (node.type === 'CUSTOM' && node.custom) {
      const connectedPorts = new Set(incomingWireByPort.get(node.id)?.keys() ?? []);
      const customRes = evaluateCustomBlockNode(
        node,
        incomingRecord,
        connectedPorts,
        depth,
      );
      if (customRes.hasCycle) innerHasCycle = true;
      nodeValues[node.id] = customRes.primaryValue;
      nodeOutputs[node.id] = customRes.outputs;
      return customRes.primaryValue;
    }

    const inPorts = def.ports.filter((p) => p.direction === 'in');
    const inputs = inPorts.map((p) => incomingRecord[p.id] ?? 0);
    const val = evaluateGate(node.type, inputs, node.value);
    nodeValues[node.id] = val;
    const outPorts = def.ports.filter((p) => p.direction === 'out');
    const outMap: Record<string, 0 | 1> = {};
    for (const p of outPorts) {
      outMap[p.id] = val;
    }
    nodeOutputs[node.id] = outMap;
    return val;
  };

  // 1. Kahn's topological sort for DAG nodes
  const queue: string[] = [];
  const visited = new Set<string>();

  for (const [nodeId, deg] of inDegree.entries()) {
    if (deg === 0) {
      queue.push(nodeId);
    }
  }

  let head = 0;
  while (head < queue.length) {
    const currentId = queue[head++];
    visited.add(currentId);
    const node = nodeMap.get(currentId);
    if (node) {
      evaluateNodeNow(node);
    }

    for (const neighborId of outgoingEdges.get(currentId) ?? []) {
      const nextDeg = (inDegree.get(neighborId) ?? 0) - 1;
      inDegree.set(neighborId, nextDeg);
      if (nextDeg === 0) {
        queue.push(neighborId);
      }
    }
  }

  // 2. Remaining nodes belong to or depend on cycles
  const cyclicOrDownstreamIds = nodes
    .filter((n) => !visited.has(n.id))
    .map((n) => n.id);

  let hasCycle = innerHasCycle;
  const oscillatingIds = new Set<string>();

  if (cyclicOrDownstreamIds.length > 0) {
    let stabilized = false;
    for (let iter = 0; iter < MAX_CYCLE_ITERATIONS; iter++) {
      let changed = false;
      const changedInThisPass: string[] = [];

      for (const id of cyclicOrDownstreamIds) {
        const node = nodeMap.get(id);
        if (!node) continue;
        const prevVal = nodeValues[id];
        const prevOuts = JSON.stringify(nodeOutputs[id] ?? {});
        const nextVal = evaluateNodeNow(node);
        const nextOuts = JSON.stringify(nodeOutputs[id] ?? {});
        if (nextVal !== prevVal || nextOuts !== prevOuts) {
          changed = true;
          changedInThisPass.push(id);
        }
      }

      if (!changed) {
        stabilized = true;
        break;
      }

      if (iter === MAX_CYCLE_ITERATIONS - 1) {
        for (const id of changedInThisPass) {
          oscillatingIds.add(id);
        }
      }
    }

    if (!stabilized) {
      hasCycle = true;
    }
  }

  // 3. Populate wireValues and portValues
  const wireValues: Record<string, 0 | 1> = {};
  for (const wire of validWires) {
    wireValues[wire.id] =
      nodeOutputs[wire.fromNodeId]?.[wire.fromPortId] ??
      nodeValues[wire.fromNodeId] ??
      0;
  }

  const portValues: Record<string, Record<string, 0 | 1>> = {};
  for (const node of nodes) {
    const def = getNodeDefinition(node);
    const pMap: Record<string, 0 | 1> = {};
    const incomingMap = incomingWireByPort.get(node.id);
    for (const port of def.ports) {
      if (port.direction === 'out') {
        pMap[port.id] =
          nodeOutputs[node.id]?.[port.id] ?? nodeValues[node.id] ?? 0;
      } else {
        const w = incomingMap?.get(port.id);
        pMap[port.id] = w
          ? (nodeOutputs[w.fromNodeId]?.[w.fromPortId] ??
            nodeValues[w.fromNodeId] ??
            0)
          : 0;
      }
    }
    portValues[node.id] = pMap;
  }

  return {
    nodeValues,
    wireValues,
    portValues,
    hasCycle,
    cycleNodeIds: Array.from(oscillatingIds),
  };
}
