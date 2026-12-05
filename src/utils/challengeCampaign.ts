import type {
  ChallengeDefinition,
  ChallengeLevel,
  ChallengeProgressMap,
} from '../types/challenge';
import { CHALLENGES } from './challenges';

export interface CampaignRank {
  id: string;
  label: string;
  nextMilestone: number | null;
}

export interface WorldProgressSummary {
  level: ChallengeLevel;
  total: number;
  cleared: number;
  earnedStars: number;
  maxStars: number;
  percent: number;
}

/**
 * Formats a Nintendo/puzzle-style stage code like "1-1", "2-1", "4-6"
 * using the 1-based index within each World (ChallengeLevel).
 */
export function getStageCode(
  challenge: Pick<ChallengeDefinition, 'id' | 'level' | 'order'>,
  challenges: ReadonlyArray<ChallengeDefinition> = CHALLENGES,
): string {
  const sameWorld = challenges.filter((c) => c.level === challenge.level);
  const idx = sameWorld.findIndex((c) => c.id === challenge.id);
  const stageNumber = idx >= 0 ? idx + 1 : ((challenge.order - 1) % 6) + 1;
  return `${challenge.level}-${stageNumber}`;
}

/**
 * Picks the next recommended stage to play:
 * 1. First in-progress challenge (if the user left off mid-build),
 * 2. Otherwise the first un-cleared challenge in level/order sequence,
 * 3. Returns null when every challenge is cleared.
 */
export function getNextRecommendedChallenge(
  progressMap: ChallengeProgressMap,
  challenges: ReadonlyArray<ChallengeDefinition> = CHALLENGES,
): ChallengeDefinition | null {
  const inProgress = challenges.find(
    (ch) => progressMap[ch.id]?.status === 'in_progress',
  );
  if (inProgress) return inProgress;

  const firstUncleared = challenges.find(
    (ch) => progressMap[ch.id]?.status !== 'cleared',
  );
  return firstUncleared ?? null;
}

/**
 * Computes a motivating progression rank based on cleared challenges and earned stars.
 */
export function getCampaignRank(
  clearedCount: number,
  totalCount: number,
): CampaignRank {
  if (totalCount > 0 && clearedCount >= totalCount) {
    return { id: 'architect', label: '論理アーキテクト', nextMilestone: null };
  }
  if (clearedCount >= 18) {
    return { id: 'master', label: '回路マスター', nextMilestone: totalCount };
  }
  if (clearedCount >= 12) {
    return { id: 'engineer', label: '回路エンジニア', nextMilestone: 18 };
  }
  if (clearedCount >= 6) {
    return { id: 'builder', label: 'ゲート職人', nextMilestone: 12 };
  }
  if (clearedCount >= 1) {
    return { id: 'apprentice', label: '見習い設計士', nextMilestone: 6 };
  }
  return { id: 'novice', label: 'ビギナー設計士', nextMilestone: 1 };
}

/**
 * Summarizes clear and star progress for a single World (ChallengeLevel).
 */
export function summarizeWorldProgress(
  level: ChallengeLevel,
  progressMap: ChallengeProgressMap,
  challenges: ReadonlyArray<ChallengeDefinition> = CHALLENGES,
): WorldProgressSummary {
  const items = challenges.filter((c) => c.level === level);
  let cleared = 0;
  let earnedStars = 0;
  for (const ch of items) {
    const rec = progressMap[ch.id];
    if (rec?.status === 'cleared') cleared += 1;
    earnedStars += rec?.bestStars ?? 0;
  }
  const total = items.length;
  const maxStars = total * 3;
  const percent = total > 0 ? Math.round((cleared / total) * 100) : 0;
  return { level, total, cleared, earnedStars, maxStars, percent };
}
