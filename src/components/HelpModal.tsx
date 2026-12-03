import { X } from 'lucide-react';
import type { ThemeMode } from '../types/circuit';
import { GATE_DEFINITIONS, GATE_ORDER } from '../utils/gates';
import { CANVAS_THEMES } from '../utils/theme';
import { GateSymbol } from './GateSymbol';

interface HelpModalProps {
  isOpen: boolean;
  theme: ThemeMode;
  onClose: () => void;
}

export function HelpModal({ isOpen, theme, onClose }: HelpModalProps) {
  if (!isOpen) return null;
  const palette = CANVAS_THEMES[theme];

  return (
    <div
      className="fixed inset-0 z-50 bg-[var(--scrim)] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[88vh] surface-floating border border-[var(--border-subtle)] rounded-t-2xl sm:rounded-xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-4 shrink-0">
          <h2
            id="help-modal-title"
            className="text-[15px] font-semibold text-[var(--text-primary)]"
          >
            使い方ガイド
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="h-8 w-8 rounded-md flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-4 overflow-y-auto space-y-6">
          <div className="p-3.5 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-subtle)] space-y-1">
            <h3 className="text-xs font-semibold text-[var(--text-primary)]">
              LogiGrid について
            </h3>
            <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed">
              高校「情報I」・大学・技術研修向けの無料ブラウザ論理回路シミュレータです。登録不要・広告なしで動作し、作成した回路は端末内に保存されるほか、JSONファイルでの書き出し・読み込みにも対応しています。
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-[var(--text-primary)]">
              基本の操作
            </h3>
            <ol className="divide-y divide-[var(--border-divider)] border-y border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] leading-relaxed">
              <li className="py-2.5">
                <span className="font-semibold text-[var(--text-primary)]">1. 部品を置く：</span>
                画面下のパレットをタップ（または上へドラッグ）して部品を配置します。
              </li>
              <li className="py-2.5">
                <span className="font-semibold text-[var(--text-primary)]">2. 線をつなぐ・引きはがす：</span>
                端子（○）をタップまたはドラッグして接続します。すでに線がつながった入力端子や選択中の端点ハンドルを空きスペースへドラッグすると、配線を引きはがして外せます。
              </li>
              <li className="py-2.5">
                <span className="font-semibold text-[var(--text-primary)]">3. 動かして確かめる：</span>
                INPUT スイッチをタップすると 0 / 1 が切り替わり、信号が点灯して出力がリアルタイムに変化します。
              </li>
              <li className="py-2.5">
                <span className="font-semibold text-[var(--text-primary)]">4. 大規模回路の整理：</span>
                複数選択して「メモ枠」で区切るか、「1ブロック化」→「マイICに保存」で再利用できます。Ctrl+K で部品検索もできます。
              </li>
            </ol>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-[var(--text-primary)]">
              部品と論理ゲートの一覧
            </h3>
            <div className="divide-y divide-[var(--border-divider)] border-t border-[var(--border-subtle)]">
              {GATE_ORDER.map((type) => {
                const def = GATE_DEFINITIONS[type];
                return (
                  <div key={type} className="py-2.5 flex items-center gap-3">
                    <div className="w-11 h-8 rounded-md bg-[var(--surface-elevated)] border border-[var(--border-strong)] flex items-center justify-center shrink-0">
                      <GateSymbol
                        type={type}
                        width={34}
                        height={22}
                        strokeColor={
                          type === 'INPUT' || type === 'CLOCK'
                            ? palette.signalHigh
                            : palette.gateSymbolIdle
                        }
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--text-primary)]">
                        {def.japaneseName}
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-snug">
                        {def.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
