import type React from 'react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  CircleDot,
  Compass,
  Play,
  Search,
  Star,
} from 'lucide-react';
import type {
  ChallengeDefinition,
  ChallengeLevel,
  ChallengeProgressMap,
} from '../types/challenge';
import type { ThemeMode } from '../types/circuit';
import {
  getCampaignRank,
  getCourseDisplayTitle,
  getDefaultSelectedWorld,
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
import { WORLD_THEMES } from '../utils/challengeWorlds';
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

/**
 * Architectural 16:10 schematic preview for a stage card:
 * dot-grid blueprint canvas with flat solid World-coded logic core,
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
  const worldTheme = WORLD_THEMES[challenge.level];
  const coreColor = cleared
    ? '#1D9A61'
    : theme === 'dark'
      ? worldTheme.coreFillDark
      : worldTheme.coreFill;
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
              fontSize={pin.label.length >= 4 ? 9.5 : 11}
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
              fontSize={pin.label.length >= 4 ? 9.5 : 11}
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
        rx={12}
        fill={coreColor}
      />
      {cleared ? (
        <path
          d="M 168 108 L 177 117 L 194 98"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth={3.75}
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
        fill="rgba(255,255,255,0.86)"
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
  const [selectedLevel, setSelectedLevel] = useState<ChallengeLevel>(() =>
    getDefaultSelectedWorld(progressMap),
  );
  const [unsolvedOnly, setUnsolvedOnly] = useState(false);
  const hasManualLevelSelectionRef = useRef(false);
  const hasAutoScrolledMobileRailRef = useRef(false);
  const mobileTabRefs = useRef<Partial<Record<ChallengeLevel, HTMLButtonElement | null>>>({});

  const defaultWorld = useMemo(
    () => getDefaultSelectedWorld(progressMap),
    [progressMap],
  );

  // Sync to the user's active/recommended course when cloud progress hydrates,
  // unless the user has manually clicked a specific course.
  useEffect(() => {
    if (!hasManualLevelSelectionRef.current) {
      setSelectedLevel(defaultWorld);
    }
  }, [defaultWorld]);

  // Keep the active course visible inside the mobile horizontal rail.
  useEffect(() => {
    const btn = mobileTabRefs.current[selectedLevel];
    if (!btn || btn.offsetParent === null) return;
    try {
      btn.scrollIntoView({
        behavior: hasAutoScrolledMobileRailRef.current ? 'smooth' : 'auto',
        block: 'nearest',
        inline: 'center',
      });
      hasAutoScrolledMobileRailRef.current = true;
    } catch {
      // Ignore environments without scrollIntoView options
    }
  }, [selectedLevel]);

  const handleSelectLevel = (level: ChallengeLevel) => {
    hasManualLevelSelectionRef.current = true;
    setSelectedLevel(level);
  };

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
  const isSearching = normalizedQuery.length > 0;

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
  const worldSummaries = useMemo(() => {
    const map = {} as Record<ChallengeLevel, ReturnType<typeof summarizeWorldProgress>>;
    for (const lv of CHALLENGE_LEVELS) {
      map[lv.level] = summarizeWorldProgress(lv.level, progressMap);
    }
    return map;
  }, [progressMap]);

  const overallPercent =
    summary.totalCount > 0
      ? Math.round((summary.clearedCount / summary.totalCount) * 100)
      : 0;
  const isAllClear =
    summary.totalCount > 0 && summary.clearedCount >= summary.totalCount;

  const searchFiltered = useMemo(() => {
    if (!isSearching) return CHALLENGES;
    return CHALLENGES.filter((ch) => {
      const levelMeta = CHALLENGE_LEVELS.find((l) => l.level === ch.level);
      const restriction = getChallengeRestrictionLabel(ch);
      const stageCode = getStageCode(ch);
      const hay = `${ch.title} ${ch.concept} ${ch.summary} ${ch.mission} ${ch.explanation} ${levelMeta?.label ?? ''} ${restriction} ${stageCode}`.toLowerCase();
      return hay.includes(normalizedQuery);
    });
  }, [isSearching, normalizedQuery]);

  const visibleChallenges = useMemo(() => {
    const base = isSearching
      ? searchFiltered
      : CHALLENGES.filter((ch) => ch.level === selectedLevel);
    if (!unsolvedOnly) return base;
    return base.filter((ch) => progressMap[ch.id]?.status !== 'cleared');
  }, [isSearching, searchFiltered, selectedLevel, unsolvedOnly, progressMap]);

  const activeLevelMeta = useMemo(
    () =>
      CHALLENGE_LEVELS.find((lv) => lv.level === selectedLevel) ??
      CHALLENGE_LEVELS[0],
    [selectedLevel],
  );
  const activeWorldTheme = WORLD_THEMES[activeLevelMeta.level];
  const ActiveWorldIcon = activeWorldTheme.icon;
  const activeWorldProgress = worldSummaries[activeLevelMeta.level];

  if (!embeddedInTab && isSearching && searchFiltered.length === 0) {
    return null;
  }

  const isExpanded = embeddedInTab || isSearching || !isCollapsed;

  const renderChallengeCard = (ch: ChallengeDefinition, index: number) => {
    const record = progressMap[ch.id];
    const isCleared = record?.status === 'cleared';
    const isInProgress = record?.status === 'in_progress';
    const isNextTarget = nextChallenge?.id === ch.id;
    const bestStars = record?.bestStars ?? 0;
    const restrictionLabel = getChallengeRestrictionLabel(ch);
    const href = getChallengePath(ch.slug);
    const isLaunching = launchingTarget === ch.id;
    const stageCode = getStageCode(ch);
    const worldTheme = WORLD_THEMES[ch.level];
    const WorldIcon = worldTheme.icon;

    return (
      <motion.article
        key={ch.id}
        data-home-interactive="true"
        data-testid={`home-challenge-card-${ch.id}`}
        data-next-stage={isNextTarget ? 'true' : undefined}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: 0.2,
          delay: Math.min(index, 5) * 0.024,
          ease: [0.16, 1, 0.3, 1],
        }}
        className={`group relative flex flex-col ${
          isLaunching ? 'animate-card-launch' : ''
        }`}
      >
        {/* Flat matte gallery tray — inset border guarantees zero clipping at grid edges */}
        <div
          className={`relative aspect-[16/10] w-full rounded-2xl transition-colors duration-200 ${
            isNextTarget
              ? 'bg-[#E6EFFB] dark:bg-[#162338] ring-2 ring-inset ring-[#3976D8] dark:ring-[#5790EA] group-hover:bg-[#DCE9F9] dark:group-hover:bg-[#1B2B45]'
              : isCleared
                ? 'bg-[#E9F3EE] dark:bg-[#14231F] ring-1 ring-inset ring-emerald-600/20 dark:ring-emerald-400/20 group-hover:bg-[#E0EFE8] dark:group-hover:bg-[#182B26]'
                : 'bg-[#ECF0F6] dark:bg-[#141B29] ring-1 ring-inset ring-slate-900/[0.04] dark:ring-white/[0.06] group-hover:bg-[#E4EAF3] dark:group-hover:bg-[#111826]'
          }`}
        >
          {/* Elevated 16:10 blueprint preview sheet */}
          <div
            className={`absolute inset-3 sm:inset-3.5 rounded-[10px] overflow-hidden bg-white dark:bg-[#222D40] shadow-[0_1px_4px_rgba(15,23,42,0.06)] dark:shadow-[0_4px_14px_rgba(0,0,0,0.34)] ring-1 transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-0.5 group-hover:scale-[1.018] group-hover:shadow-[0_6px_16px_rgba(15,23,42,0.09)] dark:group-hover:shadow-[0_8px_20px_rgba(0,0,0,0.44)] will-change-transform ${
              isCleared
                ? 'ring-emerald-600/25 dark:ring-emerald-400/30'
                : isNextTarget
                  ? 'ring-[#3976D8]/25 dark:ring-[#5790EA]/35'
                  : 'ring-slate-900/[0.06] dark:ring-white/[0.08]'
            }`}
          >
            <ChallengeMiniSchematic
              challenge={ch}
              cleared={isCleared}
              theme={theme}
            />
          </div>

          {/* Top-left flat stage code chip */}
          <div className="pointer-events-none absolute top-2.5 left-2.5 z-20">
            {isNextTarget ? (
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-[#3976D8] dark:bg-[#4983E2] text-white text-[11px] font-mono-tabular font-semibold tracking-tight">
                <CircleDot className="w-3 h-3 shrink-0" strokeWidth={2} />
                <span>{stageCode}</span>
                <span className="text-[10px] font-sans font-semibold tracking-wider opacity-95">
                  {isInProgress ? 'つづき' : 'NEXT'}
                </span>
              </div>
            ) : isCleared ? (
              <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/95 dark:bg-[#1B2B26]/95 ring-1 ring-emerald-600/25 dark:ring-emerald-400/30 text-[11px] font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="w-3 h-3 shrink-0" strokeWidth={2} />
                <span>{stageCode}</span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-white/95 dark:bg-[#222D40]/95 ring-1 ring-slate-900/[0.08] dark:ring-white/[0.10] text-[11px] font-mono-tabular font-semibold text-[var(--text-secondary)]">
                <WorldIcon
                  className={`w-3 h-3 shrink-0 ${worldTheme.iconColor}`}
                  strokeWidth={1.75}
                />
                <span>{stageCode}</span>
              </div>
            )}
          </div>

          {/* Top-right flat 3-star progress capsule */}
          <div
            aria-label={`獲得星数 ${bestStars} / 3`}
            className="pointer-events-none absolute top-2.5 right-2.5 z-20"
          >
            <div className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-lg bg-white/95 dark:bg-[#222D40]/95 ring-1 ring-slate-900/[0.08] dark:ring-white/[0.10]">
              {[1, 2, 3].map((idx) => (
                <Star
                  key={idx}
                  strokeWidth={1.75}
                  className={`w-3.5 h-3.5 transition-colors ${
                    idx <= bestStars
                      ? 'text-[#E59A1A] fill-current'
                      : 'text-[var(--text-muted)] opacity-35'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Bottom-right flat hover Play chip */}
          <div className="pointer-events-none absolute bottom-2.5 right-2.5 z-20 opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:translate-y-0 transition-all duration-150">
            <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1F293B] dark:bg-white text-white dark:text-[#171D2B] text-[11px] font-semibold">
              <Play className="w-2.5 h-2.5 fill-current" strokeWidth={1.75} />
              <span>{isCleared ? '再挑戦' : isInProgress ? 'つづき' : '挑戦'}</span>
            </div>
          </div>
        </div>

        {/* Clean borderless caption with unified 1.75px Linear line icon */}
        <div className="pt-2.5 px-0.5 flex flex-col gap-1">
          <h3 className="text-[14px] font-semibold tracking-[-0.015em] text-[var(--text-primary)] group-hover:text-[var(--brand-primary)] transition-colors truncate leading-snug">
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
              <CheckCircle2
                className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                strokeWidth={1.85}
                aria-hidden="true"
              />
            ) : isInProgress ? (
              <CircleDot
                className="w-3.5 h-3.5 text-[#3976D8] dark:text-[#6DA2F5] shrink-0"
                strokeWidth={1.85}
                aria-hidden="true"
              />
            ) : (
              <WorldIcon
                className={`w-3.5 h-3.5 shrink-0 ${worldTheme.iconColor}`}
                strokeWidth={1.75}
                aria-hidden="true"
              />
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
                <span className="text-[var(--brand-primary)] font-medium">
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
      </motion.article>
    );
  };

  const panelBody = (
    <div className="flex flex-col lg:flex-row lg:items-start gap-6 lg:gap-8">
      {/* Mobile / Tablet (< lg): Thumb-friendly Horizontal Snap Course Rail */}
      <nav
        aria-label="コース選択"
        data-home-interactive="true"
        data-testid="challenge-mobile-course-rail"
        className="lg:hidden min-w-0"
      >
        <div className="flex items-center justify-between mb-2 px-0.5">
          <span className="text-[11px] font-semibold tracking-[0.03em] text-[var(--text-muted)]">
            コース
          </span>
          <span className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
            {isSearching
              ? `全${CHALLENGES.length}問を検索中`
              : `${activeWorldTheme.worldCode} · ${selectedLevel}/${CHALLENGE_LEVELS.length}`}
          </span>
        </div>

        <div
          role="tablist"
          aria-label="コース一覧"
          className="flex items-stretch gap-2 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1"
        >
          {CHALLENGE_LEVELS.map((lv) => {
            const wp = worldSummaries[lv.level];
            const worldTheme = WORLD_THEMES[lv.level];
            const WorldIcon = worldTheme.icon;
            const courseName = getCourseDisplayTitle(lv.label);
            const isActive = !isSearching && selectedLevel === lv.level;
            const isWorldCleared = wp.total > 0 && wp.cleared >= wp.total;
            const hasNextStage =
              !isWorldCleared && nextChallenge?.level === lv.level;

            return (
              <button
                key={lv.level}
                ref={(el) => {
                  mobileTabRefs.current[lv.level] = el;
                }}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-testid={`challenge-mobile-level-tab-${lv.level}`}
                onClick={() => handleSelectLevel(lv.level)}
                className={`snap-start shrink-0 w-[156px] min-h-[60px] px-3 py-2.5 rounded-xl text-left flex flex-col justify-between gap-2 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] ${
                  isActive
                    ? 'bg-[#ECF0F6] dark:bg-[#283448] text-[var(--text-primary)] ring-1 ring-inset ring-slate-900/[0.09] dark:ring-white/[0.14]'
                    : 'bg-[var(--surface-panel)] dark:bg-[#1A2334] text-[var(--text-secondary)] ring-1 ring-inset ring-[var(--border-divider)] hover:bg-slate-900/[0.04] dark:hover:bg-[#222D40] hover:text-[var(--text-primary)]'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <WorldIcon
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isActive ? worldTheme.iconColor : 'opacity-75'
                      }`}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span className="text-[11px] font-mono-tabular font-semibold text-[var(--text-muted)]">
                      {worldTheme.worldCode}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono-tabular text-[var(--text-muted)] shrink-0">
                    {isWorldCleared && (
                      <CheckCircle2
                        className="w-3 h-3 text-emerald-600 dark:text-emerald-400"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    )}
                    <span>
                      {wp.cleared}/{wp.total}
                    </span>
                  </span>
                </div>

                <div className="flex items-center justify-between gap-1.5 min-w-0">
                  <span
                    className={`text-[12.5px] leading-tight truncate ${
                      isActive
                        ? 'font-semibold text-[var(--text-primary)]'
                        : 'font-medium'
                    }`}
                  >
                    {courseName}
                  </span>
                  {hasNextStage && (
                    <span className="text-[10px] font-mono-tabular font-semibold tracking-wider text-[#3976D8] dark:text-[#7BB0FF] shrink-0">
                      NEXT
                    </span>
                  )}
                </div>

                <div className="h-1 w-full rounded-full bg-slate-900/[0.08] dark:bg-white/[0.09] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-[width] duration-300 ${
                      isWorldCleared
                        ? 'bg-[#1D9A61] dark:bg-[#2CC47F]'
                        : worldTheme.barBg
                    }`}
                    style={{ width: `${wp.percent}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Desktop (>= lg): Sticky Linear-Style Left Course Navigation Sidebar */}
      <aside
        aria-label="コースナビゲーション"
        data-home-interactive="true"
        data-testid="challenge-desktop-course-sidebar"
        className="hidden lg:flex lg:flex-col lg:w-[248px] shrink-0 sticky top-[calc(var(--topbar-height)+1rem)] self-start"
      >
        <div className="flex items-center justify-between px-2.5 pb-2">
          <span className="text-[11px] font-semibold tracking-[0.03em] text-[var(--text-muted)]">
            コース
          </span>
          <span className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
            {CHALLENGE_LEVELS.length} Worlds
          </span>
        </div>

        <div
          role="tablist"
          aria-label="コース一覧"
          aria-orientation="vertical"
          className="flex flex-col gap-1"
        >
          {CHALLENGE_LEVELS.map((lv) => {
            const wp = worldSummaries[lv.level];
            const worldTheme = WORLD_THEMES[lv.level];
            const WorldIcon = worldTheme.icon;
            const courseName = getCourseDisplayTitle(lv.label);
            const isActive = !isSearching && selectedLevel === lv.level;
            const isWorldCleared = wp.total > 0 && wp.cleared >= wp.total;
            const hasNextStage =
              !isWorldCleared && nextChallenge?.level === lv.level;

            return (
              <button
                key={lv.level}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-testid={`challenge-level-tab-${lv.level}`}
                onClick={() => handleSelectLevel(lv.level)}
                className={`group/nav relative w-full px-3 py-2.5 rounded-xl text-left transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] ${
                  isActive
                    ? 'text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:bg-slate-900/[0.045] dark:hover:bg-white/[0.05] hover:text-[var(--text-primary)]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="challenge-desktop-course-active"
                    transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                    className="absolute inset-0 rounded-xl bg-[#ECF0F6] dark:bg-[#283448] ring-1 ring-inset ring-slate-900/[0.09] dark:ring-white/[0.14]"
                    aria-hidden="true"
                  />
                )}
                <div className="relative z-[1] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <WorldIcon
                      className={`w-4 h-4 shrink-0 transition-opacity ${
                        isActive
                          ? worldTheme.iconColor
                          : `${worldTheme.iconColor} opacity-75 group-hover/nav:opacity-100`
                      }`}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span className="text-[11px] font-mono-tabular font-semibold text-[var(--text-muted)] shrink-0">
                      {worldTheme.worldCode}
                    </span>
                    <span
                      className={`text-[13px] truncate ${
                        isActive
                          ? 'font-semibold text-[var(--text-primary)]'
                          : 'font-medium'
                      }`}
                    >
                      {courseName}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0 text-[11px] font-mono-tabular text-[var(--text-muted)]">
                    {isWorldCleared && (
                      <CheckCircle2
                        className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    )}
                    <span>
                      {wp.cleared}/{wp.total}
                    </span>
                  </div>
                </div>

                <div className="relative z-[1] mt-2 flex items-center gap-2">
                  <div className="h-1 flex-1 rounded-full bg-slate-900/[0.08] dark:bg-white/[0.09] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-[width] duration-300 ${
                        isWorldCleared
                          ? 'bg-[#1D9A61] dark:bg-[#2CC47F]'
                          : worldTheme.barBg
                      }`}
                      style={{ width: `${wp.percent}%` }}
                    />
                  </div>
                  {hasNextStage && (
                    <span className="text-[10px] font-mono-tabular font-semibold tracking-wider text-[#3976D8] dark:text-[#7BB0FF] shrink-0 leading-none">
                      NEXT
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right Stage Pane: Active Course Header + Focused 6-Stage Grid (or Cross-World Search Results) */}
      <div
        role="tabpanel"
        aria-label={
          isSearching
            ? '課題の検索結果'
            : `${activeWorldTheme.worldCode} ${getCourseDisplayTitle(activeLevelMeta.label)}`
        }
        data-testid={`challenge-world-${activeLevelMeta.level}`}
        className="min-w-0 flex-1 space-y-5"
      >
        {/* Clean Linear Course / Search Header */}
        <div
          data-home-interactive="true"
          className="flex items-end justify-between gap-3 pb-3.5 border-b border-[var(--border-divider)] flex-wrap"
        >
          {isSearching ? (
            <div className="flex items-center gap-3 min-w-0">
              <span className="inline-flex h-9 w-9 rounded-lg bg-[var(--surface-panel)] ring-1 ring-inset ring-[var(--border-subtle)] items-center justify-center shrink-0">
                <Search
                  className="w-4 h-4 text-[var(--text-secondary)]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </span>
              <div className="min-w-0">
                <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-[var(--text-primary)] leading-tight truncate">
                  「{searchQuery.trim()}」の検索結果
                </h3>
                <p className="text-[12px] text-[var(--text-muted)] mt-0.5 leading-snug">
                  全{CHALLENGES.length}問から横断検索しています
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 min-w-0">
              <span className="inline-flex h-9 w-9 rounded-lg bg-[var(--surface-panel)] ring-1 ring-inset ring-[var(--border-subtle)] items-center justify-center shrink-0">
                <ActiveWorldIcon
                  className={`w-4 h-4 ${activeWorldTheme.iconColor}`}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono-tabular font-semibold tracking-wider text-[var(--text-muted)]">
                    {activeWorldTheme.worldCode}
                  </span>
                  <h3
                    data-testid="challenge-active-course-heading"
                    className="text-[15px] font-semibold tracking-[-0.015em] text-[var(--text-primary)] leading-tight"
                  >
                    {getCourseDisplayTitle(activeLevelMeta.label)}
                  </h3>
                </div>
                <p className="text-[12px] text-[var(--text-muted)] mt-0.5 leading-snug">
                  {activeLevelMeta.description}
                </p>
              </div>
            </div>
          )}

          <div className="flex items-center gap-3 shrink-0 flex-wrap">
            {isSearching ? (
              <span className="text-[12px] font-mono-tabular text-[var(--text-muted)]">
                {visibleChallenges.length}件 / 全{CHALLENGES.length}問
              </span>
            ) : (
              <div className="flex items-center gap-2 text-[12px] font-mono-tabular text-[var(--text-muted)]">
                <span>
                  {activeWorldProgress.cleared}/{activeWorldProgress.total} クリア
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                  <Star
                    className="w-3.5 h-3.5 text-[#E59A1A] fill-current"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>
                    {activeWorldProgress.earnedStars}/{activeWorldProgress.maxStars}
                  </span>
                </span>
              </div>
            )}

            {(isSearching ? summary.clearedCount > 0 : activeWorldProgress.cleared > 0) && (
              <button
                type="button"
                data-testid="challenge-unsolved-toggle"
                aria-pressed={unsolvedOnly}
                onClick={() => setUnsolvedOnly((v) => !v)}
                className={`h-8 px-2.5 rounded-lg border text-[11.5px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  unsolvedOnly
                    ? 'bg-[var(--surface-panel)] border-[var(--brand-primary-border)] text-[var(--brand-primary)] font-semibold'
                    : 'bg-transparent border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                }`}
              >
                未クリアのみ
              </button>
            )}
          </div>
        </div>

        {/* Focused 6-Stage Grid (or Empty State) */}
        {visibleChallenges.length === 0 ? (
          <div
            data-home-interactive="true"
            className="py-12 px-4 rounded-2xl border border-dashed border-[var(--border-subtle)] text-center space-y-2.5"
          >
            <p className="text-[13px] text-[var(--text-secondary)]">
              {unsolvedOnly
                ? 'このコースの未クリア課題はありません'
                : '条件に一致する課題がありません'}
            </p>
            {unsolvedOnly && (
              <button
                type="button"
                onClick={() => setUnsolvedOnly(false)}
                className="h-8 px-3 rounded-lg bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] text-[11.5px] font-medium text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                クリア済みも含めて表示
              </button>
            )}
          </div>
        ) : (
          <div
            key={isSearching ? `search-${normalizedQuery}` : `world-${selectedLevel}`}
            data-testid="home-challenges-grid"
            className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-6 gap-y-8"
          >
            {visibleChallenges.map((ch, idx) => renderChallengeCard(ch, idx))}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <section
      aria-labelledby={embeddedInTab ? undefined : 'home-challenges-heading'}
      className="space-y-5"
    >
      {/* Header or Compact Flat Linear-style Campaign Progress Strip */}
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
              strokeWidth={1.75}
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
              <Star
                className="w-3.5 h-3.5 text-[#E59A1A] fill-current"
                strokeWidth={1.75}
              />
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
          className="rounded-2xl bg-[#ECF0F6] dark:bg-[#141B29] ring-1 ring-inset ring-slate-900/[0.04] dark:ring-white/[0.06] px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col md:flex-row md:items-center justify-between gap-3.5"
        >
          {/* Left: Flat Rank + Solid Progress Track (zero gradients) */}
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-center gap-3 min-w-0">
              <span className="inline-flex h-9 w-9 rounded-xl bg-white dark:bg-[#222D40] ring-1 ring-inset ring-slate-900/[0.07] dark:ring-white/[0.10] items-center justify-center text-[var(--text-primary)] shrink-0">
                {isAllClear ? (
                  <CheckCircle2
                    className="w-4 h-4 text-emerald-600 dark:text-emerald-400"
                    strokeWidth={1.75}
                  />
                ) : (
                  <Compass
                    className="w-4 h-4 text-[#3976D8] dark:text-[#6DA2F5]"
                    strokeWidth={1.75}
                  />
                )}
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
                    <Star
                      className="w-3.5 h-3.5 text-[#E59A1A] fill-current"
                      strokeWidth={1.75}
                    />
                    <span>
                      {summary.earnedStars}/{summary.maxStars}
                    </span>
                  </span>
                </div>
              </div>
            </div>

            {/* Solid Flat Campaign Progress Bar — strictly zero gradients */}
            <div
              className="h-1.5 w-full max-w-md rounded-full bg-slate-900/[0.09] dark:bg-white/[0.09] overflow-hidden"
              role="progressbar"
              aria-valuenow={summary.clearedCount}
              aria-valuemin={0}
              aria-valuemax={summary.totalCount}
              aria-label="課題クリア進捗"
            >
              <div
                className={`h-full rounded-full transition-[width] duration-300 ${
                  isAllClear
                    ? 'bg-[#1D9A61] dark:bg-[#2CC47F]'
                    : 'bg-[#3976D8] dark:bg-[#5790EA]'
                }`}
                style={{
                  width: `${Math.max(summary.clearedCount > 0 ? 3 : 0, overallPercent)}%`,
                }}
              />
            </div>
          </div>

          {/* Right: 1-Click Flat Next Stage Card */}
          {nextChallenge ? (
            <button
              type="button"
              data-testid="challenge-continue-btn"
              onClick={(e) => onOpenChallenge(nextChallenge.id, e.currentTarget)}
              className="group/cta rounded-xl bg-white dark:bg-[#222D40] ring-1 ring-inset ring-slate-900/[0.08] dark:ring-white/[0.10] hover:ring-[#3976D8] dark:hover:ring-[#5790EA] px-3.5 py-2.5 flex items-center justify-between gap-4 text-left transition-colors duration-150 cursor-pointer shrink-0 md:min-w-[280px]"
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
                <span>
                  {progressMap[nextChallenge.id]?.status === 'in_progress'
                    ? 'つづき'
                    : '挑戦'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
              </span>
            </button>
          ) : (
            <div className="rounded-xl bg-white dark:bg-[#222D40] ring-1 ring-inset ring-emerald-600/30 dark:ring-emerald-400/35 px-4 py-2.5 flex items-center gap-2.5 shrink-0">
              <CheckCircle2
                className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0"
                strokeWidth={1.85}
              />
              <div>
                <div className="text-[11px] font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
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

      {/* Unclipped Panel when embedded in tab; padded Accordion when standalone */}
      {embeddedInTab ? (
        <div id="home-challenges-panel" data-testid="home-challenges-panel">
          {panelBody}
        </div>
      ) : (
        <div
          id="home-challenges-panel"
          data-testid="home-challenges-panel"
          className={`grid transition-[grid-template-rows,opacity] duration-250 ease-out ${
            isExpanded
              ? 'grid-rows-[1fr] opacity-100'
              : 'grid-rows-[0fr] opacity-0 pointer-events-none'
          }`}
        >
          <div className="overflow-hidden -mx-1.5 px-1.5 py-1">{panelBody}</div>
        </div>
      )}
    </section>
  );
}
