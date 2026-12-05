import { X } from 'lucide-react';
import type { ThemeMode } from '../types/circuit';
import { GATE_DEFINITIONS, GATE_ORDER } from '../utils/gates';
import {
  CANVAS_THEMES,
  ROLE_CATEGORY_META,
  getGateVisualCategory,
  type GateVisualCategory,
} from '../utils/theme';
import { GateSymbol } from './GateSymbol';

interface HelpModalProps {
  isOpen: boolean;
  theme: ThemeMode;
  onClose: () => void;
}

const ROLE_LEGEND_ORDER: GateVisualCategory[] = [
  'input',
  'output',
  'logic',
  'processing',
  'memory',
  'control',
  'custom',
];

export function HelpModal({ isOpen, theme, onClose }: HelpModalProps) {
  if (!isOpen) return null;
  const palette = CANVAS_THEMES[theme];

  return (
    <div
      className="fixed inset-0 z-50 bg-[var(--scrim)] flex items-end sm:items-center justify-center pt-[var(--safe-top)] px-0 pb-0 sm:pt-[calc(1rem+var(--safe-top))] sm:pb-[calc(1rem+var(--safe-bottom))] sm:pl-[calc(1rem+var(--safe-left))] sm:pr-[calc(1rem+var(--safe-right))]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[min(88dvh,calc(100dvh-var(--safe-top)-0.75rem))] sm:max-h-[calc(100dvh-2rem-var(--safe-top)-var(--safe-bottom))] pl-[var(--safe-left)] pr-[var(--safe-right)] sm:pl-0 sm:pr-0 surface-floating border border-[var(--border-subtle)] rounded-t-2xl sm:rounded-xl flex flex-col overflow-hidden"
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

        <div className="px-5 pt-4 pb-[calc(1rem+var(--safe-bottom))] sm:pb-4 overflow-y-auto space-y-6">
          <div className="p-3.5 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-subtle)] space-y-1">
            <h3 className="text-xs font-semibold text-[var(--text-primary)]">
              LogiGrid について
            </h3>
            <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed">
              ブラウザ上で論理回路を設計・検証できるシミュレータです。複数の部品をまとめてオリジナル回路（マイIC）として保存し、再利用したり内部回路を編集したりできます。
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-[var(--text-primary)]">
              役割別カラー
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {ROLE_LEGEND_ORDER.map((role) => {
                const meta = ROLE_CATEGORY_META[role];
                return (
                  <div
                    key={role}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-subtle)]"
                  >
                    <span
                      className="w-3.5 h-3.5 rounded shrink-0 border border-black/10"
                      style={{ backgroundColor: meta.hex }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="text-[11.5px] font-semibold text-[var(--text-primary)] leading-tight truncate">
                        {meta.labelJa}
                      </div>
                      <div className="text-[10px] font-mono text-[var(--text-muted)] leading-tight truncate">
                        {meta.code}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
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
                <span className="font-semibold text-[var(--text-primary)]">2. 線をつなぐ・中継点で分岐：</span>
                端子（○）をタップまたはドラッグして接続します。信号が1の配線はオレンジ色に点灯します。配線をダブルクリックすると中継点を追加できます。
              </li>
              <li className="py-2.5">
                <span className="font-semibold text-[var(--text-primary)]">3. 動かして確かめる：</span>
                黄色の INPUT スイッチをタップすると 0 / 1 が切り替わり、回路の出力がリアルタイムに更新されます。
              </li>
              <li className="py-2.5">
                <span className="font-semibold text-[var(--text-primary)]">4. オリジナル回路の作成と編集：</span>
                複数部品を選択して「オリジナル回路化」を押すと、入出力端子名を設定して1ブロック化・マイIC保存できます。作成したブロックはダブルクリックで内部回路を開いて編集できます。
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
                const role = getGateVisualCategory(type);
                const catToken = palette.categoryColors[role];
                const roleMeta = ROLE_CATEGORY_META[role];
                return (
                  <div key={type} className="py-2.5 flex items-center gap-3">
                    <div
                      className="w-11 h-8 rounded-md border flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: catToken.blockFill,
                        borderColor: catToken.blockBorder,
                      }}
                    >
                      <GateSymbol
                        type={type}
                        width={34}
                        height={22}
                        strokeColor={catToken.blockIconStroke}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[var(--text-primary)]">
                          {def.japaneseName}
                        </span>
                        <span className="text-[10px] font-mono text-[var(--text-muted)]">
                          {roleMeta.labelJa}
                        </span>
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
