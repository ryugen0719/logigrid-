import assert from 'node:assert/strict';
import test from 'node:test';
import type { ChallengeProgressMap, ChallengeProgressRecord } from '../types/challenge';
import { CHALLENGES } from './challenges';
import {
  getCampaignRank,
  getCourseDisplayTitle,
  getDefaultSelectedWorld,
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

test('getStageCode formats per-world 1-based stage codes across all 6 worlds', () => {
  const lv1 = CHALLENGES.filter((c) => c.level === 1);
  const lv2 = CHALLENGES.filter((c) => c.level === 2);
  const lv5 = CHALLENGES.filter((c) => c.level === 5);
  const lv6 = CHALLENGES.filter((c) => c.level === 6);
  assert.equal(getStageCode(lv1[0]), '1-1');
  assert.equal(getStageCode(lv1[lv1.length - 1]), `1-${lv1.length}`);
  assert.equal(getStageCode(lv2[0]), '2-1');
  assert.equal(getStageCode(lv2[2]), '2-3');
  assert.equal(getStageCode(lv5[0]), '5-1');
  assert.equal(getStageCode(lv6[lv6.length - 1]), `6-${lv6.length}`);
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

test('getDefaultSelectedWorld opens active in-progress world, next uncleared world, or World 1 on all clear', () => {
  assert.equal(getDefaultSelectedWorld({}), 1);

  const world1Cleared: ChallengeProgressMap = {};
  for (const ch of CHALLENGES.filter((c) => c.level === 1)) {
    world1Cleared[ch.id] = makeRecord(ch.id, 'cleared', 3, ch.parGates, 1000);
  }
  assert.equal(getDefaultSelectedWorld(world1Cleared), 2);

  const world5InProgress: ChallengeProgressMap = {
    ch_lv5_vending: makeRecord('ch_lv5_vending', 'in_progress', 0, null, 2000),
  };
  assert.equal(getDefaultSelectedWorld(world5InProgress), 5);

  const allCleared: ChallengeProgressMap = {};
  for (const ch of CHALLENGES) {
    allCleared[ch.id] = makeRecord(ch.id, 'cleared', 3, ch.parGates, 3000);
  }
  assert.equal(getDefaultSelectedWorld(allCleared), 1);

  assert.equal(getCourseDisplayTitle('Lv.1 基礎ゲート'), '基礎ゲート');
  assert.equal(getCourseDisplayTitle('Lv.6 暗号・制御・総合'), '暗号・制御・総合');
});

test('getCampaignRank and summarizeWorldProgress report accurate milestones and percentages across 36 stages', () => {
  assert.equal(getCampaignRank(0, 36).label, 'ビギナー設計士');
  assert.equal(getCampaignRank(1, 36).label, '見習い設計士');
  assert.equal(getCampaignRank(6, 36).label, 'ゲート職人');
  assert.equal(getCampaignRank(12, 36).label, '回路エンジニア');
  assert.equal(getCampaignRank(18, 36).label, 'システム設計士');
  assert.equal(getCampaignRank(24, 36).label, '回路マスター');
  assert.equal(getCampaignRank(30, 36).label, 'グランドマスター');
  assert.equal(getCampaignRank(36, 36).label, '論理アーキテクト');

  const lv5Items = CHALLENGES.filter((c) => c.level === 5);
  const partial: ChallengeProgressMap = {
    [lv5Items[0].id]: makeRecord(lv5Items[0].id, 'cleared', 3, 3, 1000),
    [lv5Items[1].id]: makeRecord(lv5Items[1].id, 'cleared', 2, 4, 1000),
  };
  const world5 = summarizeWorldProgress(5, partial);
  assert.equal(world5.total, 6);
  assert.equal(world5.cleared, 2);
  assert.equal(world5.earnedStars, 5);
  assert.equal(world5.maxStars, 18);
  assert.equal(world5.percent, 33);
});
