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
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
    >
      <div className="w-full sm:max-w-lg max-h-[88vh] bg-[#131822] border border-white/12 rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-4 shrink-0">
          <h2 id="help-modal-title" className="text-base font-bold text-slate-100">
            はじめての使い方ガイド
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/5 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {/* 3-step quick start */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-400">
              回路を作る 3 ステップ
            </h3>
            <div className="space-y-2 text-xs text-slate-200 leading-relaxed">
              <div className="rounded-xl bg-[#0B0E14]/70 border border-white/8 p-3">
                <span className="font-bold text-sky-400">1. 部品を置く：</span>
                画面下のパレットをタップ（または上へドラッグ）して INPUT・ゲート・OUTPUT を置きます。
              </div>
              <div className="rounded-xl bg-[#0B0E14]/70 border border-white/8 p-3">
                <span className="font-bold text-sky-400">2. 線をつなぐ・つなぎかえる：</span>
                端子（○）をタップしてから、つなぎたい部品または端子をタップします（ドラッグ接続も可）。線をつなぎかえたい時は、線をタップして両端の青い丸（●）をドラッグまたはタップするだけです。
              </div>
              <div className="rounded-xl bg-[#0B0E14]/70 border border-white/8 p-3">
                <span className="font-bold text-emerald-400">3. 動かして確かめる：</span>
                INPUT スイッチをタップすると 0 / 1 が切り替わり、信号が緑色に光って OUTPUT の結果がリアルタイムに変わります。
              </div>
              <div className="rounded-xl bg-[#0B0E14]/70 border border-white/8 p-3">
                <span className="font-bold text-sky-400">4. メモ枠・1ブロック化：</span>
                複数選択して「メモ枠」で囲むと機能のメモを残せます。「1ブロック化」で複数の部品を1つの部品にまとめることもできます。
              </div>
            </div>
          </div>

          {/* Logic gate dictionary */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-400">
              部品と論理ゲートの一覧
            </h3>
            <div className="divide-y divide-white/8 rounded-2xl border border-white/10 bg-[#0B0E14]/60 overflow-hidden">
              {GATE_ORDER.map((type) => {
                const def = GATE_DEFINITIONS[type];
                return (
                  <div key={type} className="p-3 flex items-center gap-3">
                    <div className="w-11 h-8 rounded-lg bg-[#1A2130] border border-white/8 flex items-center justify-center shrink-0">
                      <GateSymbol
                        type={type}
                        width={34}
                        height={22}
                        strokeColor={
                          type === 'INPUT'
                            ? '#34D399'
                            : type === 'OUTPUT'
                              ? '#38BDF8'
                              : '#CBD5E1'
                        }
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-100">
                        {def.japaneseName}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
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
