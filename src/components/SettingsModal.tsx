import { RotateCcw, Trash2, X } from 'lucide-react';
import type { AppSettings } from '../types/circuit';

interface SettingsModalProps {
  isOpen: boolean;
  settings: AppSettings;
  onClose: () => void;
  onUpdateSettings: (next: AppSettings) => void;
  onClearCanvas: () => void;
  onRestoreSamples: () => void;
}

export function SettingsModal({
  isOpen,
  settings,
  onClose,
  onUpdateSettings,
  onClearCanvas,
  onRestoreSamples,
}: SettingsModalProps) {
  if (!isOpen) return null;

  const ToggleRow = ({
    id,
    label,
    description,
    checked,
    onChange,
  }: {
    id: string;
    label: string;
    description: string;
    checked: boolean;
    onChange: (val: boolean) => void;
  }) => (
    <div className="flex items-center justify-between gap-4 py-3">
      <div className="min-w-0">
        <label htmlFor={id} className="block text-sm font-medium text-slate-100">
          {label}
        </label>
        <p className="text-xs text-slate-400 mt-0.5">{description}</p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
          checked ? 'bg-emerald-500' : 'bg-slate-700'
        }`}
      >
        <span
          className={`block w-5 h-5 rounded-full bg-white transition-transform transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="w-full sm:max-w-md max-h-[88vh] bg-[#131822] border border-white/12 rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-4 shrink-0">
          <h2 id="settings-modal-title" className="text-base font-bold text-slate-100">
            設定と操作ガイド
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
          {/* Preferences */}
          <div className="divide-y divide-white/8">
            <ToggleRow
              id="setting-snap"
              label="グリッドに合わせる"
              description="部品を20pxドットグリッドに沿って整列します"
              checked={settings.snapToGrid}
              onChange={(snapToGrid) =>
                onUpdateSettings({ ...settings, snapToGrid })
              }
            />
            <ToggleRow
              id="setting-animate"
              label="信号の流れをアニメーション"
              description="値が 1 の配線に信号の進行アニメーションを表示します"
              checked={settings.animateSignals}
              onChange={(animateSignals) =>
                onUpdateSettings({ ...settings, animateSignals })
              }
            />
            <ToggleRow
              id="setting-labels"
              label="端子名 (A / B / Y) を表示"
              description="各部品の入出力ポートの横に端子記号を表示します"
              checked={settings.showPortLabels}
              onChange={(showPortLabels) =>
                onUpdateSettings({ ...settings, showPortLabels })
              }
            />
          </div>

          {/* Touch & Desktop Quick Guide */}
          <div className="rounded-2xl bg-[#0B0E14]/70 border border-white/8 p-4 space-y-2">
            <h3 className="text-xs font-semibold text-slate-300">
              基本操作
            </h3>
            <ul className="text-xs text-slate-400 space-y-1.5 leading-relaxed">
              <li>・部品パレットをタップ、またはキャンバスへドラッグして配置</li>
              <li>・端子をドラッグ、または「端子タップ → 接続先タップ」で配線</li>
              <li>・INPUT部品をタップすると 0 / 1 が即座に切り替わります</li>
              <li>・長押し (PCは右クリック) でコピー・複製・削除メニュー表示</li>
              <li>・2本指でキャンバス移動・ピンチで拡大縮小</li>
            </ul>
          </div>

          {/* Canvas Actions */}
          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={() => {
                onRestoreSamples();
                onClose();
              }}
              className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-[#1A2130] hover:bg-[#232C3F] border border-white/10 text-xs font-medium text-slate-200 flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4 text-sky-400" />
              <span>サンプル回路を追加</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClearCanvas();
                onClose();
              }}
              className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-rose-500/12 hover:bg-rose-500/20 border border-rose-500/25 text-xs font-medium text-rose-300 flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4" />
              <span>キャンバスをクリア</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
