import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  ChevronRight,
  Cloud,
  Database,
  Download,
  Grid3x3,
  HelpCircle,
  Map as MapIcon,
  RotateCcw,
  SlidersHorizontal,
  Tag,
  Trash2,
  Upload,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import type {
  AppSettings,
  CloudSyncStatus,
  CloudUserProfile,
  ThemeMode,
  WireStyle,
} from '../types/circuit';
import {
  applySettingsPreset,
  isDefaultSettings,
  matchSettingsPreset,
  resetToDefaultSettings,
  SETTINGS_PRESETS,
} from '../utils/settingsPresets';
import { ThemedGlideSelect } from './ThemedGlideSelect';

type SettingsTabId = 'appearance' | 'data' | 'maintenance';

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

const THEME_OPTIONS: ReadonlyArray<{ value: ThemeMode; label: string; tag: string }> = [
  { value: 'light', label: 'ライト', tag: 'Light' },
  { value: 'dark', label: 'ダーク', tag: 'Dark' },
];

const WIRE_STYLE_OPTIONS: ReadonlyArray<{ value: WireStyle; label: string; tag: string }> = [
  { value: 'bezier', label: 'なめらか曲線', tag: 'Bezier' },
  { value: 'straight', label: '直線', tag: 'Straight' },
];

/**
 * Interactive real-time mini circuit preview inside the Settings workspace.
 * Reflects theme, wireStyle, snapToGrid, animateSignals, showPortLabels, and showMinimap immediately.
 */
function SettingsLivePreview({ settings }: { settings: AppSettings }) {
  const uid = useId().replace(/:/g, '');
  const isDark = settings.theme === 'dark';
  const isBezier = settings.wireStyle === 'bezier';

  const bg = isDark ? '#182132' : '#F6F8FC';
  const dotFill = isDark ? 'rgba(148, 163, 184, 0.24)' : 'rgba(37, 48, 71, 0.16)';
  const gateFill = isDark ? '#283448' : '#FFFFFF';
  const gateStroke = isDark ? '#4A5A73' : '#CBD5E1';
  const labelFill = isDark ? '#F3F5FA' : '#1E293B';
  const portLabelFill = isDark ? '#94A3B8' : '#64748B';
  const highStroke = '#F97316';
  const lowStroke = isDark ? '#475569' : '#94A3B8';

  const wireA = isBezier
    ? 'M 86 42 C 122 42, 122 57, 158 57'
    : 'M 86 42 L 158 57';
  const wireB = isBezier
    ? 'M 86 98 C 122 98, 122 83, 158 83'
    : 'M 86 98 L 158 83';
  const wireY = 'M 244 70 L 314 70';

  return (
    <div
      data-testid="settings-live-preview"
      data-wire-style={settings.wireStyle}
      data-theme-mode={settings.theme}
      data-show-minimap={settings.showMinimap ? 'true' : 'false'}
      data-show-port-labels={settings.showPortLabels ? 'true' : 'false'}
      data-animate-signals={settings.animateSignals ? 'true' : 'false'}
      data-snap-to-grid={settings.snapToGrid ? 'true' : 'false'}
      className="rounded-xl border border-[var(--border-subtle)] overflow-hidden"
    >
      <div className="relative h-[112px] w-full transition-colors duration-200" style={{ backgroundColor: bg }}>
        <svg
          viewBox="0 0 400 140"
          preserveAspectRatio="xMidYMid meet"
          className="w-full h-full block"
          aria-hidden="true"
        >
          <defs>
            <pattern
              id={`settings-grid-${uid}`}
              width={16}
              height={16}
              patternUnits="userSpaceOnUse"
            >
              <circle cx={8} cy={8} r={0.95} fill={dotFill} />
            </pattern>
          </defs>

          {settings.snapToGrid && (
            <rect x={0} y={0} width={400} height={140} fill={`url(#settings-grid-${uid})`} />
          )}

          {/* Base wires */}
          <path d={wireA} fill="none" stroke={highStroke} strokeWidth={2.4} strokeLinecap="round" />
          <path d={wireB} fill="none" stroke={highStroke} strokeWidth={2.4} strokeLinecap="round" />
          <path d={wireY} fill="none" stroke={highStroke} strokeWidth={2.4} strokeLinecap="round" />

          {/* Animated signal pulses when animateSignals is enabled */}
          {settings.animateSignals && (
            <>
              <path
                d={wireA}
                fill="none"
                stroke="#FFF7ED"
                strokeWidth={1.6}
                strokeDasharray="4 10"
                strokeLinecap="round"
                className="wire-flow"
              />
              <path
                d={wireB}
                fill="none"
                stroke="#FFF7ED"
                strokeWidth={1.6}
                strokeDasharray="4 10"
                strokeLinecap="round"
                className="wire-flow"
              />
              <path
                d={wireY}
                fill="none"
                stroke="#FFF7ED"
                strokeWidth={1.6}
                strokeDasharray="4 10"
                strokeLinecap="round"
                className="wire-flow"
              />
            </>
          )}

          {/* Input A */}
          <rect x={32} y={29} width={54} height={26} rx={7} fill="#EAB308" />
          <text
            x={59}
            y={46}
            textAnchor="middle"
            fill="#1E293B"
            fontSize={11}
            fontFamily="var(--font-mono)"
            fontWeight={700}
          >
            A = 1
          </text>

          {/* Input B */}
          <rect x={32} y={85} width={54} height={26} rx={7} fill="#EAB308" />
          <text
            x={59}
            y={102}
            textAnchor="middle"
            fill="#1E293B"
            fontSize={11}
            fontFamily="var(--font-mono)"
            fontWeight={700}
          >
            B = 1
          </text>

          {/* Center AND gate */}
          <rect
            x={158}
            y={43}
            width={86}
            height={54}
            rx={10}
            fill={gateFill}
            stroke={gateStroke}
            strokeWidth={1.5}
          />
          <rect x={158} y={43} width={86} height={10} rx={4} fill="#F06445" opacity={0.9} />
          <text
            x={201}
            y={77}
            textAnchor="middle"
            fill={labelFill}
            fontSize={12.5}
            fontFamily="var(--font-mono)"
            fontWeight={700}
          >
            AND
          </text>

          {/* Gate ports */}
          <circle cx={158} cy={57} r={3.5} fill={highStroke} stroke={gateFill} strokeWidth={1.4} />
          <circle cx={158} cy={83} r={3.5} fill={highStroke} stroke={gateFill} strokeWidth={1.4} />
          <circle cx={244} cy={70} r={3.5} fill={highStroke} stroke={gateFill} strokeWidth={1.4} />

          {/* Port labels (A / B / Y) */}
          {settings.showPortLabels && (
            <>
              <text x={166} y={61} fill={portLabelFill} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={600}>
                A
              </text>
              <text x={166} y={87} fill={portLabelFill} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={600}>
                B
              </text>
              <text x={232} y={74} fill={portLabelFill} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={600}>
                Y
              </text>
            </>
          )}

          {/* Output Y */}
          <rect x={314} y={57} width={54} height={26} rx={7} fill="#22C55E" />
          <text
            x={341}
            y={74}
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize={11}
            fontFamily="var(--font-mono)"
            fontWeight={700}
          >
            Y = 1
          </text>

          {/* Mini-map preview card in bottom-left */}
          {settings.showMinimap && (
            <g>
              <rect
                x={12}
                y={96}
                width={66}
                height={34}
                rx={6}
                fill={gateFill}
                stroke={gateStroke}
                strokeWidth={1.1}
                opacity={0.95}
              />
              <rect x={19} y={104} width={9} height={5} rx={1.5} fill="#EAB308" />
              <rect x={19} y={117} width={9} height={5} rx={1.5} fill="#EAB308" />
              <rect x={40} y={109} width={11} height={8} rx={2} fill="#F06445" />
              <rect x={62} y={110} width={9} height={6} rx={1.5} fill="#22C55E" />
              <line x1={28} y1={107} x2={40} y2={112} stroke={lowStroke} strokeWidth={1} />
              <line x1={28} y1={119} x2={40} y2={114} stroke={lowStroke} strokeWidth={1} />
              <line x1={51} y1={113} x2={62} y2={113} stroke={highStroke} strokeWidth={1.2} />
            </g>
          )}
        </svg>
      </div>

      {/* Quiet unboxed status summary strip */}
      <div className="px-3 py-1.5 bg-[var(--surface-canvas)] border-t border-[var(--border-divider)] flex items-center justify-between gap-2 text-[11px] font-mono-tabular text-[var(--text-muted)]">
        <span className="truncate">
          {isDark ? 'ダーク' : 'ライト'} · {isBezier ? 'なめらか曲線' : '直線'} · 方眼吸着{' '}
          {settings.snapToGrid ? 'ON' : 'OFF'}
        </span>
        <span className="shrink-0">ライブプレビュー</span>
      </div>
    </div>
  );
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
  const [activeTab, setActiveTab] = useState<SettingsTabId>('appearance');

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

  const activePresetId = matchSettingsPreset(settings);
  const atDefaults = isDefaultSettings(settings);

  const toggleItems: {
    key: 'snapToGrid' | 'animateSignals' | 'showPortLabels' | 'showMinimap';
    title: string;
    desc: string;
    icon: typeof Grid3x3;
  }[] = [
    {
      key: 'snapToGrid',
      title: 'グリッドに吸着',
      desc: '部品を動かしたときに方眼へきれいに揃えます',
      icon: Grid3x3,
    },
    {
      key: 'animateSignals',
      title: '信号フローアニメーション',
      desc: '信号が 1 の配線にパルス状の信号流を表示します',
      icon: Zap,
    },
    {
      key: 'showPortLabels',
      title: '端子名を表示 (A / B / Y)',
      desc: 'ゲートの入力・出力端子ラベルを常時表示します',
      icon: Tag,
    },
    {
      key: 'showMinimap',
      title: '全体マップを表示',
      desc: 'キャンバス左下に回路全体のナビゲーションを表示します',
      icon: MapIcon,
    },
  ];

  const hasDataSection = Boolean(
    onOpenAccount || onExportAllJson || onImportJson || onOpenHelp,
  );

  const categories: {
    id: SettingsTabId;
    label: string;
    subtitle: string;
    icon: typeof SlidersHorizontal;
  }[] = [
    {
      id: 'appearance',
      label: '外観・キャンバス',
      subtitle: 'テーマ・配線スタイル・表示オプションをプレビューしながら調整',
      icon: SlidersHorizontal,
    },
    ...(hasDataSection
      ? [
          {
            id: 'data' as const,
            label: 'データ・同期',
            subtitle: 'クラウド同期・JSONバックアップ・ショートカット確認',
            icon: Database,
          },
        ]
      : []),
    {
      id: 'maintenance',
      label: 'メンテナンス',
      subtitle: '設定のリセットやサンプル回路・キャンバスの初期化',
      icon: Wrench,
    },
  ];

  const resolvedTab: SettingsTabId = categories.some((c) => c.id === activeTab)
    ? activeTab
    : 'appearance';
  const activeCategoryMeta =
    categories.find((c) => c.id === resolvedTab) ?? categories[0];

  const syncSummary = cloudUser
    ? cloudSyncStatus === 'syncing'
      ? '同期中...'
      : cloudSyncStatus === 'error'
        ? '同期エラー'
        : cloudUser.displayName || cloudUser.email || '同期済み'
    : '未ログイン';

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="settings-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          className="fixed inset-0 z-50 bg-[var(--scrim)] flex items-end sm:items-center justify-center pt-[var(--safe-top)] px-0 pb-0 sm:p-4 sm:pt-[calc(1rem+var(--safe-top))] sm:pb-[calc(1rem+var(--safe-bottom))] sm:pl-[calc(1rem+var(--safe-left))] sm:pr-[calc(1rem+var(--safe-right))]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-modal-title"
          onClick={onClose}
        >
          <motion.div
            key="settings-dialog"
            data-testid="settings-modal-dialog"
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 8 }}
            transition={{ type: 'spring', stiffness: 460, damping: 34, mass: 0.85 }}
            className="w-full sm:max-w-[708px] h-[min(88dvh,calc(100dvh-var(--safe-top)-0.75rem))] sm:h-[676px] max-h-[calc(100dvh-var(--safe-top)-0.75rem)] sm:max-h-[calc(100dvh-2rem-var(--safe-top)-var(--safe-bottom))] bg-[var(--surface-panel)] border border-[var(--border-subtle)] rounded-t-2xl sm:rounded-2xl shadow-[0_24px_64px_rgba(15,23,42,0.18)] dark:shadow-[0_28px_72px_rgba(0,0,0,0.52)] flex flex-col sm:flex-row overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Mobile Top Header + Horizontal Category Tabs (< sm) */}
            <div className="sm:hidden shrink-0 border-b border-[var(--border-divider)] bg-[var(--surface-canvas)]">
              <div className="pl-[calc(1rem+var(--safe-left))] pr-[calc(1rem+var(--safe-right))] py-3 flex items-center justify-between">
                <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
                  設定
                </h2>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="閉じる"
                  className="h-10 w-10 -mr-1.5 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" strokeWidth={1.75} />
                </button>
              </div>
              <div
                role="tablist"
                aria-label="設定カテゴリ"
                className="pl-[calc(0.75rem+var(--safe-left))] pr-[calc(0.75rem+var(--safe-right))] pb-2.5 flex items-center gap-1 overflow-x-auto no-scrollbar"
              >
                {categories.map((cat) => {
                  const Icon = cat.icon;
                  const active = resolvedTab === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      data-testid={`settings-mobile-tab-${cat.id}`}
                      onClick={() => setActiveTab(cat.id)}
                      className={`relative min-h-[38px] px-2.5 rounded-lg text-[11.5px] whitespace-nowrap shrink-0 flex items-center gap-1 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#ECF0F6] dark:bg-[#283448] text-[var(--text-primary)] font-semibold ring-1 ring-inset ring-slate-900/[0.08] dark:ring-white/[0.12]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] font-medium'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                      <span>{cat.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Desktop Left Category Navigation Sidebar (>= sm) */}
            <aside
              aria-label="設定カテゴリ"
              data-testid="settings-desktop-sidebar"
              className="hidden sm:flex sm:flex-col sm:w-[196px] shrink-0 border-r border-[var(--border-divider)] bg-[var(--surface-canvas)] p-3"
            >
              <div className="px-2.5 pt-1 pb-3">
                <h2
                  id="settings-modal-title"
                  className="text-[15px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]"
                >
                  設定
                </h2>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  ワークスペース環境
                </p>
              </div>

              <div
                role="tablist"
                aria-label="設定カテゴリ"
                aria-orientation="vertical"
                className="flex flex-col gap-1 flex-1"
              >
                {categories.map((cat) => {
                  const Icon = cat.icon;
                  const active = resolvedTab === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      data-testid={`settings-tab-${cat.id}`}
                      onClick={() => setActiveTab(cat.id)}
                      className={`relative w-full px-2.5 py-2 rounded-lg text-left text-[12.5px] flex items-center gap-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] ${
                        active
                          ? 'text-[var(--text-primary)] font-semibold'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.05] font-medium'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="settings-sidebar-active"
                          transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                          className="absolute inset-0 rounded-lg bg-[#ECF0F6] dark:bg-[#283448] ring-1 ring-inset ring-slate-900/[0.08] dark:ring-white/[0.12]"
                          aria-hidden="true"
                        />
                      )}
                      <Icon
                        className={`relative z-[1] w-4 h-4 shrink-0 ${
                          active
                            ? 'text-[var(--brand-primary)]'
                            : 'text-[var(--text-muted)]'
                        }`}
                        strokeWidth={1.75}
                      />
                      <span className="relative z-[1] truncate">{cat.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Subtle quick reset action when customized */}
              {!atDefaults && (
                <button
                  type="button"
                  data-testid="settings-sidebar-reset"
                  onClick={() => onUpdateSettings(resetToDefaultSettings())}
                  className="mt-2 w-full px-2.5 py-2 rounded-lg text-[11.5px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.05] flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                  <span>既定値に戻す</span>
                </button>
              )}
            </aside>

            {/* Right Pane: Category Header + Scrollable Interactive Content */}
            <div className="flex-1 min-w-0 flex flex-col min-h-0">
              <div className="hidden sm:flex items-center justify-between gap-3 px-6 py-3.5 border-b border-[var(--border-divider)] shrink-0">
                <div className="min-w-0">
                  <div className="text-[14px] font-semibold text-[var(--text-primary)] leading-tight">
                    {activeCategoryMeta.label}
                  </div>
                  <div className="text-[11.5px] text-[var(--text-muted)] mt-0.5 truncate">
                    {activeCategoryMeta.subtitle}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="閉じる"
                  className="h-8 w-8 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" strokeWidth={1.75} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto pl-[calc(1rem+var(--safe-left))] pr-[calc(1rem+var(--safe-right))] pt-4 pb-[calc(1rem+var(--safe-bottom))] sm:px-6 sm:py-4">
                <AnimatePresence mode="wait" initial={false}>
                  {resolvedTab === 'appearance' && (
                    <motion.div
                      key="pane-appearance"
                      role="tabpanel"
                      aria-label="外観・キャンバス"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                      className="space-y-3.5"
                    >
                      {/* Real-Time Circuit Preview */}
                      <SettingsLivePreview settings={settings} />

                      {/* One-Click Presets */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[11.5px] font-semibold text-[var(--text-secondary)]">
                            クイックプリセット
                          </span>
                          <span className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
                            {activePresetId ? '適用中' : 'カスタム'}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          {SETTINGS_PRESETS.map((preset) => {
                            const selected = activePresetId === preset.id;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                data-testid={`settings-preset-${preset.id}`}
                                aria-pressed={selected}
                                onClick={() =>
                                  onUpdateSettings(applySettingsPreset(preset.id))
                                }
                                className={`min-h-[48px] px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] ${
                                  selected
                                    ? 'bg-[var(--brand-primary-soft)] ring-1 ring-inset ring-[var(--brand-primary)] text-[var(--text-primary)]'
                                    : 'bg-[var(--surface-canvas)] hover:bg-[var(--surface-hover)] ring-1 ring-inset ring-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-[12px] font-semibold text-[var(--text-primary)] truncate">
                                    {preset.label}
                                  </span>
                                  {selected && (
                                    <Check
                                      className="w-3.5 h-3.5 text-[var(--brand-primary)] shrink-0"
                                      strokeWidth={2.25}
                                    />
                                  )}
                                </div>
                                <div className="text-[10.5px] text-[var(--text-muted)] mt-0.5 truncate">
                                  {preset.description}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* GlideSelect Controls: Theme + Wire Style */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <label className="block text-[12px] font-medium text-[var(--text-primary)]">
                            外観テーマ
                          </label>
                          <ThemedGlideSelect<ThemeMode>
                            theme={settings.theme}
                            options={THEME_OPTIONS}
                            value={settings.theme}
                            onChange={setTheme}
                            ariaLabel="外観テーマ"
                            testId="settings-theme-select"
                            size="md"
                            fullWidth
                            align="left"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-[12px] font-medium text-[var(--text-primary)]">
                            配線スタイル
                          </label>
                          <ThemedGlideSelect<WireStyle>
                            theme={settings.theme}
                            options={WIRE_STYLE_OPTIONS}
                            value={settings.wireStyle}
                            onChange={setWireStyle}
                            ariaLabel="配線スタイル"
                            testId="settings-wire-select"
                            size="md"
                            fullWidth
                            align="left"
                          />
                        </div>
                      </div>

                      {/* Canvas Toggle Switches with Spring Knobs */}
                      <div className="rounded-xl border border-[var(--border-subtle)] divide-y divide-[var(--border-divider)] bg-[var(--surface-canvas)]/60">
                        {toggleItems.map((item) => {
                          const checked = settings[item.key];
                          const Icon = item.icon;
                          return (
                            <button
                              key={item.key}
                              type="button"
                              data-testid={`setting-toggle-${item.key}`}
                              onClick={() => toggle(item.key)}
                              role="switch"
                              aria-checked={checked}
                              className="w-full min-h-[46px] px-3.5 py-2 text-left flex items-center justify-between gap-4 hover:bg-[var(--surface-hover)]/65 transition-colors cursor-pointer first:rounded-t-xl last:rounded-b-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--brand-primary)]"
                            >
                              <div className="flex items-start gap-2.5 min-w-0">
                                <Icon
                                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                                    checked
                                      ? 'text-[var(--brand-primary)]'
                                      : 'text-[var(--text-muted)]'
                                  }`}
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                />
                                <div className="min-w-0">
                                  <div className="text-[12.5px] font-medium text-[var(--text-primary)]">
                                    {item.title}
                                  </div>
                                  <div className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                                    {item.desc}
                                  </div>
                                </div>
                              </div>

                              <span
                                className={`w-10 h-5.5 p-0.5 rounded-full flex items-center transition-colors duration-200 shrink-0 ${
                                  checked
                                    ? 'bg-[var(--btn-primary-bg)] justify-end'
                                    : 'bg-[var(--border-strong)] justify-start'
                                }`}
                              >
                                <motion.span
                                  layout
                                  transition={{
                                    type: 'spring',
                                    stiffness: 560,
                                    damping: 32,
                                  }}
                                  className="w-4.5 h-4.5 rounded-full bg-white shadow-[0_1px_2px_rgba(15,23,42,0.22)] block"
                                />
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}

                  {resolvedTab === 'data' && hasDataSection && (
                    <motion.div
                      key="pane-data"
                      role="tabpanel"
                      aria-label="データ・同期"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                      className="space-y-4"
                    >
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

                      <div className="rounded-xl border border-[var(--border-subtle)] divide-y divide-[var(--border-divider)] overflow-hidden bg-[var(--surface-canvas)]/50">
                        {onOpenAccount && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenAccount();
                            }}
                            className="w-full min-h-[54px] px-4 py-3 text-left hover:bg-[var(--surface-hover)] flex items-center justify-between gap-3 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <Cloud
                                className="w-4 h-4 text-[var(--text-secondary)] shrink-0"
                                strokeWidth={1.75}
                              />
                              <div className="min-w-0">
                                <div className="text-[13px] font-medium text-[var(--text-primary)]">
                                  アカウント・クラウド同期
                                </div>
                                <div className="text-[11px] text-[var(--text-muted)] truncate">
                                  {syncSummary}
                                </div>
                              </div>
                            </div>
                            <ChevronRight
                              className="w-4 h-4 text-[var(--text-muted)] shrink-0"
                              strokeWidth={1.75}
                            />
                          </button>
                        )}

                        {onImportJson && (
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="w-full min-h-[54px] px-4 py-3 text-left hover:bg-[var(--surface-hover)] flex items-center justify-between gap-3 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <Upload
                                className="w-4 h-4 text-[var(--text-secondary)] shrink-0"
                                strokeWidth={1.75}
                              />
                              <div className="min-w-0">
                                <div className="text-[13px] font-medium text-[var(--text-primary)]">
                                  JSONファイルから読み込み
                                </div>
                                <div className="text-[11px] text-[var(--text-muted)]">
                                  書き出した回路やバックアップを復元します
                                </div>
                              </div>
                            </div>
                            <span className="text-[11px] font-mono-tabular text-[var(--text-muted)] shrink-0">
                              .json
                            </span>
                          </button>
                        )}

                        {onExportAllJson && (
                          <button
                            type="button"
                            onClick={() => {
                              onExportAllJson();
                              onClose();
                            }}
                            className="w-full min-h-[54px] px-4 py-3 text-left hover:bg-[var(--surface-hover)] flex items-center justify-between gap-3 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <Download
                                className="w-4 h-4 text-[var(--text-secondary)] shrink-0"
                                strokeWidth={1.75}
                              />
                              <div className="min-w-0">
                                <div className="text-[13px] font-medium text-[var(--text-primary)]">
                                  全回路をJSONバックアップ
                                </div>
                                <div className="text-[11px] text-[var(--text-muted)]">
                                  マイ回路とカスタムICをまとめて保存します
                                </div>
                              </div>
                            </div>
                            <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                              書き出し
                            </span>
                          </button>
                        )}

                        {onOpenHelp && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenHelp();
                            }}
                            className="w-full min-h-[54px] px-4 py-3 text-left hover:bg-[var(--surface-hover)] flex items-center justify-between gap-3 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <HelpCircle
                                className="w-4 h-4 text-[var(--text-secondary)] shrink-0"
                                strokeWidth={1.75}
                              />
                              <div className="min-w-0">
                                <div className="text-[13px] font-medium text-[var(--text-primary)]">
                                  使い方・ショートカット一覧
                                </div>
                                <div className="text-[11px] text-[var(--text-muted)]">
                                  基本操作やキーボードショートカットを確認します
                                </div>
                              </div>
                            </div>
                            <span className="text-[11px] font-mono-tabular text-[var(--text-muted)] shrink-0">
                              ?
                            </span>
                          </button>
                        )}
                      </div>
                    </motion.div>
                  )}

                  {resolvedTab === 'maintenance' && (
                    <motion.div
                      key="pane-maintenance"
                      role="tabpanel"
                      aria-label="メンテナンス"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                      className="space-y-3"
                    >
                      <div className="rounded-xl border border-[var(--border-subtle)] p-4 bg-[var(--surface-canvas)]/50 flex items-center justify-between gap-4 flex-wrap">
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium text-[var(--text-primary)]">
                            表示・操作設定を初期値に戻す
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                            テーマ・配線スタイル・キャンバス表示をすべて標準設定に戻します
                          </div>
                        </div>
                        <button
                          type="button"
                          data-testid="settings-reset-defaults-btn"
                          disabled={atDefaults}
                          onClick={() => onUpdateSettings(resetToDefaultSettings())}
                          className="h-9 px-3.5 rounded-lg bg-[var(--surface-panel)] hover:bg-[var(--surface-hover)] border border-[var(--border-strong)] text-[12px] font-medium text-[var(--text-primary)] disabled:opacity-45 disabled:cursor-default inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                        >
                          <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>{atDefaults ? '標準設定です' : '初期値に戻す'}</span>
                        </button>
                      </div>

                      <div className="rounded-xl border border-[var(--border-subtle)] p-4 bg-[var(--surface-canvas)]/50 flex items-center justify-between gap-4 flex-wrap">
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium text-[var(--text-primary)]">
                            サンプル回路を初期状態に戻す
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                            付属のサンプル回路一覧を工場出荷時の状態へ再生成します
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onRestoreSamples();
                            onClose();
                          }}
                          className="h-9 px-3.5 rounded-lg bg-[var(--surface-panel)] hover:bg-[var(--surface-hover)] border border-[var(--border-strong)] text-[12px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                        >
                          <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>復元する</span>
                        </button>
                      </div>

                      {canClearCanvas && (
                        <div className="rounded-xl border border-[var(--danger-border)]/70 p-4 bg-[var(--danger-bg)]/40 flex items-center justify-between gap-4 flex-wrap">
                          <div className="min-w-0">
                            <div className="text-[13px] font-medium text-[var(--danger-text)]">
                              現在のキャンバスを空にする
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                              開いている回路の部品と配線をすべて削除します（元に戻すで復帰可能）
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              onClearCanvas();
                              onClose();
                            }}
                            className="h-9 px-3.5 rounded-lg bg-[var(--surface-panel)] hover:bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[12px] font-medium text-[var(--danger-text)] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                            <span>空にする</span>
                          </button>
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
