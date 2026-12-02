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
        className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer ${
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
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={onClose}
      data-testid="settings-modal"
    >
      <div
        className="w-full sm:max-w-md max-h-[88vh] panel-glass border border-[#28364C] rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#1E293B] flex items-center justify-between gap-4 shrink-0">
          <h2 id="settings-modal-title" className="text-base font-bold text-slate-100">
            設定と操作ガイド
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {/* Wire routing style */}
          <div className="space-y-2">
            <div className="text-sm font-medium text-slate-100">配線スタイル</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="wire-style-bezier"
                onClick={() =>
                  onUpdateSettings({ ...settings, wireStyle: 'bezier' })
                }
                className={`h-10 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                  settings.wireStyle === 'bezier'
                    ? 'bg-sky-500/15 border-sky-400/50 text-sky-200'
                    : 'bg-[#111826] border-[#253349] text-slate-400 hover:text-slate-200'
                }`}
              >
                滑らか (ベジェ曲線)
              </button>
              <button
                type="button"
                data-testid="wire-style-orthogonal"
                onClick={() =>
                  onUpdateSettings({ ...settings, wireStyle: 'orthogonal' })
                }
                className={`h-10 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                  settings.wireStyle === 'orthogonal'
                    ? 'bg-sky-500/15 border-sky-400/50 text-sky-200'
                    : 'bg-[#111826] border-[#253349] text-slate-400 hover:text-slate-200'
                }`}
              >
                直角 (基板パターン)
              </button>
            </div>
          </div>

          {/* Preferences */}
          <div className="divide-y divide-[#1E293B]">
            <ToggleRow
              id="setting-snap"
              label="グリッドに合わせる"
              description="部品を20pxグリッドに沿って整列します"
              checked={settings.snapToGrid}
              onChange={(snapToGrid) =>
                onUpdateSettings({ ...settings, snapToGrid })
              }
            />
            <ToggleRow
              id="setting-minimap"
              label="ミニマップを表示"
              description="大規模回路の全体俯瞰とジャンプ移動用マップを表示します"
              checked={settings.showMinimap}
              onChange={(showMinimap) =>
                onUpdateSettings({ ...settings, showMinimap })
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

          {/* Quick Guide */}
          <div className="rounded-xl bg-[#0A0F18] border border-[#1D283B] p-4 space-y-2">
            <h3 className="text-xs font-semibold text-slate-200">
              大規模回路の便利な操作
            </h3>
            <ul className="text-xs text-slate-400 space-y-1.5 leading-relaxed">
              <li>・Ctrl+K で部品・エリアを検索して即座にフォーカス移動</li>
              <li>・複数部品を「1ブロック化」→「マイICに保存」で再利用可能</li>
              <li>・CLOCK と D-FF を使うとカウンタやレジスタ等の順序回路を動作可能</li>
              <li>・複数選択ツールバーから左揃え・上揃え・等間隔整列を実行</li>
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
              className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-[#161F30] hover:bg-[#1E2A40] border border-[#28364C] text-xs font-medium text-slate-200 flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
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
              className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-rose-500/12 hover:bg-rose-500/20 border border-rose-500/30 text-xs font-medium text-rose-300 flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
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
