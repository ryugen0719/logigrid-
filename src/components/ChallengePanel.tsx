import type React from 'react';
import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CopyPlus,
  Lightbulb,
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
import {
  CHALLENGES,
  getChallengeRestrictionLabel,
  getNextChallenge,
} from '../utils/challenges';
import { getChallengePath, isPlainLeftClick } from '../utils/routes';

interface ChallengePanelProps {
  challenge: ChallengeDefinition;
  progress: ChallengeProgressRecord;
  currentGateCount: number;
  gradeResult: ChallengeGradeResult | null;
  isDirtySinceGrade: boolean;
  activeInputPattern: Record<string, 0 | 1>;
  onGrade: () => void;
  onRevealHint: (level: 1 | 2) => void;
  onApplyInputPattern: (pattern: Record<string, 0 | 1>) => void;
  onResetChallenge: () => void;
  onSaveAsMyCircuit: () => void;
  onOpenNextChallenge: (challengeId: string) => void;
}

export function ChallengePanel({
  challenge,
  progress,
  currentGateCount,
  gradeResult,
  isDirtySinceGrade,
  activeInputPattern,
  onGrade,
  onRevealHint,
  onApplyInputPattern,
  onResetChallenge,
  onSaveAsMyCircuit,
  onOpenNextChallenge,
}: ChallengePanelProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);

  const restrictionLabel = useMemo(
    () => getChallengeRestrictionLabel(challenge),
    [challenge],
  );

  const nextChallenge = useMemo(
    () => getNextChallenge(challenge.id),
    [challenge.id],
  );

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

  const isRowActiveOnCanvas = (inputs: Record<string, 0 | 1>) =>
    challenge.inputs.every((pin) => (activeInputPattern[pin.id] ?? 0) === inputs[pin.id]);

  if (collapsed) {
    return (
      <div
        data-testid="challenge-panel-collapsed"
        className="absolute top-3 right-3 z-20 flex items-center gap-1.5"
      >
        <button
          type="button"
          data-testid="challenge-grade-btn"
          onClick={onGrade}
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
    );
  }

  return (
    <aside
      data-testid="challenge-panel"
      aria-label="課題ミッションと自動採点パネル"
      className="absolute top-3 right-3 z-20 w-[min(324px,calc(100%-24px))] xl:w-[344px] max-h-[calc(100%-24px)] surface-floating rounded-xl border border-[var(--border-strong)] flex flex-col overflow-hidden"
    >

      {/* Header */}
      <div className="px-3.5 py-2.5 border-b border-[var(--border-divider)] flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[10.5px] font-mono-tabular text-[var(--text-muted)]">
            <span>Lv.{challenge.level}</span>
            <span aria-hidden="true">·</span>
            <span>課題 {challenge.order}/{CHALLENGES.length}</span>
            {progress.status === 'cleared' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[var(--success-text)] font-medium">
                  クリア済み
                </span>
              </>
            )}
          </div>
          <h2 className="text-[13px] font-semibold text-[var(--text-primary)] truncate leading-snug mt-0.5">
            {challenge.title}
          </h2>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {/* Best earned stars */}
          <div
            className="flex items-center gap-0.5 mr-1"
            aria-label={`最高評価 ${progress.bestStars} / 3`}
          >
            {[1, 2, 3].map((idx) => (
              <Star
                key={idx}
                className={`w-3.5 h-3.5 ${
                  idx <= progress.bestStars
                    ? 'text-[var(--signal-high-text)] fill-current'
                    : 'text-[var(--text-muted)] opacity-25'
                }`}
              />
            ))}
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
            <ChevronUp className="w-4 h-4" />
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
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>採点する</span>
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

        {/* Grading Result Banner */}
        {gradeResult && (
          <div
            data-testid="challenge-grade-result"
            data-passed={gradeResult.passed ? 'true' : 'false'}
            className={`p-3 rounded-lg border space-y-2 ${
              gradeResult.passed
                ? 'bg-[var(--success-bg)] border-[var(--success-border)]'
                : 'bg-[var(--danger-bg)] border-[var(--danger-border)]'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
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
                    {gradeResult.passed ? '合格・クリア！' : '不合格'}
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
                  {[1, 2, 3].map((idx) => (
                    <Star
                      key={idx}
                      className={`w-3.5 h-3.5 ${
                        idx <= gradeResult.stars
                          ? 'text-[var(--signal-high-text)] fill-current'
                          : 'text-[var(--text-muted)] opacity-30'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>

            <p className="text-[10.5px] text-[var(--text-secondary)] leading-relaxed">
              {gradeResult.starExplanation}
            </p>

            {isDirtySinceGrade && (
              <p className="text-[10.5px] text-[var(--signal-high-text)] font-medium">
                回路が編集されました — 再度「採点する」で最新結果を検証できます
              </p>
            )}

            {gradeResult.passed && nextChallenge && (
              <div className="pt-1">
                <a
                  href={getChallengePath(nextChallenge.slug)}
                  data-testid="challenge-next-btn"
                  onClick={(e: React.MouseEvent<HTMLAnchorElement>) => {
                    if (!isPlainLeftClick(e)) return;
                    e.preventDefault();
                    onOpenNextChallenge(nextChallenge.id);
                  }}
                  className="h-8 px-3 rounded-md bg-[var(--surface-panel)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] text-[11.5px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 no-underline transition-colors"
                >
                  <span>次の課題へ: {nextChallenge.title}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </a>
              </div>
            )}
          </div>
        )}

        {/* Post-Clear Educational Explanation */}
        {(gradeResult?.passed || progress.status === 'cleared') && (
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
                {gradeResult.passedCount}/{gradeResult.totalCount} 一致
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
                    const active = isRowActiveOnCanvas(row.inputs);
                    const rowFailed = gradedRow !== null && !gradedRow.passed;
                    return (
                      <tr
                        key={rowIdx}
                        data-testid={`challenge-truth-row-${rowIdx}`}
                        onClick={() => onApplyInputPattern(row.inputs)}
                        title="クリックしてこの入力パターンをキャンバスへ適用"
                        className={`border-b last:border-b-0 border-[var(--border-divider)] transition-colors cursor-pointer ${
                          active
                            ? 'bg-[var(--signal-high-bg)]'
                            : rowFailed
                              ? 'bg-[var(--danger-bg)]/60 hover:bg-[var(--danger-bg)]'
                              : 'hover:bg-[var(--surface-hover)]'
                        }`}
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
                            {gradedRow.passed ? (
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
  );
}
