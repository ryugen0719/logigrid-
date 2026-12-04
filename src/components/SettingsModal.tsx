import { useEffect, useRef } from 'react';
import {
  Cloud,
  Download,
  HelpCircle,
  Moon,
  RotateCcw,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  CloudSyncStatus,
  CloudUserProfile,
  ThemeMode,
  WireStyle,
} from '../types/circuit';

interface SettingsModalProps {
  isOpen: boolean;
  settings: AppSettings;
  canClearCanvas?: boolean;
  cloudUser?: CloudUserProfile | null;
  cloudSyncStatus?: CloudSyncStatus;
  onClose: () => void;
  onUpdateSettings: (next: AppSettings) => void;
  onClearCanvas: () => void;
  onRestoreSamples: () => void;
  onOpenAccount?: () => void;
  onOpenHelp?: () => void;
  onExportAllJson?: () => void;
  onImportJson?: (jsonText: string) => { ok: boolean; error?: string; count?: number };
}

export function SettingsModal({
  isOpen,
  settings,
  canClearCanvas = true,
  cloudUser = null,
  cloudSyncStatus,
  onClose,
  onUpdateSettings,
  onClearCanvas,
  onRestoreSamples,
  onOpenAccount,
  onOpenHelp,
  onExportAllJson,
  onImportJson,
}: SettingsModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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

  const syncSummary = cloudUser
    ? cloudSyncStatus === 'syncing'
      ? '同期中...'
      : cloudSyncStatus === 'error'
        ? '同期エラー'
        : cloudUser.displayName || cloudUser.email || '同期済み'
    : '未ログイン';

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
            設定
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
          {/* Section 1: Appearance & Canvas */}
          <div className="space-y-4">
            <div className="text-[11px] font-semibold tracking-wide text-[var(--text-muted)]">
              外観・キャンバス
            </div>

            {/* Theme selector */}
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-[var(--text-primary)]">外観テーマ</div>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[var(--surface-recessed)] border border-[var(--border-subtle)]">
                <button
                  type="button"
                  data-testid="theme-light-btn"
                  onClick={() => setTheme('light')}
                  aria-pressed={settings.theme === 'light'}
                  className={`h-8 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    settings.theme === 'light'
                      ? 'bg-[var(--surface-panel)] text-[var(--text-primary)] border border-[var(--border-strong)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  <span>ライト</span>
                </button>
                <button
                  type="button"
                  data-testid="theme-dark-btn"
                  onClick={() => setTheme('dark')}
                  aria-pressed={settings.theme === 'dark'}
                  className={`h-8 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    settings.theme === 'dark'
                      ? 'bg-[var(--surface-panel)] text-[var(--text-primary)] border border-[var(--border-strong)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  <span>ダーク</span>
                </button>
              </div>
            </div>

            {/* Wire Style Selector */}
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-[var(--text-primary)]">配線スタイル</div>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[var(--surface-recessed)] border border-[var(--border-subtle)]">
                <button
                  type="button"
                  data-testid="wire-style-bezier"
                  onClick={() => setWireStyle('bezier')}
                  aria-pressed={settings.wireStyle === 'bezier'}
                  className={`h-8 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    settings.wireStyle === 'bezier'
                      ? 'bg-[var(--surface-panel)] text-[var(--text-primary)] border border-[var(--border-strong)]'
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
                      ? 'bg-[var(--surface-panel)] text-[var(--text-primary)] border border-[var(--border-strong)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                  }`}
                >
                  直線
                </button>
              </div>
            </div>

            {/* Canvas Toggles */}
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
                    className="w-full py-2.5 text-left flex items-center justify-between gap-4 cursor-pointer"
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
          </div>

          {/* Section 2: Data, Sync & Guide */}
          {(onOpenAccount || onExportAllJson || onImportJson || onOpenHelp) && (
            <div className="space-y-2">
              <div className="text-[11px] font-semibold tracking-wide text-[var(--text-muted)]">
                データ・サポート
              </div>

              {onImportJson && (
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    file.text().then((text) => {
                      onImportJson(text);
                      onClose();
                    });
                    e.target.value = '';
                  }}
                />
              )}

              <div className="rounded-lg border border-[var(--border-subtle)] divide-y divide-[var(--border-divider)] overflow-hidden">
                {onOpenAccount && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAccount();
                    }}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-[var(--surface-hover)] flex items-center justify-between gap-3 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
                      <Cloud className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
                      アカウント・クラウド同期
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)] truncate max-w-[140px]">
                      {syncSummary}
                    </span>
                  </button>
                )}

                {onImportJson && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-[var(--surface-hover)] flex items-center justify-between gap-3 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
                      <Upload className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
                      JSONファイルから読み込み
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">.json</span>
                  </button>
                )}

                {onExportAllJson && (
                  <button
                    type="button"
                    onClick={() => {
                      onExportAllJson();
                      onClose();
                    }}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-[var(--surface-hover)] flex items-center justify-between gap-3 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
                      <Download className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
                      全回路をJSONバックアップ
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">書き出し</span>
                  </button>
                )}

                {onOpenHelp && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenHelp();
                    }}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-[var(--surface-hover)] flex items-center justify-between gap-3 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
                      <HelpCircle className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
                      使い方・ショートカット一覧
                    </span>
                    <span className="text-[11px] font-mono-tabular text-[var(--text-muted)]">?</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Section 3: Maintenance */}
          <div className="space-y-2">
            <div className="text-[11px] font-semibold tracking-wide text-[var(--text-muted)]">
              メンテナンス
            </div>

            <button
              type="button"
              onClick={() => {
                onRestoreSamples();
                onClose();
              }}
              className="w-full h-9 px-3 rounded-md bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
              サンプル回路を初期状態に戻す
            </button>

            {canClearCanvas && (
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
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
