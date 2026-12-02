export type GateType =
  | 'INPUT'
  | 'OUTPUT'
  | 'HEX7SEG'
  | 'AND'
  | 'OR'
  | 'NOT'
  | 'NAND'
  | 'NOR'
  | 'XOR'
  | 'XNOR'
  | 'CUSTOM';

export type PortDirection = 'in' | 'out';

export interface PortSpec {
  id: string;
  direction: PortDirection;
  label: string;
  /** Offset relative to node top-left (x, y) */
  dx: number;
  dy: number;
}

export interface GateDefinition {
  type: GateType;
  label: string;
  category: 'io' | 'basic' | 'derived';
  description: string;
  width: number;
  height: number;
  ports: PortSpec[];
}

export interface CustomPortMapping {
  portId: string;
  direction: PortDirection;
  label: string;
  targetNodeId: string;
  targetPortId: string;
  extraTargets?: { nodeId: string; portId: string }[];
}

export interface CustomBlockData {
  title: string;
  memo?: string;
  nodes: CircuitNode[];
  wires: CircuitWire[];
  inputs: CustomPortMapping[];
  outputs: CustomPortMapping[];
}

export interface CircuitNode {
  id: string;
  type: GateType;
  x: number;
  y: number;
  label?: string;
  /** User-toggled value for INPUT nodes */
  value?: 0 | 1;
  /** Internal sub-circuit definition for CUSTOM functional blocks */
  custom?: CustomBlockData;
}

export interface CircuitWire {
  id: string;
  fromNodeId: string;
  fromPortId: string;
  toNodeId: string;
  toPortId: string;
}

export type GroupColor = 'sky' | 'emerald' | 'amber' | 'violet';

export interface CircuitGroup {
  id: string;
  title: string;
  memo: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: GroupColor;
}

export interface CircuitState {
  nodes: CircuitNode[];
  wires: CircuitWire[];
  groups?: CircuitGroup[];
}

export interface CircuitDocument extends CircuitState {
  id: string;
  name: string;
  updatedAt: number;
}

export interface SimulationResult {
  nodeValues: Record<string, 0 | 1>;
  wireValues: Record<string, 0 | 1>;
  portValues: Record<string, Record<string, 0 | 1>>;
  hasCycle: boolean;
  cycleNodeIds: string[];
}

export interface ClipboardData {
  nodes: CircuitNode[];
  wires: CircuitWire[];
  groups?: CircuitGroup[];
  pasteCount: number;
}

export interface ViewportState {
  x: number;
  y: number;
  zoom: number;
}

export interface AppSettings {
  snapToGrid: boolean;
  animateSignals: boolean;
  showPortLabels: boolean;
}

export interface PortRef {
  nodeId: string;
  portId: string;
  direction: PortDirection;
}

export interface PendingConnection {
  anchorPort: PortRef;
  replacingWireId?: string;
}

export interface CircuitSnapshot {
  id: string;
  savedAt: number;
  nodeCount: number;
  wireCount: number;
  nodes: CircuitNode[];
  wires: CircuitWire[];
  groups?: CircuitGroup[];
}

export interface TrashedCircuit {
  circuit: CircuitDocument;
  deletedAt: number;
}

export type SaveStatus = 'saved' | 'saving' | 'error';

export interface StorageHealth {
  localStorageOk: boolean;
  backupOk: boolean;
  indexedDbOk: boolean;
  lastSavedAt: number | null;
  errorMessage?: string;
}
