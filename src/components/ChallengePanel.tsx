import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CopyPlus,
  Crosshair,
  Lightbulb,
  Loader2,
  Play,
  RotateCcw,
  Star,
  X,
  XCircle,
} from 'lucide-react';
import type {
  ChallengeDefinition,
  ChallengeGradeResult,
  ChallengeProgressRecord,
} from '../types/challenge';
import { getStageCode } from '../utils/challengeCampaign';
import {
  CHALLENGES,
  getChallengeRestrictionLabel,
  getNextChallenge,
  getPreviousChallenge,
} from '../utils/challenges';
import { WORLD_THEMES } from '../utils/challengeWorlds';
import { getChallengePath, isPlainLeftClick } from '../utils/routes';

interface ChallengePanelProps {
  challenge: ChallengeDefinition;
  progress: ChallengeProgressRecord;
  currentGateCount: number;
  gradeResult: ChallengeGradeResult | null;
  gradeRunId?: number;
  isDirtySinceGrade: boolean;
  activeInputPattern: Record<string, 0 | 1>;
  onGrade: () => void;
  onRevealHint: (level: 1 | 2) => void;
  onApplyInputPattern: (pattern: Record<string, 0 | 1>) => void;
  onResetChallenge: () => void;
  onSaveAsMyCircuit: () => void;
  onOpenNextChallenge: (challengeId: string) => void;
  onGoHome?: () => void;
}

type GradeAnimationPhase = 'idle' | 'scanning' | 'done';

export function ChallengePanel({
  challenge,
  progress,
  currentGateCount,
  gradeResult,
  gradeRunId = 0,
  isDirtySinceGrade,
  activeInputPattern,
  onGrade,
  onRevealHint,
  onApplyInputPattern,
  onResetChallenge,
  onSaveAsMyCircuit,
  onOpenNextChallenge,
  onGoHome,
}: ChallengePanelProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [dismissedClearBanner, setDismissedClearBanner] = useState(false);
  const [gradePhase, setGradePhase] = useState<GradeAnimationPhase>('idle');
  const [scanRowIndex, setScanRowIndex] = useState<number>(-1);
  const lastAnimatedRunRef = useRef<number>(0);

  useEffect(() => {
    setDismissedClearBanner(false);
  }, [challenge.id, gradeRunId]);

  // Trigger smooth step-by-step truth-table sweep when a new grading run completes
  useEffect(() => {
    if (!gradeResult) {
      setGradePhase('idle');
      setScanRowIndex(-1);
      return;
    }

    // If restored or already animated for this runId, show final immediately
    if (gradeRunId === 0 || gradeRunId === lastAnimatedRunRef.current) {
      setGradePhase('done');
      setScanRowIndex(gradeResult.rows.length);
      return;
    }

    lastAnimatedRunRef.current = gradeRunId;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const totalRows = gradeResult.rows.length;
    if (prefersReducedMotion || totalRows === 0) {
      setGradePhase('done');
      setScanRowIndex(totalRows);
      return;
    }

    // Cap total sweep between ~240ms and ~780ms so grading feels crisp and responsive
    const stepMs = Math.min(70, Math.max(38, Math.round(760 / totalRows)));
    setGradePhase('scanning');
    setScanRowIndex(0);

    let current = 0;
    const intervalId = window.setInterval(() => {
      current += 1;
      if (current >= totalRows) {
        window.clearInterval(intervalId);
        setScanRowIndex(totalRows);
        setGradePhase('done');
      } else {
        setScanRowIndex(current);
      }
    }, stepMs);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [gradeResult, gradeRunId]);

  const restrictionLabel = useMemo(
    () => getChallengeRestrictionLabel(challenge),
    [challenge],
  );

  const prevChallenge = useMemo(
    () => getPreviousChallenge(challenge.id),
    [challenge.id],
  );

  const nextChallenge = useMemo(
    () => getNextChallenge(challenge.id),
    [challenge.id],
  );

  const stageCode = useMemo(() => getStageCode(challenge), [challenge]);
  const nextStageCode = useMemo(
    () => (nextChallenge ? getStageCode(nextChallenge) : null),
    [nextChallenge],
  );
  const worldTheme = WORLD_THEMES[challenge.level];
  const WorldIcon = worldTheme.icon;

  // Build preview truth table rows even before the first grading run
  const previewRows = useMemo(() => {
    const count = 1 << challenge.inputs.length;
    const rows: Array<{
      inputs: Record<string, 0 | 1>;
      expected: Record<string, 0 | 1>;
    }> = [];
    for (let mask = 0; mask < count; mask++) {
      const inputs: Record<string, 0 | 1> = {};
      for (let i = 0; i < challenge.inputs.length; i++) {
        inputs[challenge.inputs[i].id] = ((mask >> (challenge.inputs.length - 1 - i)) & 1) as 0 | 1;
      }
      rows.push({
        inputs,
        expected: challenge.expectedOutputs(inputs),
      });
    }
    return rows;
  }, [challenge]);

  const firstFailedRow = useMemo(() => {
    if (!gradeResult || gradeResult.passed) return null;
    return gradeResult.rows.find((r) => !r.passed) ?? null;
  }, [gradeResult]);

  const isScanning = gradePhase === 'scanning' && gradeResult !== null;
  const showFinalResult = gradeResult !== null && gradePhase === 'done';

  const isRowActiveOnCanvas = (inputs: Record<string, 0 | 1>) =>
    challenge.inputs.every((pin) => (activeInputPattern[pin.id] ?? 0) === inputs[pin.id]);

  const renderFloatingClearNextBar = () => {
    if (!showFinalResult || !gradeResult?.passed || dismissedClearBanner) {
      return null;
    }
    if (!nextChallenge && !onGoHome) {
      return null;
    }
    return (
      <div
        data-testid="challenge-clear-next-banner"
        className="animate-palette-enter absolute bottom-16 lg:bottom-[calc(1.25rem+var(--safe-bottom))] left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 surface-floating border border-[#1D9A61] dark:border-[#2CC47F] rounded-xl pl-3.5 pr-2 py-2 max-w-[calc(100%-1.5rem-var(--safe-left)-var(--safe-right))] shadow-md"
      >
        <div className="flex items-center gap-2 min-w-0">
          <CheckCircle2
            className="w-4.5 h-4.5 text-[#1D9A61] dark:text-[#2CC47F] shrink-0"
            strokeWidth={1.85}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap">
                {nextChallenge ? `STAGE ${stageCode} クリア！` : '最終ステージ制覇！'}
              </span>
              <span className="flex items-center gap-0.5">
                {[1, 2, 3].map((idx) => (
                  <Star
                    key={idx}
                    strokeWidth={1.75}
                    className={`w-3.5 h-3.5 ${
                      idx <= gradeResult.stars
                        ? 'text-[#E59A1A] fill-current'
                        : 'text-[var(--text-muted)] opacity-30'
                    }`}
                  />
                ))}
              </span>
            </div>
            <div className="hidden sm:block text-[11px] text-[var(--text-secondary)] truncate max-w-[220px]">
              {nextChallenge
                ? `次は ${nextStageCode}「${nextChallenge.title}」`
                : `全${CHALLENGES.length}ステージの最終課題を達成しました`}
            </div>
          </div>
        </div>

        {nextChallenge ? (
          <a
            href={getChallengePath(nextChallenge.slug)}
            data-testid="challenge-clear-next-cta"
            onClick={(e: React.MouseEvent<HTMLAnchorElement>) => {
              if (!isPlainLeftClick(e)) return;
              e.preventDefault();
              onOpenNextChallenge(nextChallenge.id);
            }}
            className="h-9 px-3.5 rounded-lg bg-[#1D9A61] hover:bg-[#178251] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap no-underline transition-colors shrink-0"
          >
            <span>次の課題へ進む</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
          </a>
        ) : onGoHome ? (
          <button
            type="button"
            data-testid="challenge-clear-home-cta"
            onClick={onGoHome}
            className="h-9 px-3.5 rounded-lg bg-[#1D9A61] hover:bg-[#178251] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors shrink-0 cursor-pointer"
          >
            <span>ステージ一覧へ</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
          </button>
        ) : null}

        <button
          type="button"
          onClick={() => setDismissedClearBanner(true)}
          aria-label="閉じる"
          className="h-7 w-7 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" strokeWidth={1.75} />
        </button>
      </div>
    );
  };

  if (collapsed) {
    return (
      <>
        <div
          data-testid="challenge-panel-collapsed"
          className="absolute top-[var(--editor-overlay-top)] right-[calc(0.75rem+var(--safe-right))] z-20 flex items-center gap-1.5"
        >
          <button
            type="button"
            data-testid="challenge-grade-btn"
            onClick={() => {
              setCollapsed(false);
              onGrade();
            }}
            className="h-9 px-3.5 rounded-lg bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-text)] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>採点する</span>
          </button>
          <button
            type="button"
            data-testid="challenge-panel-toggle"
            aria-expanded="false"
            onClick={() => setCollapsed(false)}
            className="h-9 px-3.5 rounded-lg surface-floating border border-[var(--border-strong)] hover:bg-[var(--surface-hover)] text-xs font-semibold text-[var(--text-primary)] flex items-center gap-2 transition-colors cursor-pointer"
          >
            <span>課題パネルを開く</span>
            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          </button>
        </div>
        {renderFloatingClearNextBar()}
      </>
    );
  }

  return (
    <>
      <aside
        data-testid="challenge-panel"
        aria-label="課題ミッションと自動採点パネル"
        className="absolute top-[var(--editor-overlay-top)] right-[calc(0.75rem+var(--safe-right))] z-20 w-[min(324px,calc(100%-1.5rem-var(--safe-left)-var(--safe-right)))] xl:w-[344px] max-h-[calc(100%-var(--editor-overlay-top)-0.75rem)] lg:max-h-[calc(100%-var(--editor-overlay-top)-0.75rem-var(--safe-bottom))] surface-floating rounded-xl border border-[var(--border-strong)] flex flex-col overflow-hidden"
      >
      {/* Header with World Icon, Stage Code, Quick Prev/Next Switcher & Stars */}
      <div className="px-3.5 py-2.5 border-b border-[var(--border-divider)] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex h-8 w-8 rounded-lg bg-[var(--surface-recessed)] ring-1 ring-inset ring-[var(--border-divider)] items-center justify-center shrink-0">
            <WorldIcon
              className={`w-4 h-4 ${worldTheme.iconColor}`}
              strokeWidth={1.75}
            />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[10.5px] font-mono-tabular text-[var(--text-muted)]">
              <span className="font-semibold text-[var(--text-secondary)]">
                STAGE {stageCode}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {challenge.order}/{CHALLENGES.length}
              </span>
              {progress.status === 'cleared' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[var(--success-text)] font-medium">
                    クリア
                  </span>
                </>
              )}
            </div>
            <h2 className="text-[13px] font-semibold text-[var(--text-primary)] truncate leading-snug mt-0.5">
              {challenge.title}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {/* Best earned stars */}
          <div
            className="flex items-center gap-0.5 mr-0.5"
            aria-label={`最高評価 ${progress.bestStars} / 3`}
          >
            {[1, 2, 3].map((idx) => (
              <Star
                key={idx}
                strokeWidth={1.75}
                className={`w-3.5 h-3.5 ${
                  idx <= progress.bestStars
                    ? 'text-[#E59A1A] fill-current'
                    : 'text-[var(--text-muted)] opacity-30'
                }`}
              />
            ))}
          </div>

          {/* Flat Linear Prev / Next Stage Quick Switcher */}
          <div className="inline-flex items-center rounded-md bg-[var(--surface-recessed)] ring-1 ring-inset ring-[var(--border-divider)] p-0.5">
            <button
              type="button"
              data-testid="challenge-prev-stage-btn"
              disabled={!prevChallenge}
              aria-label={
                prevChallenge
                  ? `前の課題へ: ${prevChallenge.title}`
                  : '最初の課題です'
              }
              title={
                prevChallenge
                  ? `前の課題: ${getStageCode(prevChallenge)} ${prevChallenge.title}`
                  : '最初の課題です'
              }
              onClick={() => prevChallenge && onOpenNextChallenge(prevChallenge.id)}
              className="h-6 w-6 rounded flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-panel)] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              data-testid="challenge-next-stage-btn"
              disabled={!nextChallenge}
              aria-label={
                nextChallenge
                  ? `次の課題へ: ${nextChallenge.title}`
                  : '最後の課題です'
              }
              title={
                nextChallenge
                  ? `次の課題: ${nextStageCode} ${nextChallenge.title}`
                  : '最後の課題です'
              }
              onClick={() => nextChallenge && onOpenNextChallenge(nextChallenge.id)}
              className="h-6 w-6 rounded flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-panel)] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </div>

          <button
            type="button"
            data-testid="challenge-panel-toggle"
            aria-expanded="true"
            aria-label="課題パネルを折りたたむ"
            title="パネルを折りたたむ"
            onClick={() => setCollapsed(true)}
            className="h-7 w-7 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
          >
            <ChevronUp className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-3.5">
        {/* Mission & Constraints */}
        <div className="space-y-2">
          <p className="text-[12px] text-[var(--text-primary)] leading-relaxed">
            {challenge.mission}
          </p>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-mono-tabular text-[var(--text-secondary)]">
            <span>テーマ: {challenge.concept}</span>
            <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
            <span>条件: {restrictionLabel}</span>
            <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
            <span>
              使用ゲート:{' '}
              <strong
                data-testid="challenge-gate-count"
                className={
                  currentGateCount <= challenge.parGates
                    ? 'text-[var(--text-primary)]'
                    : 'text-[var(--signal-high-text)]'
                }
              >
                {currentGateCount}
              </strong>
              {' / 目標 '}
              {challenge.parGates}
            </span>
          </div>
        </div>

        {/* Primary Grading Action + Secondary Utilities */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="challenge-grade-btn"
              onClick={onGrade}
              className="flex-1 h-9 px-3.5 rounded-lg bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-text)] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              {isScanning ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span className="font-mono-tabular">
                    検証中... ({Math.min(scanRowIndex + 1, gradeResult.totalCount)}/{gradeResult.totalCount})
                  </span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>採点する</span>
                </>
              )}
            </button>

            <button
              type="button"
              data-testid="challenge-save-as-circuit-btn"
              onClick={onSaveAsMyCircuit}
              title="この回路をマイ回路として複製保存"
              aria-label="マイ回路として保存"
              className="h-9 w-9 rounded-lg bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <CopyPlus className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              data-testid="challenge-reset-btn"
              onClick={() => setConfirmingReset((v) => !v)}
              title="配線を初期状態に戻す"
              aria-label="初期状態に戻す"
              className="h-9 w-9 rounded-lg bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          {confirmingReset && (
            <div
              data-testid="challenge-reset-confirm"
              className="p-2.5 rounded-lg bg-[var(--surface-recessed)] border border-[var(--border-subtle)] flex items-center justify-between gap-2 text-[11px]"
            >
              <span className="text-[var(--text-secondary)]">
                配置したゲートと配線を初期化しますか？（ベスト記録は残ります）
              </span>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  data-testid="challenge-reset-confirm-yes"
                  onClick={() => {
                    setConfirmingReset(false);
                    onResetChallenge();
                  }}
                  className="h-7 px-2.5 rounded-md bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)] font-semibold cursor-pointer"
                >
                  初期化
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingReset(false)}
                  className="h-7 px-2 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  戻る
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Scanning Progress Strip */}
        {isScanning && (
          <div
            data-testid="challenge-grade-scanning"
            className="p-2.5 rounded-lg border border-[var(--brand-primary-border)] bg-[var(--brand-primary-soft)] flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Loader2 className="w-3.5 h-3.5 text-[var(--brand-primary-text)] animate-spin shrink-0" />
              <span className="text-[11.5px] font-semibold text-[var(--text-primary)] truncate">
                全 {gradeResult.totalCount} 通りの入力パターンを検証中...
              </span>
            </div>
            <span className="text-[11px] font-mono-tabular font-semibold text-[var(--brand-primary-text)] shrink-0">
              {Math.min(scanRowIndex + 1, gradeResult.totalCount)}/{gradeResult.totalCount}
            </span>
          </div>
        )}

        {/* Grading Result Banner */}
        {showFinalResult && (
          <div
            key={`grade-result-${gradeRunId}`}
            data-testid="challenge-grade-result"
            data-passed={gradeResult.passed ? 'true' : 'false'}
            className={`relative overflow-hidden p-3 rounded-lg border space-y-2 ${
              gradeResult.passed
                ? 'bg-[var(--success-bg)] border-[var(--success-border)]'
                : 'bg-[var(--danger-bg)] border-[var(--danger-border)] animate-grade-shake'
            }`}
          >
            {/* Subtle radial spark celebration on clear */}
            {gradeResult.passed && gradeRunId > 0 && (
              <svg
                aria-hidden="true"
                viewBox="0 0 120 120"
                className="w-24 h-24 absolute -top-5 -right-5 animate-celebrate-burst"
              >
                <g stroke="#35B878" strokeWidth="2.5" strokeLinecap="round" opacity="0.7">
                  <line x1="60" y1="12" x2="60" y2="26" />
                  <line x1="60" y1="94" x2="60" y2="108" />
                  <line x1="12" y1="60" x2="26" y2="60" />
                  <line x1="94" y1="60" x2="108" y2="60" />
                </g>
                <g stroke="#F2C94C" strokeWidth="2.5" strokeLinecap="round" opacity="0.85">
                  <line x1="26" y1="26" x2="36" y2="36" />
                  <line x1="84" y1="84" x2="94" y2="94" />
                  <line x1="94" y1="26" x2="84" y2="36" />
                  <line x1="36" y1="84" x2="26" y2="94" />
                </g>
              </svg>
            )}

            <div className="relative flex items-start justify-between gap-2">
              <div className="flex items-start gap-2 min-w-0">
                {gradeResult.passed ? (
                  <CheckCircle2 className="w-4 h-4 text-[var(--success-text)] shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-4 h-4 text-[var(--danger-text)] shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div
                    className={`text-xs font-semibold ${
                      gradeResult.passed
                        ? 'text-[var(--success-text)]'
                        : 'text-[var(--danger-text)]'
                    }`}
                  >
                    {gradeResult.passed ? '合格・クリア！' : '不一致が見つかりました'}
                  </div>
                  <p className="text-[11.5px] text-[var(--text-primary)] leading-snug mt-0.5">
                    {gradeResult.summaryMessage}
                  </p>
                </div>
              </div>

              {gradeResult.passed && (
                <div
                  data-testid="challenge-grade-stars"
                  className="flex items-center gap-0.5 shrink-0 pt-0.5"
                >
                  {[1, 2, 3].map((idx) => {
                    const earned = idx <= gradeResult.stars;
                    return (
                      <Star
                        key={idx}
                        style={
                          earned
                            ? ({
                                '--star-delay': `${(idx - 1) * 95}ms`,
                              } as React.CSSProperties)
                            : undefined
                        }
                        className={`w-4 h-4 ${
                          earned
                            ? 'text-[var(--signal-high-text)] fill-current animate-star-pop'
                            : 'text-[var(--text-muted)] opacity-30'
                        }`}
                      />
                    );
                  })}
                </div>
              )}
            </div>

            <p className="relative text-[10.5px] text-[var(--text-secondary)] leading-relaxed">
              {gradeResult.starExplanation}
            </p>

            {isDirtySinceGrade && (
              <p className="relative text-[10.5px] text-[var(--signal-high-text)] font-medium">
                回路が編集されました — 再度「採点する」で最新結果を検証できます
              </p>
            )}

            {/* One-click jump to first failed pattern */}
            {!gradeResult.passed && firstFailedRow && (
              <div className="relative pt-1">
                <button
                  type="button"
                  data-testid="challenge-jump-first-fail-btn"
                  onClick={() => onApplyInputPattern(firstFailedRow.inputs)}
                  className="h-8 px-3 rounded-md bg-[var(--surface-panel)] hover:bg-[var(--surface-hover)] border border-[var(--danger-border)] text-[11.5px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Crosshair className="w-3.5 h-3.5 text-[var(--danger-text)] shrink-0" />
                  <span>最初の不一致パターンをキャンバスで確認</span>
                </button>
              </div>
            )}

            {gradeResult.passed && nextChallenge ? (
              <div className="relative pt-1.5">
                <a
                  href={getChallengePath(nextChallenge.slug)}
                  data-testid="challenge-next-btn"
                  onClick={(e: React.MouseEvent<HTMLAnchorElement>) => {
                    if (!isPlainLeftClick(e)) return;
                    e.preventDefault();
                    onOpenNextChallenge(nextChallenge.id);
                  }}
                  className="w-full h-9 px-3.5 rounded-lg bg-[#1D9A61] hover:bg-[#178251] text-white text-xs font-semibold flex items-center justify-between gap-2 no-underline transition-colors"
                >
                  <span className="truncate">
                    次へ: {nextStageCode} {nextChallenge.title}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
                </a>
              </div>
            ) : gradeResult.passed && !nextChallenge && onGoHome ? (
              <div className="relative pt-1.5">
                <button
                  type="button"
                  data-testid="challenge-all-clear-home-btn"
                  onClick={onGoHome}
                  className="w-full h-9 px-3.5 rounded-lg bg-[#1D9A61] hover:bg-[#178251] text-white text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer"
                >
                  <span className="truncate">
                    全{CHALLENGES.length}ステージ制覇 · 一覧へ戻る
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
                </button>
              </div>
            ) : null}
          </div>
        )}

        {/* Post-Clear Educational Explanation */}
        {(showFinalResult && gradeResult.passed || progress.status === 'cleared') && (
          <div
            data-testid="challenge-explanation"
            className="p-2.5 rounded-lg bg-[var(--surface-recessed)] border border-[var(--border-divider)] space-y-1"
          >
            <div className="flex items-center gap-1.5 text-[10.5px] font-semibold text-[var(--text-secondary)]">
              <BookOpen className="w-3.5 h-3.5 text-[var(--signal-high-text)] shrink-0" />
              <span>解説・ポイント（{challenge.concept}）</span>
            </div>
            <p className="text-[11.5px] text-[var(--text-primary)] leading-relaxed">
              {challenge.explanation}
            </p>
          </div>
        )}

        {/* Interactive Truth Table (click any row to load inputs onto canvas) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[11px] font-semibold text-[var(--text-secondary)]">
              真理値表（行をクリックで入力再現）
            </h3>
            {gradeResult && (
              <span className="text-[10.5px] font-mono-tabular text-[var(--text-muted)]">
                {isScanning
                  ? `検証中 ${Math.min(scanRowIndex + 1, gradeResult.totalCount)}/${gradeResult.totalCount}`
                  : `${gradeResult.passedCount}/${gradeResult.totalCount} 一致`}
              </span>
            )}
          </div>

          <div className="rounded-lg border border-[var(--border-divider)] overflow-hidden bg-[var(--surface-recessed)]">
            <div className="max-h-[224px] overflow-auto">
              <table
                data-testid="challenge-truth-table"
                className="w-full text-[11px] font-mono-tabular border-collapse"
              >
                <thead className="sticky top-0 z-10 bg-[var(--surface-panel)] border-b border-[var(--border-divider)] text-[var(--text-muted)]">
                  {gradeResult && challenge.outputs.length >= 2 ? (
                    <>
                      <tr className="border-b border-[var(--border-divider)] text-[9.5px]">
                        <th
                          colSpan={challenge.inputs.length}
                          className="py-1 px-1.5 text-center font-medium"
                        >
                          入力
                        </th>
                        <th className="py-1 px-0.5 text-center font-normal text-[var(--border-strong)]">
                          →
                        </th>
                        <th
                          colSpan={challenge.outputs.length}
                          className="py-1 px-1.5 text-center font-medium text-[var(--text-secondary)] border-l border-[var(--border-divider)]"
                        >
                          期待
                        </th>
                        <th
                          colSpan={challenge.outputs.length}
                          className="py-1 px-1.5 text-center font-medium text-[var(--text-primary)] border-l border-[var(--border-divider)]"
                        >
                          実測
                        </th>
                        <th
                          rowSpan={2}
                          className="py-1 px-1.5 text-center font-medium border-l border-[var(--border-divider)] whitespace-nowrap"
                        >
                          判定
                        </th>
                      </tr>
                      <tr>
                        {challenge.inputs.map((pin) => (
                          <th
                            key={pin.id}
                            className="py-1 px-1 text-center font-medium whitespace-nowrap"
                          >
                            {pin.label}
                          </th>
                        ))}
                        <th className="py-1 px-0.5 text-center font-normal text-[var(--border-strong)]" />
                        {challenge.outputs.map((pin, idx) => (
                          <th
                            key={pin.id}
                            className={`py-1 px-1 text-center font-medium text-[var(--text-secondary)] whitespace-nowrap ${
                              idx === 0 ? 'border-l border-[var(--border-divider)]' : ''
                            }`}
                          >
                            {pin.label}
                          </th>
                        ))}
                        {challenge.outputs.map((pin, idx) => (
                          <th
                            key={`act_${pin.id}`}
                            className={`py-1 px-1 text-center font-medium text-[var(--text-primary)] whitespace-nowrap ${
                              idx === 0 ? 'border-l border-[var(--border-divider)]' : ''
                            }`}
                          >
                            {pin.label}
                          </th>
                        ))}
                      </tr>
                    </>
                  ) : (
                    <tr>
                      {challenge.inputs.map((pin) => (
                        <th
                          key={pin.id}
                          className="py-1.5 px-1.5 text-center font-medium whitespace-nowrap"
                        >
                          {pin.label}
                        </th>
                      ))}
                      <th className="py-1.5 px-1 text-center font-normal text-[var(--border-strong)]">
                        →
                      </th>
                      {challenge.outputs.map((pin) => (
                        <th
                          key={pin.id}
                          className="py-1.5 px-1.5 text-center font-medium text-[var(--text-secondary)] whitespace-nowrap"
                        >
                          {pin.label}
                          {gradeResult ? ' 期待' : ''}
                        </th>
                      ))}
                      {gradeResult &&
                        challenge.outputs.map((pin) => (
                          <th
                            key={`act_${pin.id}`}
                            className="py-1.5 px-1.5 text-center font-medium text-[var(--text-primary)] whitespace-nowrap"
                          >
                            {pin.label} 実測
                          </th>
                        ))}
                      {gradeResult && (
                        <th className="py-1.5 px-1.5 text-center font-medium whitespace-nowrap">
                          判定
                        </th>
                      )}
                    </tr>
                  )}
                </thead>
                <tbody>
                  {previewRows.map((row, rowIdx) => {
                    const gradedRow = gradeResult?.rows[rowIdx] ?? null;
                    const rowRevealed = !isScanning || rowIdx <= scanRowIndex;
                    const isCurrentlyScanning = isScanning && rowIdx === scanRowIndex;
                    const active = isRowActiveOnCanvas(row.inputs);
                    const rowFailed = rowRevealed && gradedRow !== null && !gradedRow.passed;
                    return (
                      <tr
                        key={rowIdx}
                        data-testid={`challenge-truth-row-${rowIdx}`}
                        onClick={() => onApplyInputPattern(row.inputs)}
                        title="クリックしてこの入力パターンをキャンバスへ適用"
                        className={`border-b last:border-b-0 border-[var(--border-divider)] transition-colors cursor-pointer ${
                          isCurrentlyScanning
                            ? 'bg-[var(--brand-primary-soft)] animate-grade-scan'
                            : active
                              ? 'bg-[var(--signal-high-bg)]'
                              : rowFailed
                                ? 'bg-[var(--danger-bg)]/60 hover:bg-[var(--danger-bg)]'
                                : 'hover:bg-[var(--surface-hover)]'
                        } ${!rowRevealed ? 'opacity-45' : ''}`}
                      >
                        {challenge.inputs.map((pin) => {
                          const v = row.inputs[pin.id];
                          return (
                            <td
                              key={pin.id}
                              className={`py-1.5 px-1.5 text-center ${
                                v === 1
                                  ? 'text-[var(--signal-high-text)] font-semibold'
                                  : 'text-[var(--text-secondary)]'
                              }`}
                            >
                              {v}
                            </td>
                          );
                        })}
                        <td className="py-1.5 px-1 text-center text-[var(--text-muted)]">
                          ·
                        </td>
                        {challenge.outputs.map((pin) => {
                          const v = row.expected[pin.id];
                          return (
                            <td
                              key={pin.id}
                              className={`py-1.5 px-1.5 text-center ${
                                v === 1
                                  ? 'text-[var(--text-primary)] font-semibold'
                                  : 'text-[var(--text-muted)]'
                              }`}
                            >
                              {v}
                            </td>
                          );
                        })}
                        {gradedRow &&
                          challenge.outputs.map((pin) => {
                            if (!rowRevealed) {
                              return (
                                <td
                                  key={`act_${pin.id}`}
                                  className="py-1.5 px-1.5 text-center text-[var(--text-muted)]"
                                >
                                  —
                                </td>
                              );
                            }
                            const act = gradedRow.actual[pin.id];
                            const exp = gradedRow.expected[pin.id];
                            const match = act === exp && !gradedRow.hasCycle;
                            return (
                              <td
                                key={`act_${pin.id}`}
                                className={`py-1.5 px-1.5 text-center font-semibold ${
                                  match
                                    ? 'text-[var(--success-text)]'
                                    : 'text-[var(--danger-text)]'
                                }`}
                              >
                                {gradedRow.hasCycle ? '!' : act}
                              </td>
                            );
                          })}
                        {gradedRow && (
                          <td className="py-1.5 px-1.5 text-center">
                            {!rowRevealed ? (
                              <span className="text-[var(--text-muted)]">·</span>
                            ) : gradedRow.passed ? (
                              <Check
                                className="w-3.5 h-3.5 text-[var(--success-text)] mx-auto"
                                aria-label="一致"
                              />
                            ) : (
                              <X
                                className="w-3.5 h-3.5 text-[var(--danger-text)] mx-auto"
                                aria-label="不一致"
                              />
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Two-Stage Progressive Hints */}
        <div className="pt-1 border-t border-[var(--border-divider)] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[11px] font-semibold text-[var(--text-secondary)] inline-flex items-center gap-1.5">
              <Lightbulb className="w-3.5 h-3.5 text-[var(--signal-high-text)]" />
              <span>段階ヒント</span>
            </h3>
            <span className="text-[10px] text-[var(--text-muted)] font-mono-tabular">
              {progress.hintsRevealed}/2 表示中
            </span>
          </div>

          {progress.hintsRevealed >= 1 ? (
            <div
              data-testid="challenge-hint-1"
              className="p-2.5 rounded-lg bg-[var(--surface-recessed)] border border-[var(--border-divider)] space-y-1"
            >
              <div className="text-[10.5px] font-semibold text-[var(--text-secondary)]">
                ヒント 1（考え方）
              </div>
              <p className="text-[11.5px] text-[var(--text-primary)] leading-relaxed">
                {challenge.hints[0]}
              </p>
            </div>
          ) : (
            <button
              type="button"
              data-testid="challenge-reveal-hint-1"
              onClick={() => onRevealHint(1)}
              className="w-full h-8 px-3 rounded-lg bg-[var(--surface-recessed)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] text-[11.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-between transition-colors cursor-pointer"
            >
              <span>ヒント 1（考え方のきっかけ）を見る</span>
              <span className="text-[10px] text-[var(--text-muted)]">★3 維持</span>
            </button>
          )}

          {progress.hintsRevealed >= 2 ? (
            <div
              data-testid="challenge-hint-2"
              className="p-2.5 rounded-lg bg-[var(--surface-recessed)] border border-[var(--border-divider)] space-y-1"
            >
              <div className="text-[10.5px] font-semibold text-[var(--signal-high-text)]">
                ヒント 2（具体的な構成）
              </div>
              <p className="text-[11.5px] text-[var(--text-primary)] leading-relaxed">
                {challenge.hints[1]}
              </p>
            </div>
          ) : progress.hintsRevealed >= 1 ? (
            <button
              type="button"
              data-testid="challenge-reveal-hint-2"
              onClick={() => onRevealHint(2)}
              className="w-full h-8 px-3 rounded-lg bg-[var(--surface-recessed)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] text-[11.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-between transition-colors cursor-pointer"
            >
              <span>ヒント 2（具体的な構成）を見る</span>
              <span className="text-[10px] text-[var(--text-muted)]">最大 ★2</span>
            </button>
          ) : null}
        </div>
      </div>
      </aside>
      {renderFloatingClearNextBar()}
    </>
  );
}
