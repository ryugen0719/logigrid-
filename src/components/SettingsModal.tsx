import { useEffect } from 'react';
import { Moon, RotateCcw, Sun, Trash2, X } from 'lucide-react';
import type { AppSettings, ThemeMode, WireStyle } from '../types/circuit';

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
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const toggle = (
    key: 'snapToGrid' | 'animateSignals' | 'showPortLabels' | 'showMinimap',
  ) => {
    onUpdateSettings({ ...settings, [key]: !settings[key] });
  };

  const setWireStyle = (wireStyle: WireStyle) => {
    onUpdateSettings({ ...settings, wireStyle });
  };

  const setTheme = (theme: ThemeMode) => {
    onUpdateSettings({ ...settings, theme });
  };

  const toggleItems: {
    key: 'snapToGrid' | 'animateSignals' | 'showPortLabels' | 'showMinimap';
    title: string;
    desc: string;
  }[] = [
    {
      key: 'snapToGrid',
      title: 'グリッドに吸着',
      desc: '部品を動かしたときに方眼へきれいに揃えます',
    },
    {
      key: 'animateSignals',
      title: '信号フローアニメーション',
      desc: '信号が 1 の配線に流れを表示します',
    },
    {
      key: 'showPortLabels',
      title: '端子名を表示 (A / B / Y)',
      desc: 'ゲートの入力・出力ラベルを常時表示します',
    },
    {
      key: 'showMinimap',
      title: '全体マップを表示',
      desc: 'キャンバスの左下に回路全体のナビゲーションマップを表示します',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-[var(--scrim)] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md max-h-[88vh] surface-floating border border-[var(--border-subtle)] rounded-t-2xl sm:rounded-xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between shrink-0">
          <h2
            id="settings-modal-title"
            className="text-[15px] font-semibold text-[var(--text-primary)]"
          >
            表示・キャンバス設定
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

        <div className="p-5 overflow-y-auto space-y-5">
          {/* Theme selector */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-[var(--text-primary)]">外観テーマ</div>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[var(--surface-recessed)] border border-[var(--border-subtle)]">
              <button
                type="button"
                data-testid="theme-dark-btn"
                onClick={() => setTheme('dark')}
                aria-pressed={settings.theme === 'dark'}
                className={`h-8 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  settings.theme === 'dark'
                    ? 'bg-[var(--surface-panel)] text-[var(--text-primary)] shadow-xs border border-[var(--border-strong)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>ダーク</span>
              </button>
              <button
                type="button"
                data-testid="theme-light-btn"
                onClick={() => setTheme('light')}
                aria-pressed={settings.theme === 'light'}
                className={`h-8 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  settings.theme === 'light'
                    ? 'bg-[var(--surface-panel)] text-[var(--text-primary)] shadow-xs border border-[var(--border-strong)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>ライト</span>
              </button>
            </div>
          </div>

          {/* Wire Style Selector */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-[var(--text-primary)]">配線スタイル</div>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[var(--surface-recessed)] border border-[var(--border-subtle)]">
              <button
                type="button"
                data-testid="wire-style-bezier"
                onClick={() => setWireStyle('bezier')}
                aria-pressed={settings.wireStyle === 'bezier'}
                className={`h-8 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  settings.wireStyle === 'bezier'
                    ? 'bg-[var(--surface-panel)] text-[var(--text-primary)] shadow-xs border border-[var(--border-strong)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                なめらか曲線
              </button>
              <button
                type="button"
                data-testid="wire-style-straight"
                onClick={() => setWireStyle('straight')}
                aria-pressed={settings.wireStyle === 'straight'}
                className={`h-8 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  settings.wireStyle === 'straight'
                    ? 'bg-[var(--surface-panel)] text-[var(--text-primary)] shadow-xs border border-[var(--border-strong)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                直線
              </button>
            </div>
          </div>

          {/* Toggles */}
          <div className="divide-y divide-[var(--border-divider)] border-y border-[var(--border-subtle)]">
            {toggleItems.map((item) => {
              const checked = settings[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  data-testid={`setting-toggle-${item.key}`}
                  onClick={() => toggle(item.key)}
                  role="switch"
                  aria-checked={checked}
                  className="w-full py-3 text-left flex items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-[var(--text-primary)]">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                      {item.desc}
                    </div>
                  </div>
                  <span
                    className={`w-9 h-5 rounded-full relative transition-colors shrink-0 ${
                      checked
                        ? 'bg-[var(--btn-primary-bg)]'
                        : 'bg-[var(--border-strong)]'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full transition-transform ${
                        checked
                          ? 'translate-x-4 bg-[var(--btn-primary-text)]'
                          : 'translate-x-0 bg-[var(--surface-panel)]'
                      }`}
                    />
                  </span>
                </button>
              );
            })}
          </div>

          {/* Secondary Maintenance Actions */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                onRestoreSamples();
                onClose();
              }}
              className="w-full h-9 px-3 rounded-md bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
              サンプル回路を再追加
            </button>

            <button
              type="button"
              onClick={() => {
                onClearCanvas();
                onClose();
              }}
              className="w-full h-9 px-3 rounded-md bg-transparent hover:bg-[var(--danger-bg)] border border-[var(--border-subtle)] hover:border-[var(--danger-border)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--danger-text)] flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              現在のキャンバスを空にする
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
