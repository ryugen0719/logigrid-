import type {
  CircuitNode,
  CircuitWire,
  DffMemoryState,
  SequentialStateMap,
  SimulationResult,
} from '../types/circuit';
import { evaluateFullAdder, evaluateGate, getNodeDefinition } from './gates';

const MAX_CYCLE_ITERATIONS = 32;
const MAX_CUSTOM_DEPTH = 8;
const MAX_SEQUENTIAL_RIPPLE_PASSES = 8;

export interface SimulationOptions {
  clockLevel?: 0 | 1;
  previousSequentialStates?: SequentialStateMap;
  scopePrefix?: string;
}

function evaluateCustomBlockNode(
  node: CircuitNode,
  incomingPortValues: Record<string, 0 | 1>,
  connectedInputPorts: Set<string>,
  depth: number,
  clockLevel: 0 | 1,
  prevSeqStates: SequentialStateMap,
  scopePrefix: string,
): {
  primaryValue: 0 | 1;
  outputs: Record<string, 0 | 1>;
  hasCycle: boolean;
  sequentialStates: SequentialStateMap;
} {
  if (!node.custom || depth >= MAX_CUSTOM_DEPTH) {
    return { primaryValue: 0, outputs: {}, hasCycle: false, sequentialStates: {} };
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

  const childScope = scopePrefix ? `${scopePrefix}/${node.id}` : node.id;
  const innerRes = simulateCircuit(evalNodes, evalWires, {}, depth + 1, {
    clockLevel,
    previousSequentialStates: prevSeqStates,
    scopePrefix: childScope,
  });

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
    sequentialStates: innerRes.sequentialStates,
  };
}

/**
 * Deterministic logic circuit evaluator supporting both combinational and sequential logic:
 * - Evaluates acyclic combinational portions in topological order.
 * - Supports CLOCK oscillators, rising-edge-triggered DFF registers with async RST, MUX2, and Full ADDER.
 * - Evaluates nested CUSTOM sub-circuit functional blocks recursively with scoped sequential memory.
 * - Handles combinational feedback loops (e.g., SR latch, ring oscillator) via bounded relaxation.
 */
export function simulateCircuit(
  nodes: CircuitNode[],
  wires: CircuitWire[],
  previousNodeValues: Record<string, 0 | 1> = {},
  depth = 0,
  options: SimulationOptions = {},
): SimulationResult {
  const clockLevel: 0 | 1 = options.clockLevel === 1 ? 1 : 0;
  const scopePrefix = options.scopePrefix ?? '';
  const scopedKey = (nodeId: string) =>
    scopePrefix ? `${scopePrefix}/${nodeId}` : nodeId;

  const nodeMap = new Map<string, CircuitNode>();
  for (const node of nodes) {
    nodeMap.set(node.id, node);
  }

  const incomingWireByPort = new Map<string, Map<string, CircuitWire>>();
  for (const node of nodes) {
    incomingWireByPort.set(node.id, new Map());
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

  // Build combinational dependency graph (DFF breaks combinational feedback loops!)
  const outgoingEdges = new Map<string, string[]>();
  const baseInDegree = new Map<string, number>();
  for (const node of nodes) {
    outgoingEdges.set(node.id, []);
    baseInDegree.set(node.id, 0);
  }

  const uniqueDependencyPairs = new Set<string>();
  for (const [toNodeId, portMap] of incomingWireByPort.entries()) {
    const toNode = nodeMap.get(toNodeId);
    if (!toNode || toNode.type === 'DFF') continue;
    for (const wire of portMap.values()) {
      const edgeKey = `${wire.fromNodeId}->${toNodeId}`;
      if (!uniqueDependencyPairs.has(edgeKey)) {
        uniqueDependencyPairs.add(edgeKey);
        outgoingEdges.get(wire.fromNodeId)?.push(toNodeId);
        baseInDegree.set(toNodeId, (baseInDegree.get(toNodeId) ?? 0) + 1);
      }
    }
  }

  // Initialize sequential memory map from previous simulation
  const workingSeqStates: SequentialStateMap = {
    ...(options.previousSequentialStates ?? {}),
  };

  const dffNodes = nodes.filter((n) => n.type === 'DFF');
  for (const dff of dffNodes) {
    const key = scopedKey(dff.id);
    if (!workingSeqStates[key]) {
      workingSeqStates[key] = { q: 0, prevClk: 0 };
    }
  }

  const nodeValues: Record<string, 0 | 1> = {};
  const nodeOutputs: Record<string, Record<string, 0 | 1>> = {};
  let hasCycle = false;
  let oscillatingIds = new Set<string>();

  const runCombinationalPass = () => {
    const inDegree = new Map(baseInDegree);
    let innerHasCycle = false;

    for (const node of nodes) {
      if (node.type === 'INPUT') {
        const v: 0 | 1 = node.value === 1 ? 1 : 0;
        nodeValues[node.id] = v;
        nodeOutputs[node.id] = { out0: v };
      } else if (node.type === 'CLOCK') {
        nodeValues[node.id] = clockLevel;
        nodeOutputs[node.id] = { out0: clockLevel };
      } else if (node.type === 'DFF') {
        const mem: DffMemoryState = workingSeqStates[scopedKey(node.id)] ?? {
          q: 0,
          prevClk: 0,
        };
        const q = mem.q;
        const nq: 0 | 1 = q === 1 ? 0 : 1;
        nodeValues[node.id] = q;
        nodeOutputs[node.id] = { out0: q, out1: nq };
      } else {
        const v = nodeValues[node.id] ?? previousNodeValues[node.id] ?? 0;
        nodeValues[node.id] = v;
        if (!nodeOutputs[node.id]) {
          nodeOutputs[node.id] = {};
        }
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

    const evaluateNodeNow = (node: CircuitNode): 0 | 1 => {
      if (node.type === 'DFF') {
        const mem = workingSeqStates[scopedKey(node.id)] ?? { q: 0, prevClk: 0 };
        const nq: 0 | 1 = mem.q === 1 ? 0 : 1;
        nodeValues[node.id] = mem.q;
        nodeOutputs[node.id] = { out0: mem.q, out1: nq };
        return mem.q;
      }

      if (node.type === 'CLOCK') {
        nodeValues[node.id] = clockLevel;
        nodeOutputs[node.id] = { out0: clockLevel };
        return clockLevel;
      }

      const def = getNodeDefinition(node);
      const incomingRecord = getIncomingPortRecord(node);

      if (node.type === 'CUSTOM' && node.custom) {
        const connectedPorts = new Set(incomingWireByPort.get(node.id)?.keys() ?? []);
        const customRes = evaluateCustomBlockNode(
          node,
          incomingRecord,
          connectedPorts,
          depth,
          clockLevel,
          workingSeqStates,
          scopePrefix,
        );
        Object.assign(workingSeqStates, customRes.sequentialStates);
        if (customRes.hasCycle) innerHasCycle = true;
        nodeValues[node.id] = customRes.primaryValue;
        nodeOutputs[node.id] = customRes.outputs;
        return customRes.primaryValue;
      }

      if (node.type === 'ADDER') {
        const { sum, cout } = evaluateFullAdder(
          incomingRecord['in0'] ?? 0,
          incomingRecord['in1'] ?? 0,
          incomingRecord['in2'] ?? 0,
        );
        nodeValues[node.id] = sum;
        nodeOutputs[node.id] = { out0: sum, out1: cout };
        return sum;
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

    // 2. Remaining nodes belong to or depend on combinational cycles
    const cyclicOrDownstreamIds = nodes
      .filter((n) => !visited.has(n.id))
      .map((n) => n.id);

    hasCycle = innerHasCycle;
    oscillatingIds = new Set<string>();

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
  };

  // Phase A: Initial combinational propagation with current DFF state
  runCombinationalPass();

  // Phase B & C: Latch rising edges & async resets on DFFs (supports synchronous & ripple chains)
  if (dffNodes.length > 0) {
    for (let pass = 0; pass < MAX_SEQUENTIAL_RIPPLE_PASSES; pass++) {
      let anyDffOutputChanged = false;
      const updates: { key: string; nextState: DffMemoryState }[] = [];

      for (const dff of dffNodes) {
        const key = scopedKey(dff.id);
        const prev = workingSeqStates[key] ?? { q: 0, prevClk: 0 };
        const portMap = incomingWireByPort.get(dff.id);
        const readIn = (pid: string): 0 | 1 => {
          const w = portMap?.get(pid);
          if (!w) return 0;
          return (
            nodeOutputs[w.fromNodeId]?.[w.fromPortId] ??
            nodeValues[w.fromNodeId] ??
            0
          );
        };

        const d = readIn('in0');
        const clk = readIn('in1');
        const rst = readIn('in2');

        let nextQ: 0 | 1 = prev.q;
        if (rst === 1) {
          nextQ = 0;
        } else if (prev.prevClk === 0 && clk === 1) {
          nextQ = d;
        }

        if (nextQ !== prev.q) {
          anyDffOutputChanged = true;
        }
        updates.push({
          key,
          nextState: { q: nextQ, prevClk: clk },
        });
      }

      for (const u of updates) {
        workingSeqStates[u.key] = u.nextState;
      }

      if (!anyDffOutputChanged) {
        break;
      }

      // Re-propagate newly latched Q values to downstream combinational logic & ripple stages
      runCombinationalPass();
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
    sequentialStates: workingSeqStates,
    hasCycle,
    cycleNodeIds: Array.from(oscillatingIds),
  };
}
