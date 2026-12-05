import type { CircuitNode, CircuitWire, GateType } from './circuit';

export type ChallengeLevel = 1 | 2 | 3 | 4 | 5 | 6;

export interface ChallengeLevelMeta {
  level: ChallengeLevel;
  label: string;
  shortLabel: string;
  description: string;
}

export interface ChallengePinSpec {
  id: string;
  label: string;
  x: number;
  y: number;
}

export interface ChallengeDefinition {
  /** Firestore-safe ID matching ^[a-zA-Z0-9_-]+$ */
  id: string;
  /** Clean URL slug for /challenge/<slug> */
  slug: string;
  level: ChallengeLevel;
  order: number;
  title: string;
  /** Short computer-science / digital-logic concept label (e.g. 'ド・モルガンの法則') */
  concept: string;
  summary: string;
  mission: string;
  inputs: ChallengePinSpec[];
  outputs: ChallengePinSpec[];
  expectedOutputs: (inputValues: Record<string, 0 | 1>) => Record<string, 0 | 1>;
  /** When set, only these logic gates (plus REROUTE) can be placed */
  allowedGates?: GateType[];
  /** Logic gates explicitly disallowed for this challenge */
  forbiddenGates?: GateType[];
  /** Target gate count for 3 stars (excludes fixed I/O and REROUTE) */
  parGates: number;
  /** Good gate count threshold for 2 stars */
  goodGates: number;
  /** Two-stage progressive hints: [Hint 1: concept nudge, Hint 2: concrete recipe] */
  hints: [string, string];
  /** Concise educational explanation unlocked after clearing the challenge */
  explanation: string;
}

export type ChallengeStatus = 'untouched' | 'in_progress' | 'cleared';

export interface ChallengeProgressRecord {
  challengeId: string;
  status: ChallengeStatus;
  bestStars: 0 | 1 | 2 | 3;
  bestGateCount: number | null;
  hintsRevealed: 0 | 1 | 2;
  draftNodes: CircuitNode[];
  draftWires: CircuitWire[];
  clearedAt: number | null;
  updatedAt: number;
}

export type ChallengeProgressMap = Record<string, ChallengeProgressRecord>;

export interface ChallengeTruthRowResult {
  inputs: Record<string, 0 | 1>;
  expected: Record<string, 0 | 1>;
  actual: Record<string, 0 | 1>;
  passed: boolean;
  hasCycle: boolean;
}

export interface ChallengeGradeResult {
  passed: boolean;
  stars: 0 | 1 | 2 | 3;
  gateCount: number;
  parGates: number;
  rows: ChallengeTruthRowResult[];
  passedCount: number;
  totalCount: number;
  violationGates: GateType[];
  missingFixedPins: string[];
  unconnectedOutputs: string[];
  hasCycle: boolean;
  summaryMessage: string;
  starExplanation: string;
}
