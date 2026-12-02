import { X } from 'lucide-react';
import { GATE_DEFINITIONS, GATE_ORDER } from '../utils/gates';
import { GateSymbol } from './GateSymbol';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function HelpModal({ isOpen, onClose }: HelpModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[88vh] surface-floating border border-[#27272A] rounded-t-2xl sm:rounded-xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-[#27272A] flex items-center justify-between gap-4 shrink-0">
          <h2 id="help-modal-title" className="text-[15px] font-semibold text-zinc-100">
            使い方ガイド
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="h-8 w-8 rounded-md flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-[#232327] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-4 overflow-y-auto space-y-6">
          {/* Quick start steps (flat hairline list, zero nested boxes) */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-zinc-200">
              基本の操作
            </h3>
            <ol className="divide-y divide-[#232327] border-y border-[#27272A] text-xs text-zinc-300 leading-relaxed">
              <li className="py-2.5">
                <span className="font-semibold text-zinc-100">1. 部品を置く：</span>
                画面下のパレットをタップ（または上へドラッグ）して部品を配置します。
              </li>
              <li className="py-2.5">
                <span className="font-semibold text-zinc-100">2. 線をつなぐ・引きはがす：</span>
                端子（○）をタップ（またはドラッグ）して接続します。すでに線がつながった入力端子や選択中の端点ハンドルを空きスペースへドラッグすると、配線を引きはがして外せます。
              </li>
              <li className="py-2.5">
                <span className="font-semibold text-zinc-100">3. 動かして確かめる：</span>
                INPUT スイッチをタップすると 0 / 1 が切り替わり、信号が点灯して出力がリアルタイムに変化します。
              </li>
              <li className="py-2.5">
                <span className="font-semibold text-zinc-100">4. 大規模回路の整理：</span>
                複数選択して「メモ枠」で区切るか、「1ブロック化」→「マイICに保存」で再利用できます。Ctrl+K で部品検索もできます。
              </li>
            </ol>
          </div>

          {/* Logic gate dictionary */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-zinc-200">
              部品と論理ゲートの一覧
            </h3>
            <div className="divide-y divide-[#232327] border-t border-[#27272A]">
              {GATE_ORDER.map((type) => {
                const def = GATE_DEFINITIONS[type];
                return (
                  <div key={type} className="py-2.5 flex items-center gap-3">
                    <div className="w-11 h-8 rounded-md bg-[#202024] border border-[#2E2E34] flex items-center justify-center shrink-0">
                      <GateSymbol
                        type={type}
                        width={34}
                        height={22}
                        strokeColor={
                          type === 'INPUT' || type === 'CLOCK'
                            ? '#F59E0B'
                            : '#D4D4D8'
                        }
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-zinc-100">
                        {def.japaneseName}
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-0.5 leading-snug">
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
