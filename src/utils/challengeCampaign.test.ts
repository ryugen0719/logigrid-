import assert from 'node:assert/strict';
import test from 'node:test';
import type { ChallengeProgressMap, ChallengeProgressRecord } from '../types/challenge';
import { CHALLENGES } from './challenges';
import {
  getCampaignRank,
  getNextRecommendedChallenge,
  getStageCode,
  summarizeWorldProgress,
} from './challengeCampaign';

function makeRecord(
  challengeId: string,
  status: ChallengeProgressRecord['status'],
  bestStars: ChallengeProgressRecord['bestStars'],
  bestGateCount: number | null,
  updatedAt = 1000,
): ChallengeProgressRecord {
  return {
    challengeId,
    status,
    bestStars,
    bestGateCount,
    hintsRevealed: 0,
    draftNodes: [],
    draftWires: [],
    clearedAt: status === 'cleared' ? updatedAt : null,
    updatedAt,
  };
}

test('getStageCode formats per-world 1-based stage codes across all worlds', () => {
  const lv1 = CHALLENGES.filter((c) => c.level === 1);
  const lv2 = CHALLENGES.filter((c) => c.level === 2);
  const lv4 = CHALLENGES.filter((c) => c.level === 4);
  assert.equal(getStageCode(lv1[0]), '1-1');
  assert.equal(getStageCode(lv1[lv1.length - 1]), `1-${lv1.length}`);
  assert.equal(getStageCode(lv2[0]), '2-1');
  assert.equal(getStageCode(lv2[2]), '2-3');
  assert.equal(getStageCode(lv4[lv4.length - 1]), `4-${lv4.length}`);
});

test('getNextRecommendedChallenge prioritizes in-progress stages, then first uncleared, then null', () => {
  const empty: ChallengeProgressMap = {};
  assert.equal(getNextRecommendedChallenge(empty)?.id, CHALLENGES[0].id);

  const withFirstCleared: ChallengeProgressMap = {
    [CHALLENGES[0].id]: makeRecord(CHALLENGES[0].id, 'cleared', 3, 1, 1000),
  };
  assert.equal(getNextRecommendedChallenge(withFirstCleared)?.id, CHALLENGES[1].id);

  const withLaterInProgress: ChallengeProgressMap = {
    ...withFirstCleared,
    [CHALLENGES[4].id]: makeRecord(CHALLENGES[4].id, 'in_progress', 0, null, 2000),
  };
  assert.equal(getNextRecommendedChallenge(withLaterInProgress)?.id, CHALLENGES[4].id);

  const allCleared: ChallengeProgressMap = {};
  for (const ch of CHALLENGES) {
    allCleared[ch.id] = makeRecord(ch.id, 'cleared', 3, ch.parGates, 3000);
  }
  assert.equal(getNextRecommendedChallenge(allCleared), null);
});

test('getCampaignRank and summarizeWorldProgress report accurate milestones and percentages', () => {
  assert.equal(getCampaignRank(0, 24).label, 'ビギナー設計士');
  assert.equal(getCampaignRank(1, 24).label, '見習い設計士');
  assert.equal(getCampaignRank(6, 24).label, 'ゲート職人');
  assert.equal(getCampaignRank(12, 24).label, '回路エンジニア');
  assert.equal(getCampaignRank(18, 24).label, '回路マスター');
  assert.equal(getCampaignRank(24, 24).label, '論理アーキテクト');

  const lv1Items = CHALLENGES.filter((c) => c.level === 1);
  const partial: ChallengeProgressMap = {
    [lv1Items[0].id]: makeRecord(lv1Items[0].id, 'cleared', 3, 1, 1000),
    [lv1Items[1].id]: makeRecord(lv1Items[1].id, 'cleared', 2, 2, 1000),
  };
  const world1 = summarizeWorldProgress(1, partial);
  assert.equal(world1.total, 6);
  assert.equal(world1.cleared, 2);
  assert.equal(world1.earnedStars, 5);
  assert.equal(world1.maxStars, 18);
  assert.equal(world1.percent, 33);
});
