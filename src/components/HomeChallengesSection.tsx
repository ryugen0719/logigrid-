import type React from 'react';
import { useMemo, useState } from 'react';
import { ArrowUpRight, CheckCircle2, ChevronDown, Star } from 'lucide-react';
import type {
  ChallengeDefinition,
  ChallengeLevel,
  ChallengeProgressMap,
} from '../types/challenge';
import type { ThemeMode } from '../types/circuit';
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

/**
 * Architectural micro-schematic preview for a challenge card:
 * displays fixed input labels -> mystery logic block -> fixed output labels.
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
  const palette = CANVAS_THEMES[theme];
  const inCat = palette.categoryColors.input;
  const logicCat = palette.categoryColors.logic;
  const outCat = palette.categoryColors.output;
  const inCount = challenge.inputs.length;
  const outCount = challenge.outputs.length;

  const pinYs = (count: number): number[] => {
    if (count === 1) return [44];
    if (count === 2) return [28, 60];
    if (count === 3) return [20, 44, 68];
    return [14, 34, 54, 74];
  };

  const inYs = pinYs(inCount);
  const outYs = pinYs(outCount);

  return (
    <svg
      viewBox="0 0 260 88"
      className="w-full h-full block"
      aria-hidden="true"
    >
      {/* Input wires into center block */}
      {challenge.inputs.map((pin, idx) => {
        const y = inYs[idx] ?? 44;
        return (
          <g key={pin.id}>
            <path
              d={`M 56 ${y} C 82 ${y}, 86 ${y}, 102 ${y}`}
              fill="none"
              stroke={cleared ? palette.signalHigh : palette.wireLow}
              strokeWidth={1.7}
              opacity={cleared ? 0.92 : 0.72}
            />
            <rect
              x={16}
              y={y - 9}
              width={40}
              height={18}
              rx={5}
              fill={inCat.blockFill}
              stroke={cleared ? palette.signalHigh : 'none'}
              strokeWidth={cleared ? 1.4 : 0}
            />
            <text
              x={36}
              y={y + 3.2}
              textAnchor="middle"
              fill={cleared ? palette.signalOnBlock : '#FFFFFF'}
              fontSize={9}
              fontFamily="var(--font-mono)"
              fontWeight={600}
            >
              {pin.label}
            </text>
          </g>
        );
      })}

      {/* Output wires out of center block */}
      {challenge.outputs.map((pin, idx) => {
        const y = outYs[idx] ?? 44;
        return (
          <g key={pin.id}>
            <path
              d={`M 158 ${y} C 174 ${y}, 178 ${y}, 202 ${y}`}
              fill="none"
              stroke={cleared ? palette.signalHigh : palette.wireLow}
              strokeWidth={1.7}
              opacity={cleared ? 0.92 : 0.72}
            />
            <rect
              x={202}
              y={y - 9}
              width={42}
              height={18}
              rx={5}
              fill={outCat.blockFill}
              stroke={cleared ? palette.signalHigh : 'none'}
              strokeWidth={cleared ? 1.4 : 0}
            />
            <text
              x={223}
              y={y + 3.2}
              textAnchor="middle"
              fill={cleared ? palette.signalOnBlock : '#FFFFFF'}
              fontSize={9}
              fontFamily="var(--font-mono)"
              fontWeight={600}
            >
              {pin.label}
            </text>
          </g>
        );
      })}

      {/* Center mystery / solved logic core */}
      <rect
        x={102}
        y={16}
        width={56}
        height={56}
        rx={9}
        fill={logicCat.blockFill}
        stroke={cleared ? palette.signalHigh : 'none'}
        strokeWidth={cleared ? 1.8 : 0}
      />
      <text
        x={130}
        y={44}
        textAnchor="middle"
        fill={cleared ? palette.signalOnBlock : '#FFFFFF'}
        fontSize={cleared ? 12 : 16}
        fontFamily="var(--font-mono)"
        fontWeight={700}
      >
        {cleared ? 'OK' : '?'}
      </text>
      <text
        x={130}
        y={58}
        textAnchor="middle"
        fill="rgba(255,255,255,0.78)"
        fontSize={8.5}
        fontFamily="var(--font-mono)"
      >
        Lv.{challenge.level}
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

  const searchFiltered = useMemo(() => {
    if (!normalizedQuery) return CHALLENGES;
    return CHALLENGES.filter((ch) => {
      const levelMeta = CHALLENGE_LEVELS.find((l) => l.level === ch.level);
      const restriction = getChallengeRestrictionLabel(ch);
      const hay = `${ch.title} ${ch.concept} ${ch.summary} ${ch.mission} ${ch.explanation} ${levelMeta?.label ?? ''} ${restriction}`.toLowerCase();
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

  if (!embeddedInTab && normalizedQuery.length > 0 && searchFiltered.length === 0) {
    return null;
  }

  const isExpanded = embeddedInTab || normalizedQuery.length > 0 || !isCollapsed;
  const palette = CANVAS_THEMES[theme];

  return (
    <section
      aria-labelledby={embeddedInTab ? undefined : 'home-challenges-heading'}
      className="space-y-3"
    >
      {/* Collapsible Header Row (shown only when standalone) */}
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

          {/* Quiet unboxed progress telemetry (zero pills) */}
          <div
            data-home-interactive="true"
            data-testid="home-challenges-summary"
            className="inline-flex items-center gap-2 text-[11px] font-mono-tabular text-[var(--text-muted)] cursor-default"
          >
            <span>
              クリア {summary.clearedCount}/{summary.totalCount}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
              <Star className="w-3 h-3 text-[var(--signal-high-text)] fill-current" />
              <span>
                {summary.earnedStars}/{summary.maxStars}
              </span>
            </span>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <p className="text-xs text-[var(--text-secondary)]">
            論理ゲートを組み合わせて真理値表の条件を満たす回路を作成・自動採点できます
          </p>
          <div
            data-home-interactive="true"
            data-testid="home-challenges-summary"
            className="inline-flex items-center gap-2 text-[11px] font-mono-tabular text-[var(--text-muted)] cursor-default"
          >
            <span>
              クリア {summary.clearedCount}/{summary.totalCount}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
              <Star className="w-3 h-3 text-[var(--signal-high-text)] fill-current" />
              <span>
                {summary.earnedStars}/{summary.maxStars}
              </span>
            </span>
          </div>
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
          <div className="space-y-3 pt-0.5 pb-1">
            {/* Segmented Level Filter Tabs + Optional Unsolved Filter */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div
                data-home-interactive="true"
                role="tablist"
                aria-label="課題レベル絞り込み"
                className="flex items-center gap-1 overflow-x-auto no-scrollbar p-1 rounded-lg bg-[var(--surface-recessed)] border border-[var(--border-divider)] w-fit max-w-full"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={selectedLevel === 'all'}
                  data-testid="challenge-level-tab-all"
                  onClick={() => setSelectedLevel('all')}
                  className={`h-7 px-2.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                    selectedLevel === 'all'
                      ? 'bg-[var(--surface-panel)] text-[var(--brand-primary)] font-semibold border-[var(--border-subtle)]'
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
                  return (
                    <button
                      key={lv.level}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      data-testid={`challenge-level-tab-${lv.level}`}
                      onClick={() => setSelectedLevel(lv.level)}
                      className={`h-7 px-2.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer border ${
                        active
                          ? 'bg-[var(--surface-panel)] text-[var(--brand-primary)] font-semibold border-[var(--border-subtle)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] border-transparent'
                      }`}
                    >
                      <span>{lv.shortLabel}</span>
                      <span className="font-mono-tabular text-[10px] opacity-75">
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
                  className={`h-8 px-3 rounded-lg border text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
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
              <p className="text-[11.5px] text-[var(--text-muted)] leading-relaxed">
                {activeLevelMeta.label} — {activeLevelMeta.description}
              </p>
            )}

            {/* Challenge Cards Grid */}
            {visibleChallenges.length === 0 ? (
              <div
                data-home-interactive="true"
                className="py-8 px-4 rounded-xl border border-dashed border-[var(--border-subtle)] text-center space-y-2"
              >
                <p className="text-xs text-[var(--text-secondary)]">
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
            ) : (
            <div
              data-testid="home-challenges-grid"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
            >
              {visibleChallenges.map((ch) => {
                const record = progressMap[ch.id];
                const isCleared = record?.status === 'cleared';
                const isInProgress = record?.status === 'in_progress';
                const bestStars = record?.bestStars ?? 0;
                const restrictionLabel = getChallengeRestrictionLabel(ch);
                const href = getChallengePath(ch.slug);
                const isLaunching = launchingTarget === ch.id;

                return (
                  <article
                    key={ch.id}
                    data-home-interactive="true"
                    data-testid={`home-challenge-card-${ch.id}`}
                    className={`group relative surface-card rounded-xl border transition-colors overflow-hidden flex flex-col ${
                      isCleared
                        ? 'border-[var(--signal-high-border)] hover:border-[var(--signal-high)]'
                        : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                    } ${isLaunching ? 'animate-card-launch' : ''}`}
                  >
                    {/* Compact I/O Schematic Preview */}
                    <div
                      className="relative h-24 w-full border-b border-[var(--border-divider)] overflow-hidden"
                      style={{
                        backgroundColor: palette.canvasBg,
                        backgroundImage: `radial-gradient(circle, ${palette.gridDot} 0.9px, transparent 0.9px)`,
                        backgroundSize: '18px 18px',
                      }}
                    >
                      <ChallengeMiniSchematic
                        challenge={ch}
                        cleared={isCleared}
                        theme={theme}
                      />

                      {/* Unboxed star indicator at top-right */}
                      <div
                        className="absolute top-2 right-2.5 flex items-center gap-0.5 pointer-events-none"
                        aria-label={`獲得星数 ${bestStars} / 3`}
                      >
                        {[1, 2, 3].map((idx) => (
                          <Star
                            key={idx}
                            className={`w-3 h-3 ${
                              idx <= bestStars
                                ? 'text-[var(--signal-high-text)] fill-current'
                                : 'text-[var(--text-muted)] opacity-30'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Metadata & Link Body */}
                    <div className="p-3 flex flex-col gap-1.5 flex-1">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular text-[var(--text-muted)]">
                        <div className="flex items-center gap-1.5 min-w-0 truncate">
                          <span className="shrink-0">Lv.{ch.level}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{ch.concept}</span>
                        </div>
                        <span className="shrink-0">目標 {ch.parGates}ゲート</span>
                      </div>

                      <h3 className="text-[13px] font-semibold text-[var(--text-primary)] truncate leading-snug">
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

                      <p className="text-[11.5px] text-[var(--text-secondary)] truncate leading-relaxed">
                        {ch.summary}
                      </p>

                      <div className="mt-auto pt-1.5 flex items-center justify-between gap-2 text-[11px]">
                        <div className="flex items-center gap-1.5 min-w-0 truncate font-mono-tabular">
                          <span
                            className={`inline-flex items-center gap-1 shrink-0 ${
                              isCleared
                                ? 'text-[var(--success-text)] font-medium'
                                : isInProgress
                                  ? 'text-[var(--signal-high-text)]'
                                  : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {isCleared ? (
                              <>
                                <CheckCircle2 className="w-3 h-3 shrink-0" />
                                <span>
                                  クリア
                                  {record?.bestGateCount !== null &&
                                  record?.bestGateCount !== undefined
                                    ? ` · 最少 ${record.bestGateCount}G`
                                    : ''}
                                </span>
                              </>
                            ) : isInProgress ? (
                              <span>作成中</span>
                            ) : (
                              <span>未挑戦</span>
                            )}
                          </span>
                          {restrictionLabel !== '制限なし' && (
                            <>
                              <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
                              <span className="text-[var(--text-muted)] truncate">
                                {restrictionLabel}
                              </span>
                            </>
                          )}
                        </div>

                        <span
                          className="text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors shrink-0"
                          aria-hidden="true"
                        >
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
