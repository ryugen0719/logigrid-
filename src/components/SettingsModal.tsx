import { RotateCcw, Trash2, X } from 'lucide-react';
import SquishSwitch from '@/components/SquishSwitch';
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
        <label htmlFor={id} className="block text-sm font-medium text-zinc-100">
          {label}
        </label>
        <p className="text-xs text-zinc-500 mt-0.5">{description}</p>
      </div>
      <div className="shrink-0">
        <SquishSwitch
          id={id}
          checked={checked}
          onChange={onChange}
          width={48}
          height={26}
          radius={13}
          trackColor="#2E2E34"
          trackOnColor="#F59E0B"
          thumbColor="#D4D4D8"
          thumbOnColor="#18181B"
          speed={62}
          stretch={38}
          ariaLabel={label}
        />
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={onClose}
      data-testid="settings-modal"
    >
      <div
        className="w-full sm:max-w-md max-h-[88vh] surface-floating border border-[#27272A] rounded-t-2xl sm:rounded-xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-[#27272A] flex items-center justify-between gap-4 shrink-0">
          <h2 id="settings-modal-title" className="text-[15px] font-semibold text-zinc-100">
            設定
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

        <div className="px-5 py-4 overflow-y-auto space-y-5">
          {/* Tier 1: Wire routing style */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-zinc-200">配線スタイル</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="wire-style-bezier"
                onClick={() =>
                  onUpdateSettings({ ...settings, wireStyle: 'bezier' })
                }
                className={`h-9 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                  settings.wireStyle === 'bezier'
                    ? 'bg-[#F4F4F5] border-[#F4F4F5] text-zinc-950 font-semibold'
                    : 'bg-[#121215] border-[#27272A] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                滑らか (ベジェ曲線)
              </button>
              <button
                type="button"
                data-testid="wire-style-straight"
                onClick={() =>
                  onUpdateSettings({ ...settings, wireStyle: 'straight' })
                }
                className={`h-9 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                  settings.wireStyle === 'straight'
                    ? 'bg-[#F4F4F5] border-[#F4F4F5] text-zinc-950 font-semibold'
                    : 'bg-[#121215] border-[#27272A] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                直線
              </button>
            </div>
          </div>

          {/* Tier 2: Preferences */}
          <div className="divide-y divide-[#232327] border-y border-[#27272A]">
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
              label="全体マップを表示"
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

          {/* Tier 3: Canvas Reset Actions */}
          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={() => {
                onRestoreSamples();
                onClose();
              }}
              className="flex-1 h-9 px-3 rounded-md bg-[#232327] hover:bg-[#2C2C32] border border-[#323238] text-xs font-medium text-zinc-200 flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-zinc-400" />
              <span>サンプル回路を追加</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClearCanvas();
                onClose();
              }}
              className="flex-1 h-9 px-3 rounded-md bg-transparent hover:bg-red-500/12 border border-[#2E2E33] hover:border-red-500/35 text-xs font-medium text-zinc-300 hover:text-red-300 flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>キャンバスをクリア</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
