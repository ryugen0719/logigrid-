import type React from 'react';
import { useId, useMemo, useState } from 'react';
import { Check, ChevronDown, Play, Star, Trophy } from 'lucide-react';
import type {
  ChallengeDefinition,
  ChallengeLevel,
  ChallengeProgressMap,
} from '../types/challenge';
import type { ThemeMode } from '../types/circuit';
import {
  getCampaignRank,
  getNextRecommendedChallenge,
  getStageCode,
  summarizeWorldProgress,
} from '../utils/challengeCampaign';
import {
  CHALLENGE_LEVELS,
  CHALLENGES,
  getChallengeRestrictionLabel,
  summarizeChallengeProgress,
} from '../utils/challenges';
import { HOME_CHALLENGES_COLLAPSED_KEY } from '../utils/challengeStorage';
import { getChallengePath, isPlainLeftClick } from '../utils/routes';
import { CANVAS_THEMES } from '../utils/theme';

interface HomeChallengesSectionProps {
  progressMap: ChallengeProgressMap;
  searchQuery: string;
  theme: ThemeMode;
  launchingTarget: string | null;
  embeddedInTab?: boolean;
  onOpenChallenge: (challengeId: string, originEl?: HTMLElement | null) => void;
}

const WORLD_ACCENTS: Record<
  ChallengeLevel,
  {
    badgeBg: string;
    barBg: string;
    coreFill: string;
    coreFillDark: string;
    worldCode: string;
  }
> = {
  1: {
    badgeBg: 'bg-[#3976D8]',
    barBg: 'bg-[#3976D8]',
    coreFill: '#3976D8',
    coreFillDark: '#4D88E6',
    worldCode: 'W1',
  },
  2: {
    badgeBg: 'bg-violet-500',
    barBg: 'bg-violet-500',
    coreFill: '#8B5CF6',
    coreFillDark: '#9A72FA',
    worldCode: 'W2',
  },
  3: {
    badgeBg: 'bg-amber-500',
    barBg: 'bg-amber-500',
    coreFill: '#F06445',
    coreFillDark: '#F27457',
    worldCode: 'W3',
  },
  4: {
    badgeBg: 'bg-rose-500',
    barBg: 'bg-rose-500',
    coreFill: '#E45D91',
    coreFillDark: '#EA709F',
    worldCode: 'W4',
  },
};

/**
 * Architectural 16:10 schematic preview for a game stage card:
 * dot-grid blueprint canvas with World-coded mystery/cleared logic core,
 * smooth Bezier signal paths, and crisp port terminals.
 */
function ChallengeMiniSchematic({
  challenge,
  cleared,
  theme,
}: {
  challenge: ChallengeDefinition;
  cleared: boolean;
  theme: ThemeMode;
}) {
  const patternId = useId().replace(/:/g, '');
  const palette = CANVAS_THEMES[theme];
  const inCat = palette.categoryColors.input;
  const outCat = palette.categoryColors.output;
  const worldAccent = WORLD_ACCENTS[challenge.level];
  const coreColor = cleared
    ? '#22A86B'
    : theme === 'dark'
      ? worldAccent.coreFillDark
      : worldAccent.coreFill;
  const wireStroke = cleared ? palette.signalHigh : palette.minimap.wireLow;

  const inCount = challenge.inputs.length;
  const outCount = challenge.outputs.length;

  const pinYs = (count: number): number[] => {
    if (count === 1) return [112.5];
    if (count === 2) return [76, 149];
    if (count === 3) return [56, 112.5, 169];
    return [46, 90.5, 134.5, 179];
  };

  const inYs = pinYs(inCount);
  const outYs = pinYs(outCount);

  return (
    <svg
      viewBox="0 0 360 225"
      preserveAspectRatio="xMidYMid meet"
      className="w-full h-full block"
      aria-hidden="true"
    >
      <defs>
        <pattern
          id={`ch-grid-${patternId}`}
          width={20}
          height={20}
          patternUnits="userSpaceOnUse"
        >
          <circle cx={10} cy={10} r={0.85} fill="var(--grid-dot)" opacity={0.62} />
        </pattern>
      </defs>

      <rect x={0} y={0} width={360} height={225} fill={`url(#ch-grid-${patternId})`} />

      {/* Input wires + terminals into center logic core */}
      {challenge.inputs.map((pin, idx) => {
        const y = inYs[idx] ?? 112.5;
        const targetY = 112.5 + (y - 112.5) * 0.46;
        return (
          <g key={pin.id}>
            <path
              d={`M 90 ${y} C 118 ${y}, 118 ${targetY}, 139 ${targetY}`}
              fill="none"
              stroke={wireStroke}
              strokeWidth={cleared ? 2.2 : 1.85}
              strokeOpacity={cleared ? 0.92 : 0.72}
              strokeLinecap="round"
            />
            <rect
              x={38}
              y={y - 13}
              width={52}
              height={26}
              rx={6.5}
              fill={inCat.minimapNode}
            />
            <circle
              cx={90}
              cy={y}
              r={3}
              fill={cleared ? palette.signalHigh : '#FFFFFF'}
              stroke={inCat.minimapNode}
              strokeWidth={1.4}
            />
            <circle
              cx={140}
              cy={targetY}
              r={3}
              fill={cleared ? palette.signalHigh : '#FFFFFF'}
              stroke={coreColor}
              strokeWidth={1.4}
            />
            <text
              x={63}
              y={y + 4}
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize={11}
              fontFamily="var(--font-mono)"
              fontWeight={600}
            >
              {pin.label}
            </text>
          </g>
        );
      })}

      {/* Output wires + terminals out of center logic core */}
      {challenge.outputs.map((pin, idx) => {
        const y = outYs[idx] ?? 112.5;
        const sourceY = 112.5 + (y - 112.5) * 0.46;
        return (
          <g key={pin.id}>
            <path
              d={`M 221 ${sourceY} C 242 ${sourceY}, 242 ${y}, 270 ${y}`}
              fill="none"
              stroke={wireStroke}
              strokeWidth={cleared ? 2.2 : 1.85}
              strokeOpacity={cleared ? 0.92 : 0.72}
              strokeLinecap="round"
            />
            <rect
              x={270}
              y={y - 13}
              width={52}
              height={26}
              rx={6.5}
              fill={outCat.minimapNode}
            />
            <circle
              cx={220}
              cy={sourceY}
              r={3}
              fill={cleared ? palette.signalHigh : '#FFFFFF'}
              stroke={coreColor}
              strokeWidth={1.4}
            />
            <circle
              cx={270}
              cy={y}
              r={3}
              fill={cleared ? palette.signalHigh : '#FFFFFF'}
              stroke={outCat.minimapNode}
              strokeWidth={1.4}
            />
            <text
              x={297}
              y={y + 4}
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize={11}
              fontFamily="var(--font-mono)"
              fontWeight={600}
            >
              {pin.label}
            </text>
          </g>
        );
      })}

      {/* Center World-coded mystery / cleared logic core */}
      <rect
        x={140}
        y={68.5}
        width={80}
        height={88}
        rx={13}
        fill={coreColor}
      />
      {cleared ? (
        <path
          d="M 168 108 L 177 117 L 194 98"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <text
          x={180}
          y={116}
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize={24}
          fontFamily="var(--font-mono)"
          fontWeight={700}
        >
          ?
        </text>
      )}
      <text
        x={180}
        y={139}
        textAnchor="middle"
        fill="rgba(255,255,255,0.84)"
        fontSize={10}
        fontFamily="var(--font-mono)"
        fontWeight={600}
      >
        {cleared ? 'CLEAR' : `STAGE ${getStageCode(challenge)}`}
      </text>
    </svg>
  );
}

export function HomeChallengesSection({
  progressMap,
  searchQuery,
  theme,
  launchingTarget,
  embeddedInTab = false,
  onOpenChallenge,
}: HomeChallengesSectionProps) {
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(HOME_CHALLENGES_COLLAPSED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [selectedLevel, setSelectedLevel] = useState<ChallengeLevel | 'all'>('all');
  const [unsolvedOnly, setUnsolvedOnly] = useState(false);

  const toggleCollapsed = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(
          HOME_CHALLENGES_COLLAPSED_KEY,
          next ? '1' : '0',
        );
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const summary = useMemo(
    () => summarizeChallengeProgress(progressMap),
    [progressMap],
  );
  const rank = useMemo(
    () => getCampaignRank(summary.clearedCount, summary.totalCount),
    [summary.clearedCount, summary.totalCount],
  );
  const nextChallenge = useMemo(
    () => getNextRecommendedChallenge(progressMap),
    [progressMap],
  );
  const overallPercent =
    summary.totalCount > 0
      ? Math.round((summary.clearedCount / summary.totalCount) * 100)
      : 0;

  const searchFiltered = useMemo(() => {
    if (!normalizedQuery) return CHALLENGES;
    return CHALLENGES.filter((ch) => {
      const levelMeta = CHALLENGE_LEVELS.find((l) => l.level === ch.level);
      const restriction = getChallengeRestrictionLabel(ch);
      const stageCode = getStageCode(ch);
      const hay = `${ch.title} ${ch.concept} ${ch.summary} ${ch.mission} ${ch.explanation} ${levelMeta?.label ?? ''} ${restriction} ${stageCode}`.toLowerCase();
      return hay.includes(normalizedQuery);
    });
  }, [normalizedQuery]);

  const visibleChallenges = useMemo(() => {
    const byLevel =
      normalizedQuery.length > 0 || selectedLevel === 'all'
        ? searchFiltered
        : searchFiltered.filter((ch) => ch.level === selectedLevel);
    if (!unsolvedOnly) return byLevel;
    return byLevel.filter((ch) => progressMap[ch.id]?.status !== 'cleared');
  }, [searchFiltered, normalizedQuery, selectedLevel, unsolvedOnly, progressMap]);

  const activeLevelMeta = useMemo(
    () =>
      normalizedQuery.length > 0 || selectedLevel === 'all'
        ? null
        : CHALLENGE_LEVELS.find((lv) => lv.level === selectedLevel) ?? null,
    [normalizedQuery, selectedLevel],
  );

  const showWorldChapters =
    normalizedQuery.length === 0 && selectedLevel === 'all' && visibleChallenges.length > 0;

  if (!embeddedInTab && normalizedQuery.length > 0 && searchFiltered.length === 0) {
    return null;
  }

  const isExpanded = embeddedInTab || normalizedQuery.length > 0 || !isCollapsed;

  const renderChallengeCard = (ch: ChallengeDefinition) => {
    const record = progressMap[ch.id];
    const isCleared = record?.status === 'cleared';
    const isInProgress = record?.status === 'in_progress';
    const isNextTarget = nextChallenge?.id === ch.id;
    const bestStars = record?.bestStars ?? 0;
    const restrictionLabel = getChallengeRestrictionLabel(ch);
    const href = getChallengePath(ch.slug);
    const isLaunching = launchingTarget === ch.id;
    const stageCode = getStageCode(ch);
    const worldAccent = WORLD_ACCENTS[ch.level];

    return (
      <article
        key={ch.id}
        data-home-interactive="true"
        data-testid={`home-challenge-card-${ch.id}`}
        data-next-stage={isNextTarget ? 'true' : undefined}
        className={`group relative flex flex-col ${
          isLaunching ? 'animate-card-launch' : ''
        }`}
      >
        {/* Canva-inspired recessed matte gallery tray with subtle game-state tint */}
        <div
          className={`relative aspect-[16/10] w-full rounded-2xl transition-all duration-200 ${
            isNextTarget
              ? 'bg-[#E5EEF9] dark:bg-[#17243A] ring-2 ring-[#3976D8]/55 dark:ring-[#5790EA]/60 group-hover:bg-[#DCE8F8] dark:group-hover:bg-[#1B2B45]'
              : isCleared
                ? 'bg-[#E8F3EE] dark:bg-[#142320] dark:ring-1 dark:ring-inset dark:ring-emerald-400/15 group-hover:bg-[#DFEFE8] dark:group-hover:bg-[#172B27]'
                : 'bg-[#ECF0F6] dark:bg-[#141B29] dark:ring-1 dark:ring-inset dark:ring-white/[0.05] group-hover:bg-[#E4EAF3] dark:group-hover:bg-[#101622]'
          }`}
        >
          {/* Elevated 16:10 blueprint preview sheet */}
          <div
            className={`absolute inset-3.5 sm:inset-4 rounded-[10px] overflow-hidden bg-white dark:bg-[#222D40] shadow-[0_2px_8px_rgba(15,23,42,0.06),0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.38)] ring-1 transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-0.5 group-hover:scale-[1.02] group-hover:shadow-[0_8px_20px_rgba(15,23,42,0.10)] dark:group-hover:shadow-[0_10px_24px_rgba(0,0,0,0.48)] will-change-transform ${
              isCleared
                ? 'ring-emerald-500/35 dark:ring-emerald-400/35'
                : isNextTarget
                  ? 'ring-[#3976D8]/30 dark:ring-[#5790EA]/40'
                  : 'ring-slate-900/[0.05] dark:ring-white/[0.08]'
            }`}
          >
            <ChallengeMiniSchematic
              challenge={ch}
              cleared={isCleared}
              theme={theme}
            />
          </div>

          {/* Top-left floating stage code badge (1-1 / NEXT / CLEAR) */}
          <div className="pointer-events-none absolute top-2.5 left-2.5 z-20">
            {isNextTarget ? (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#3976D8] text-white shadow-[0_2px_8px_rgba(57,118,216,0.35)] text-[11px] font-mono-tabular font-semibold tracking-tight">
                <span>{stageCode}</span>
                <span className="text-[10px] font-sans font-bold tracking-wider opacity-95">
                  {isInProgress ? 'つづき' : 'NEXT'}
                </span>
              </div>
            ) : isCleared ? (
              <div className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-white/95 dark:bg-[#1E2E2B]/95 backdrop-blur-sm shadow-[0_2px_8px_rgba(15,23,42,0.09)] dark:shadow-[0_4px_12px_rgba(0,0,0,0.4)] ring-1 ring-emerald-500/30 text-[11px] font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-300">
                <Check className="w-3 h-3 shrink-0" strokeWidth={2.8} />
                <span>{stageCode}</span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-xl bg-white/92 dark:bg-[#232F44]/92 backdrop-blur-sm shadow-[0_2px_6px_rgba(15,23,42,0.07)] dark:shadow-[0_3px_10px_rgba(0,0,0,0.36)] ring-1 ring-slate-900/[0.07] dark:ring-white/[0.10] text-[11px] font-mono-tabular font-semibold text-[var(--text-secondary)]">
                <span className={`w-1.5 h-1.5 rounded-full ${worldAccent.badgeBg}`} />
                <span>{stageCode}</span>
              </div>
            )}
          </div>

          {/* Top-right floating 3-star progress capsule (always visible for instant stage-select scan) */}
          <div
            aria-label={`獲得星数 ${bestStars} / 3`}
            className="pointer-events-none absolute top-2.5 right-2.5 z-20"
          >
            <div className="inline-flex items-center gap-0.5 px-2 py-1 rounded-xl bg-white/95 dark:bg-[#232F44]/95 backdrop-blur-sm shadow-[0_2px_8px_rgba(15,23,42,0.08)] dark:shadow-[0_4px_12px_rgba(0,0,0,0.40)] ring-1 ring-slate-900/[0.07] dark:ring-white/[0.11]">
              {[1, 2, 3].map((idx) => (
                <Star
                  key={idx}
                  className={`w-3.5 h-3.5 transition-colors ${
                    idx <= bestStars
                      ? 'text-amber-500 fill-current'
                      : 'text-[var(--text-muted)] opacity-28'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Bottom-right tactile hover Play chip */}
          <div className="pointer-events-none absolute bottom-2.5 right-2.5 z-20 opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:translate-y-0 transition-all duration-150">
            <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#253047]/92 dark:bg-white/95 text-white dark:text-[#171D2B] shadow-[0_4px_12px_rgba(15,23,42,0.22)] text-[11px] font-semibold">
              <Play className="w-2.5 h-2.5 fill-current" />
              <span>{isCleared ? '再挑戦' : isInProgress ? 'つづき' : '挑戦'}</span>
            </div>
          </div>
        </div>

        {/* Clean borderless caption matching the rest of HomeScreen */}
        <div className="pt-2.5 px-0.5 flex flex-col gap-1">
          <h3 className="text-[14.5px] font-semibold tracking-[-0.015em] text-[var(--text-primary)] group-hover:text-[var(--brand-primary)] transition-colors truncate leading-snug">
            <a
              href={href}
              data-testid={`home-challenge-link-${ch.id}`}
              onClick={(e: React.MouseEvent<HTMLAnchorElement>) => {
                if (!isPlainLeftClick(e)) return;
                e.preventDefault();
                onOpenChallenge(ch.id, e.currentTarget.closest('article'));
              }}
              className="text-inherit no-underline focus-visible:outline-none after:content-[''] after:absolute after:inset-0 after:z-0"
            >
              {ch.title}
            </a>
          </h3>

          <div className="flex items-center gap-1.5 text-[12px] text-[var(--text-muted)] truncate">
            {isCleared ? (
              <span
                className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white shrink-0"
                aria-hidden="true"
              >
                <Check className="w-2.5 h-2.5" strokeWidth={3} />
              </span>
            ) : (
              <span
                className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-mono-tabular font-bold text-white shrink-0 ${worldAccent.badgeBg}`}
                aria-hidden="true"
              >
                {ch.level}
              </span>
            )}

            <span className="truncate">
              {isCleared ? (
                <span className="text-[var(--success-text)] font-medium">
                  クリア
                  {record?.bestGateCount !== null &&
                  record?.bestGateCount !== undefined
                    ? ` · 最少 ${record.bestGateCount}G`
                    : ''}
                </span>
              ) : isInProgress ? (
                <span className="text-[var(--signal-high-text)] font-medium">
                  作成中 · 目標 {ch.parGates}G
                </span>
              ) : (
                <span className="font-mono-tabular">目標 {ch.parGates}ゲート</span>
              )}
              {restrictionLabel !== '制限なし' && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span>{restrictionLabel}</span>
                </>
              )}
            </span>
          </div>

          <p className="text-[12px] text-[var(--text-secondary)] truncate">
            {ch.summary}
          </p>
        </div>
      </article>
    );
  };

  return (
    <section
      aria-labelledby={embeddedInTab ? undefined : 'home-challenges-heading'}
      className="space-y-5"
    >
      {/* Header or Game Campaign Progress + Next Stage Hero Strip */}
      {!embeddedInTab ? (
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <button
            type="button"
            data-home-interactive="true"
            data-testid="home-challenges-toggle"
            aria-expanded={isExpanded}
            aria-controls="home-challenges-panel"
            onClick={toggleCollapsed}
            className="group/toggle inline-flex items-center gap-1.5 py-1 pr-2 -ml-1 pl-1 rounded-md hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
          >
            <ChevronDown
              className={`w-3.5 h-3.5 text-[var(--text-muted)] group-hover/toggle:text-[var(--text-primary)] transition-transform duration-200 ${
                isExpanded ? 'rotate-0' : '-rotate-90'
              }`}
            />
            <h2
              id="home-challenges-heading"
              className="text-xs font-semibold text-[var(--text-secondary)] group-hover/toggle:text-[var(--text-primary)] transition-colors"
            >
              クイズ・課題
            </h2>
            <span className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
              {searchFiltered.length}
            </span>
          </button>

          <div
            data-home-interactive="true"
            data-testid="home-challenges-summary"
            className="inline-flex items-center gap-2 text-[12px] font-mono-tabular text-[var(--text-muted)] cursor-default"
          >
            <span>
              クリア {summary.clearedCount}/{summary.totalCount}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
              <Star className="w-3.5 h-3.5 text-amber-500 fill-current" />
              <span>
                {summary.earnedStars}/{summary.maxStars}
              </span>
            </span>
          </div>
        </div>
      ) : (
        <div
          data-home-interactive="true"
          data-testid="challenges-campaign-banner"
          className="rounded-2xl bg-[#ECF0F6] dark:bg-[#141B29] dark:ring-1 dark:ring-inset dark:ring-white/[0.05] p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          {/* Left: Rank + Progress Track */}
          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="inline-flex h-8 w-8 rounded-xl bg-white dark:bg-[#222D40] shadow-[0_1px_4px_rgba(15,23,42,0.06)] ring-1 ring-slate-900/[0.06] dark:ring-white/[0.08] items-center justify-center text-amber-500 shrink-0">
                  <Trophy className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-semibold tracking-[-0.015em] text-[var(--text-primary)] truncate">
                      {rank.label}
                    </span>
                    <span className="text-[11.5px] font-mono-tabular text-[var(--text-muted)]">
                      {overallPercent}%
                    </span>
                  </div>
                  <div
                    data-testid="home-challenges-summary"
                    className="flex items-center gap-2 text-[12px] font-mono-tabular text-[var(--text-secondary)]"
                  >
                    <span>
                      CLEAR {summary.clearedCount}/{summary.totalCount}
                    </span>
                    <span aria-hidden="true" className="text-[var(--text-muted)]">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Star className="w-3.5 h-3.5 text-amber-500 fill-current" />
                      <span>
                        {summary.earnedStars}/{summary.maxStars}
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Sleek Campaign Progress Bar */}
            <div
              className="h-2 w-full max-w-md rounded-full bg-slate-900/[0.08] dark:bg-white/[0.08] overflow-hidden"
              role="progressbar"
              aria-valuenow={summary.clearedCount}
              aria-valuemin={0}
              aria-valuemax={summary.totalCount}
              aria-label="課題クリア進捗"
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#3976D8] to-emerald-500 transition-[width] duration-300"
                style={{
                  width: `${Math.max(summary.clearedCount > 0 ? 4 : 0, overallPercent)}%`,
                }}
              />
            </div>
          </div>

          {/* Right: 1-Click Next Stage Card */}
          {nextChallenge ? (
            <button
              type="button"
              data-testid="challenge-continue-btn"
              onClick={(e) => onOpenChallenge(nextChallenge.id, e.currentTarget)}
              className="group/cta rounded-xl bg-white dark:bg-[#222D40] shadow-[0_2px_10px_rgba(15,23,42,0.07)] dark:shadow-[0_4px_14px_rgba(0,0,0,0.36)] ring-1 ring-slate-900/[0.07] dark:ring-white/[0.10] hover:ring-[#3976D8]/50 dark:hover:ring-[#5790EA]/55 px-3.5 py-2.5 flex items-center justify-between gap-4 text-left transition-all duration-150 cursor-pointer shrink-0 md:min-w-[290px]"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-mono-tabular font-semibold text-[#3976D8] dark:text-[#7BB0FF]">
                  <span>
                    {progressMap[nextChallenge.id]?.status === 'in_progress'
                      ? 'CONTINUE'
                      : 'NEXT STAGE'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{getStageCode(nextChallenge)}</span>
                </div>
                <div className="text-[13.5px] font-semibold text-[var(--text-primary)] truncate mt-0.5">
                  {nextChallenge.title}
                </div>
              </div>
              <span className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-[var(--btn-primary-bg)] group-hover/cta:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-text)] text-[12px] font-semibold whitespace-nowrap shrink-0 transition-colors">
                <Play className="w-3 h-3 fill-current" />
                <span>
                  {progressMap[nextChallenge.id]?.status === 'in_progress'
                    ? 'つづき'
                    : '挑戦'}
                </span>
              </span>
            </button>
          ) : (
            <div className="rounded-xl bg-white dark:bg-[#222D40] ring-1 ring-emerald-500/35 px-4 py-2.5 flex items-center gap-2.5 shrink-0">
              <span className="inline-flex h-7 w-7 rounded-full bg-emerald-500 text-white items-center justify-center">
                <Check className="w-4 h-4" strokeWidth={2.8} />
              </span>
              <div>
                <div className="text-[11px] font-mono-tabular font-semibold text-emerald-600 dark:text-emerald-400">
                  ALL CLEAR
                </div>
                <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                  全{summary.totalCount}ステージ制覇
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Smooth Grid-Row Accordion Panel */}
      <div
        id="home-challenges-panel"
        data-testid="home-challenges-panel"
        className={`grid transition-[grid-template-rows,opacity] duration-250 ease-out ${
          isExpanded
            ? 'grid-rows-[1fr] opacity-100'
            : 'grid-rows-[0fr] opacity-0 pointer-events-none'
        }`}
      >
        <div className="overflow-hidden">
          <div className="space-y-5 pt-0.5 pb-1">
            {/* World Selector Tabs + Unsolved Toggle */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div
                data-home-interactive="true"
                role="tablist"
                aria-label="課題レベル絞り込み"
                className="flex items-center gap-1 overflow-x-auto no-scrollbar p-1 rounded-xl bg-[var(--surface-recessed)] border border-[var(--border-divider)] w-fit max-w-full"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={selectedLevel === 'all'}
                  data-testid="challenge-level-tab-all"
                  onClick={() => setSelectedLevel('all')}
                  className={`h-7 px-2.5 rounded-lg text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                    selectedLevel === 'all'
                      ? 'bg-[var(--surface-panel)] text-[var(--text-primary)] font-semibold border-[var(--border-subtle)] shadow-[0_1px_2px_rgba(15,23,42,0.05)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] border-transparent'
                  }`}
                >
                  すべて ({searchFiltered.length})
                </button>
                {CHALLENGE_LEVELS.map((lv) => {
                  const lvItems = searchFiltered.filter((c) => c.level === lv.level);
                  const lvCleared = lvItems.filter(
                    (c) => progressMap[c.id]?.status === 'cleared',
                  ).length;
                  const active = selectedLevel === lv.level;
                  const accent = WORLD_ACCENTS[lv.level];
                  return (
                    <button
                      key={lv.level}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      data-testid={`challenge-level-tab-${lv.level}`}
                      onClick={() => setSelectedLevel(lv.level)}
                      className={`h-7 px-2.5 rounded-lg text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer border ${
                        active
                          ? 'bg-[var(--surface-panel)] text-[var(--text-primary)] font-semibold border-[var(--border-subtle)] shadow-[0_1px_2px_rgba(15,23,42,0.05)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] border-transparent'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${accent.badgeBg}`} />
                      <span>{lv.shortLabel}</span>
                      <span className="font-mono-tabular text-[10.5px] opacity-75">
                        {lvCleared}/{lvItems.length}
                      </span>
                    </button>
                  );
                })}
              </div>

              {summary.clearedCount > 0 && (
                <button
                  type="button"
                  data-home-interactive="true"
                  data-testid="challenge-unsolved-toggle"
                  aria-pressed={unsolvedOnly}
                  onClick={() => setUnsolvedOnly((v) => !v)}
                  className={`h-8 px-3 rounded-lg border text-[11.5px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    unsolvedOnly
                      ? 'bg-[var(--surface-panel)] border-[var(--brand-primary-border)] text-[var(--brand-primary)] font-semibold'
                      : 'bg-[var(--surface-recessed)] border-[var(--border-divider)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  未クリアのみ
                </button>
              )}
            </div>

            {activeLevelMeta && (
              <p className="text-[12px] text-[var(--text-muted)] leading-relaxed">
                {activeLevelMeta.label} — {activeLevelMeta.description}
              </p>
            )}

            {/* Empty State or World Chapters / Filtered Grid */}
            {visibleChallenges.length === 0 ? (
              <div
                data-home-interactive="true"
                className="py-12 px-4 rounded-2xl border border-dashed border-[var(--border-subtle)] text-center space-y-2"
              >
                <p className="text-[13px] text-[var(--text-secondary)]">
                  {unsolvedOnly
                    ? '条件に合う未クリア課題はありません'
                    : '条件に一致する課題がありません'}
                </p>
                {unsolvedOnly && (
                  <button
                    type="button"
                    onClick={() => setUnsolvedOnly(false)}
                    className="h-7 px-3 rounded-md bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-primary)] transition-colors cursor-pointer"
                  >
                    クリア済みも含めて表示
                  </button>
                )}
              </div>
            ) : showWorldChapters ? (
              <div data-testid="home-challenges-grid" className="space-y-10 pt-1">
                {CHALLENGE_LEVELS.map((lv) => {
                  const worldItems = visibleChallenges.filter(
                    (c) => c.level === lv.level,
                  );
                  if (worldItems.length === 0) return null;
                  const wp = summarizeWorldProgress(lv.level, progressMap);
                  const accent = WORLD_ACCENTS[lv.level];

                  return (
                    <div
                      key={lv.level}
                      data-testid={`challenge-world-${lv.level}`}
                      className="space-y-4"
                    >
                      {/* Clean World Chapter Header */}
                      <div className="flex items-end justify-between gap-4 pb-2 border-b border-[var(--border-divider)] flex-wrap">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`inline-flex h-6 px-2 rounded-md text-[11px] font-mono-tabular font-bold text-white items-center justify-center shrink-0 ${accent.badgeBg}`}
                          >
                            {accent.worldCode}
                          </span>
                          <div className="min-w-0">
                            <h3 className="text-[14.5px] font-semibold tracking-[-0.015em] text-[var(--text-primary)] leading-tight">
                              {lv.label}
                            </h3>
                            <p className="text-[11.5px] text-[var(--text-muted)] truncate mt-0.5">
                              {lv.description}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <div className="hidden sm:block w-24 h-1.5 rounded-full bg-slate-900/[0.08] dark:bg-white/[0.08] overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-[width] duration-300 ${accent.barBg}`}
                              style={{ width: `${wp.percent}%` }}
                            />
                          </div>
                          <div className="flex items-center gap-2 text-[11.5px] font-mono-tabular text-[var(--text-muted)]">
                            <span>
                              {wp.cleared}/{wp.total}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-0.5 text-[var(--text-secondary)]">
                              <Star className="w-3 h-3 text-amber-500 fill-current" />
                              <span>
                                {wp.earnedStars}/{wp.maxStars}
                              </span>
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-9">
                        {worldItems.map(renderChallengeCard)}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div
                data-testid="home-challenges-grid"
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-9 pt-1"
              >
                {visibleChallenges.map(renderChallengeCard)}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
