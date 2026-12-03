import type {
  ChallengeProgressMap,
  ChallengeProgressRecord,
  ChallengeStatus,
} from '../types/challenge';
import { getChallengeById, ensureChallengeFixedPins } from './challenges';
import { sanitizeCircuitState } from './circuitOps';
import type { StorageLike } from './storage';

export const CHALLENGE_PROGRESS_STORAGE_KEY = 'logigrid.challenges.progress.v1';
export const HOME_CHALLENGES_COLLAPSED_KEY = 'logigrid.home.challengesCollapsed';

function getBrowserStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function sanitizeChallengeProgressRecord(
  raw: unknown,
): ChallengeProgressRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const challengeId =
    typeof obj.challengeId === 'string' ? obj.challengeId.trim() : '';
  const challenge = getChallengeById(challengeId);
  if (!challenge) return null;

  const status: ChallengeStatus =
    obj.status === 'cleared'
      ? 'cleared'
      : obj.status === 'in_progress'
        ? 'in_progress'
        : 'untouched';

  const rawStars = typeof obj.bestStars === 'number' ? Math.round(obj.bestStars) : 0;
  const bestStars = Math.max(0, Math.min(3, rawStars)) as 0 | 1 | 2 | 3;

  const bestGateCount =
    typeof obj.bestGateCount === 'number' &&
    Number.isFinite(obj.bestGateCount) &&
    obj.bestGateCount >= 0
      ? Math.min(600, Math.round(obj.bestGateCount))
      : null;

  const rawHints =
    typeof obj.hintsRevealed === 'number' ? Math.round(obj.hintsRevealed) : 0;
  const hintsRevealed = Math.max(0, Math.min(2, rawHints)) as 0 | 1 | 2;

  const sanitizedDraft = sanitizeCircuitState(obj.draftNodes, obj.draftWires);
  const ensured = ensureChallengeFixedPins(
    challenge,
    sanitizedDraft ? sanitizedDraft.state.nodes.slice(0, 250) : [],
    sanitizedDraft ? sanitizedDraft.state.wires.slice(0, 600) : [],
  );

  const clearedAt =
    typeof obj.clearedAt === 'number' &&
    Number.isFinite(obj.clearedAt) &&
    obj.clearedAt >= 0
      ? obj.clearedAt
      : null;

  const updatedAt =
    typeof obj.updatedAt === 'number' &&
    Number.isFinite(obj.updatedAt) &&
    obj.updatedAt >= 0
      ? obj.updatedAt
      : Date.now();

  return {
    challengeId: challenge.id,
    status,
    bestStars,
    bestGateCount,
    hintsRevealed,
    draftNodes: ensured.nodes,
    draftWires: ensured.wires,
    clearedAt,
    updatedAt,
  };
}

export function loadChallengeProgress(
  storage: StorageLike | null = getBrowserStorage(),
): ChallengeProgressMap {
  if (!storage) return {};
  try {
    const raw = storage.getItem(CHALLENGE_PROGRESS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const map: ChallengeProgressMap = {};
    for (const [key, val] of Object.entries(parsed)) {
      const candidate =
        val && typeof val === 'object'
          ? { ...(val as Record<string, unknown>), challengeId: (val as Record<string, unknown>).challengeId ?? key }
          : val;
      const clean = sanitizeChallengeProgressRecord(candidate);
      if (clean) {
        map[clean.challengeId] = clean;
      }
    }
    return map;
  } catch {
    return {};
  }
}

export function saveChallengeProgress(
  progressMap: ChallengeProgressMap,
  storage: StorageLike | null = getBrowserStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(CHALLENGE_PROGRESS_STORAGE_KEY, JSON.stringify(progressMap));
    return true;
  } catch {
    return false;
  }
}

/**
 * Deterministic fingerprint excluding volatile `updatedAt`, preventing redundant Firestore writes.
 */
export function computeChallengeProgressFingerprint(
  record: ChallengeProgressRecord,
): string {
  return JSON.stringify({
    challengeId: record.challengeId,
    status: record.status,
    bestStars: record.bestStars,
    bestGateCount: record.bestGateCount,
    hintsRevealed: record.hintsRevealed,
    clearedAt: record.clearedAt,
    draftNodes: record.draftNodes.map((n) => ({
      id: n.id,
      type: n.type,
      x: n.x,
      y: n.y,
      value: n.value ?? 0,
      label: n.label ?? '',
    })),
    draftWires: record.draftWires.map((w) => ({
      id: w.id,
      fromNodeId: w.fromNodeId,
      fromPortId: w.fromPortId,
      toNodeId: w.toNodeId,
      toPortId: w.toPortId,
    })),
  });
}
