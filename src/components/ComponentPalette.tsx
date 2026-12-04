import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronRight,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
  Trash2,
} from 'lucide-react';
import type { ChallengeDefinition } from '../types/challenge';
import type { CustomBlockLibraryItem, GateType, ThemeMode } from '../types/circuit';
import {
  getChallengeGateRestrictionReason,
  isGateAllowedInChallenge,
} from '../utils/challenges';
import {
  GATE_DEFINITIONS,
  getGatesForPaletteTab,
  type PaletteTabCategory,
} from '../utils/gates';
import { CANVAS_THEMES, getGateVisualCategory } from '../utils/theme';
import { GateSymbol } from './GateSymbol';

interface ComponentPaletteProps {
  customLibrary: CustomBlockLibraryItem[];
  theme: ThemeMode;
  activeChallenge?: ChallengeDefinition | null;
  onAddGate: (type: GateType) => void;
  onAddCustomBlock: (item: CustomBlockLibraryItem) => void;
  onDeleteCustomBlock: (id: string) => void;
  onDragStartGate: (type: GateType | null) => void;
  onPointerDropGate: (type: GateType, clientX: number, clientY: number) => void;
}

interface DragGhost {
  type: GateType;
  x: number;
  y: number;
}

interface PaletteTabMeta {
  id: PaletteTabCategory;
  label: string;
  railLabel: string;
  mobileLabel: string;
  dotColorLight: string;
  dotColorDark: string;
}

export function ComponentPalette({
  customLibrary,
  theme,
  activeChallenge = null,
  onAddGate,
  onAddCustomBlock,
  onDeleteCustomBlock,
  onDragStartGate,
  onPointerDropGate,
}: ComponentPaletteProps) {
  const [category, setCategory] = useState<PaletteTabCategory>('starter');
  const [drawerOpen, setDrawerOpen] = useState<boolean>(true);
  const [hoveredGate, setHoveredGate] = useState<GateType | null>(null);
  const [ghost, setGhost] = useState<DragGhost | null>(null);
  const paletteTokens = CANVAS_THEMES[theme];
  const dragStateRef = useRef<{
    type: GateType;
    pointerId: number;
    startX: number;
    startY: number;
    orientation: 'horizontal' | 'vertical';
    draggingOut: boolean;
  } | null>(null);

  const visibleGates = useMemo(() => {
    const base = getGatesForPaletteTab(category);
    if (category === 'starter' || category === 'all') {
      return [...base, 'REROUTE' as GateType];
    }
    return base;
  }, [category]);

  const handleItemPointerDown = (
    e: React.PointerEvent,
    type: GateType,
    orientation: 'horizontal' | 'vertical',
  ) => {
    if (e.button === 2) return;
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
    dragStateRef.current = {
      type,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      orientation,
      draggingOut: false,
    };
  };

  const handleItemPointerMove = (e: React.PointerEvent) => {
    const state = dragStateRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    const triggered =
      state.orientation === 'vertical'
        ? dx > 26 && Math.abs(dx) > Math.abs(dy) * 1.15
        : dy < -26 && Math.abs(dy) > Math.abs(dx) * 1.15;

    if (!state.draggingOut && triggered) {
      state.draggingOut = true;
      onDragStartGate(state.type);
      setGhost({ type: state.type, x: e.clientX, y: e.clientY });
    } else if (state.draggingOut) {
      setGhost({ type: state.type, x: e.clientX, y: e.clientY });
    }
  };

  const handleItemPointerUpOrCancel = (e: React.PointerEvent) => {
    const state = dragStateRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    dragStateRef.current = null;
    if (state.draggingOut) {
      setGhost(null);
      onDragStartGate(null);
      if (e.type === 'pointerup') {
        onPointerDropGate(state.type, e.clientX, e.clientY);
      }
    }
  };

  const tabs: PaletteTabMeta[] = [
    {
      id: 'starter',
      label: '基本セット',
      railLabel: '基本',
      mobileLabel: '基本',
      dotColorLight: '#3B66E0',
      dotColorDark: '#60A5FA',
    },
    {
      id: 'io',
      label: '入出力部品',
      railLabel: '入出力',
      mobileLabel: '入出力',
      dotColorLight: '#0EA5E9',
      dotColorDark: '#38BDF8',
    },
    {
      id: 'basic',
      label: '基本ゲート',
      railLabel: 'ゲート',
      mobileLabel: 'ゲート',
      dotColorLight: '#4C7BF4',
      dotColorDark: '#60A5FA',
    },
    {
      id: 'advanced',
      label: '高度な回路',
      railLabel: '高度',
      mobileLabel: '高度',
      dotColorLight: '#7C3AED',
      dotColorDark: '#A78BFA',
    },
    {
      id: 'custom',
      label: `マイIC (${customLibrary.length})`,
      railLabel: 'マイIC',
      mobileLabel: customLibrary.length > 0 ? `IC(${customLibrary.length})` : 'マイIC',
      dotColorLight: '#E11D74',
      dotColorDark: '#F472B6',
    },
    {
      id: 'all',
      label: 'すべて',
      railLabel: 'すべて',
      mobileLabel: 'すべて',
      dotColorLight: '#64748B',
      dotColorDark: '#94A3B8',
    },
  ];

  const activeTabMeta = tabs.find((t) => t.id === category) ?? tabs[0];
  const hoveredDef = hoveredGate ? GATE_DEFINITIONS[hoveredGate] : null;
  const hoveredRestriction =
    hoveredGate && activeChallenge
      ? getChallengeGateRestrictionReason(activeChallenge, hoveredGate)
      : null;
  const defaultTabHint = activeChallenge
    ? '使用できるブロックを配置し、固定ピンと接続して「採点する」を押してください'
    : category === 'advanced'
      ? 'クロック・記憶(D-FF)・全加算器など発展回路向けのブロック'
      : category === 'custom'
        ? '複数部品を「1ブロック化」して保存すると再利用できます'
        : 'クリックまたはドラッグでキャンバスへ配置';

  const getTabDotColor = (tab: PaletteTabMeta) =>
    theme === 'dark' ? tab.dotColorDark : tab.dotColorLight;

  /**
   * Compact horizontal tile for mobile/tablet bottom palette (< 1024px)
   */
  const renderHorizontalGateButton = (type: GateType) => {
    const def = GATE_DEFINITIONS[type];
    const catToken = paletteTokens.categoryColors[getGateVisualCategory(type)];
    const isAllowed = activeChallenge
      ? isGateAllowedInChallenge(activeChallenge, type)
      : true;
    const restrictionReason = activeChallenge
      ? getChallengeGateRestrictionReason(activeChallenge, type)
      : null;

    return (
      <button
        key={type}
        type="button"
        draggable={isAllowed}
        aria-disabled={!isAllowed}
        data-testid={`palette-${type}`}
        data-restricted={!isAllowed ? 'true' : undefined}
        title={restrictionReason ?? `${def.japaneseName}（${def.shortHint}）`}
        aria-label={
          isAllowed
            ? `${def.japaneseName}を追加（${def.shortHint}）`
            : `${def.japaneseName}はこの課題で使用不可（${restrictionReason}）`
        }
        onClick={() => {
          if (!isAllowed) return;
          onAddGate(type);
        }}
        onMouseEnter={() => setHoveredGate(type)}
        onMouseLeave={() => setHoveredGate((prev) => (prev === type ? null : prev))}
        onFocus={() => setHoveredGate(type)}
        onBlur={() => setHoveredGate((prev) => (prev === type ? null : prev))}
        onDragStart={(e) => {
          if (!isAllowed) {
            e.preventDefault();
            return;
          }
          e.dataTransfer.setData('application/logigrid-gate', type);
          e.dataTransfer.effectAllowed = 'copy';
          onDragStartGate(type);
        }}
        onDragEnd={() => onDragStartGate(null)}
        onPointerDown={(e) => {
          if (!isAllowed) return;
          handleItemPointerDown(e, type, 'horizontal');
        }}
        onPointerMove={handleItemPointerMove}
        onPointerUp={handleItemPointerUpOrCancel}
        onPointerCancel={handleItemPointerUpOrCancel}
        style={
          isAllowed
            ? {
                backgroundColor: catToken.blockFill,
              }
            : undefined
        }
        className={`studio-block-tile group relative flex flex-col items-center justify-center shrink-0 min-w-[82px] sm:min-w-[88px] h-[68px] px-2 py-1.5 rounded-lg overflow-hidden ${
          isAllowed
            ? 'cursor-grab active:cursor-grabbing'
            : 'bg-[var(--surface-recessed)] border border-[var(--border-divider)] opacity-45 cursor-not-allowed'
        }`}
      >
        {!isAllowed && (
          <Lock
            className="w-2.5 h-2.5 text-[var(--text-muted)] absolute top-1.5 right-1.5 pointer-events-none"
            aria-hidden="true"
          />
        )}
        <GateSymbol
          type={type}
          width={32}
          height={19}
          className="w-[32px] h-[19px]"
          strokeColor={isAllowed ? '#FFFFFF' : paletteTokens.textMuted}
        />
        <span
          className="text-[11px] font-bold font-mono-tabular leading-none mt-1.5 whitespace-nowrap"
          style={{ color: isAllowed ? '#FFFFFF' : 'var(--text-muted)' }}
        >
          {def.label}
        </span>
        <span
          className="text-[9.5px] leading-none mt-1 whitespace-nowrap"
          style={{ color: isAllowed ? catToken.blockSubText : 'var(--text-muted)' }}
        >
          {!isAllowed ? '使用制限' : def.shortHint}
        </span>
      </button>
    );
  };

  /**
   * Tactile Scratch-inspired block card for Desktop Left Sidebar (>= 1024px)
   */
  const renderSidebarGateCard = (type: GateType) => {
    const def = GATE_DEFINITIONS[type];
    const catToken = paletteTokens.categoryColors[getGateVisualCategory(type)];
    const isAllowed = activeChallenge
      ? isGateAllowedInChallenge(activeChallenge, type)
      : true;
    const restrictionReason = activeChallenge
      ? getChallengeGateRestrictionReason(activeChallenge, type)
      : null;

    return (
      <button
        key={type}
        type="button"
        draggable={isAllowed}
        aria-disabled={!isAllowed}
        data-testid={`palette-sidebar-${type}`}
        data-restricted={!isAllowed ? 'true' : undefined}
        title={restrictionReason ?? `${def.japaneseName}（${def.shortHint}）`}
        aria-label={
          isAllowed
            ? `${def.japaneseName}を追加（${def.shortHint}）`
            : `${def.japaneseName}はこの課題で使用不可（${restrictionReason}）`
        }
        onClick={() => {
          if (!isAllowed) return;
          onAddGate(type);
        }}
        onMouseEnter={() => setHoveredGate(type)}
        onMouseLeave={() => setHoveredGate((prev) => (prev === type ? null : prev))}
        onFocus={() => setHoveredGate(type)}
        onBlur={() => setHoveredGate((prev) => (prev === type ? null : prev))}
        onDragStart={(e) => {
          if (!isAllowed) {
            e.preventDefault();
            return;
          }
          e.dataTransfer.setData('application/logigrid-gate', type);
          e.dataTransfer.effectAllowed = 'copy';
          onDragStartGate(type);
        }}
        onDragEnd={() => onDragStartGate(null)}
        onPointerDown={(e) => {
          if (!isAllowed) return;
          handleItemPointerDown(e, type, 'vertical');
        }}
        onPointerMove={handleItemPointerMove}
        onPointerUp={handleItemPointerUpOrCancel}
        onPointerCancel={handleItemPointerUpOrCancel}
        style={
          isAllowed
            ? {
                backgroundColor: catToken.blockFill,
              }
            : undefined
        }
        className={`studio-block-tile group relative w-full flex items-center gap-2.5 py-2 px-2.5 rounded-lg text-left overflow-hidden ${
          isAllowed
            ? 'cursor-grab active:cursor-grabbing'
            : 'bg-[var(--surface-recessed)] border border-[var(--border-divider)] opacity-45 cursor-not-allowed'
        }`}
      >
        <div className="w-8 h-6 flex items-center justify-center shrink-0">
          <GateSymbol
            type={type}
            width={30}
            height={18}
            className="w-[30px] h-[18px]"
            strokeColor={isAllowed ? '#FFFFFF' : paletteTokens.textMuted}
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1">
            <span
              className="text-[11.5px] font-bold font-mono-tabular leading-tight truncate"
              style={{ color: isAllowed ? '#FFFFFF' : 'var(--text-muted)' }}
            >
              {def.label}
            </span>
            {!isAllowed && (
              <Lock
                className="w-3 h-3 text-[var(--text-muted)] shrink-0"
                aria-hidden="true"
              />
            )}
          </div>
          <span
            className="block text-[10px] leading-tight mt-0.5 truncate"
            style={{ color: isAllowed ? catToken.blockSubText : 'var(--text-muted)' }}
          >
            {!isAllowed ? '使用制限' : def.shortHint}
          </span>
        </div>
      </button>
    );
  };

  return (
    <>
      {/* =====================================================================
          DESKTOP (>= 1024px): Minimal Flat Left Category Rail + Drawer
          ===================================================================== */}
      <aside
        aria-label="論理ゲートパレット"
        data-testid="palette-desktop-sidebar"
        className="hidden lg:flex shrink-0 h-full z-30 bg-[var(--surface-panel)] border-r border-[var(--border-subtle)] select-none"
      >
        {/* Minimal Category Color Dot Rail (62px) */}
        <nav
          aria-label="ブロックカテゴリ"
          className="w-[62px] shrink-0 h-full bg-[var(--surface-subtle)] border-r border-[var(--border-divider)] flex flex-col items-center py-2.5 gap-1"
        >
          <div className="flex-1 flex flex-col items-center gap-1 w-full px-1 overflow-y-auto no-scrollbar">
            {tabs.map((tab) => {
              const active = category === tab.id;
              const dotColor = getTabDotColor(tab);
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`palette-rail-${tab.id}`}
                  aria-label={tab.label}
                  aria-pressed={active}
                  onClick={() => {
                    if (active && drawerOpen) {
                      setCategory(tab.id);
                    } else {
                      setCategory(tab.id);
                      setDrawerOpen(true);
                    }
                    setHoveredGate(null);
                  }}
                  className={`w-full py-2 px-1 rounded-lg border flex flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    active && drawerOpen
                      ? 'bg-[var(--surface-panel)] border-[var(--border-subtle)] text-[var(--text-primary)]'
                      : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0"
                    style={{ backgroundColor: dotColor }}
                    aria-hidden="true"
                  />
                  <span className="text-[10px] font-semibold leading-none whitespace-nowrap">
                    {tab.railLabel}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Collapse / Expand Block Drawer Toggle */}
          <div className="pt-2 border-t border-[var(--border-divider)] w-full px-1.5 flex justify-center">
            <button
              type="button"
              data-testid="palette-drawer-toggle"
              onClick={() => setDrawerOpen((v) => !v)}
              aria-label={drawerOpen ? 'ブロック一覧を折りたたむ' : 'ブロック一覧を開く'}
              title={drawerOpen ? 'ブロック一覧を折りたたむ' : 'ブロック一覧を開く'}
              className="h-9 w-full rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
            >
              {drawerOpen ? (
                <PanelLeftClose className="w-4 h-4" />
              ) : (
                <PanelLeftOpen className="w-4 h-4" />
              )}
            </button>
          </div>
        </nav>

        {/* Collapsible Tactile Block Drawer (178px) */}
        {drawerOpen && (
          <div className="w-[178px] shrink-0 h-full flex flex-col bg-[var(--surface-panel)]">
            {/* Drawer Header */}
            <div className="px-3 py-2.5 border-b border-[var(--border-divider)] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: getTabDotColor(activeTabMeta) }}
                  aria-hidden="true"
                />
                <span className="text-xs font-bold text-[var(--text-primary)] truncate">
                  {activeTabMeta.label}
                </span>
              </div>
              <span className="text-[10.5px] font-mono-tabular text-[var(--text-muted)] shrink-0">
                {category === 'custom' ? customLibrary.length : visibleGates.length}
              </span>
            </div>

            {/* Scrollable Block List */}
            <div className="flex-1 overflow-y-auto px-2.5 py-2.5 space-y-2 no-scrollbar">
              {category !== 'custom' ? (
                <>
                  {visibleGates.map((type, idx) => {
                    const prevType = idx > 0 ? visibleGates[idx - 1] : null;
                    const showSectionBreak =
                      (category === 'starter' || category === 'all') &&
                      prevType !== null &&
                      GATE_DEFINITIONS[prevType].category !==
                        GATE_DEFINITIONS[type].category;
                    const sectionLabel =
                      GATE_DEFINITIONS[type].category === 'basic'
                        ? '基本ゲート'
                        : GATE_DEFINITIONS[type].category === 'advanced'
                          ? '高度な回路'
                          : GATE_DEFINITIONS[type].category === 'wiring'
                            ? '配線整理'
                            : null;

                    return (
                      <React.Fragment key={type}>
                        {showSectionBreak && sectionLabel && (
                          <div className="pt-2 pb-0.5 px-0.5 flex items-center gap-2">
                            <span className="text-[10px] font-semibold text-[var(--text-muted)] whitespace-nowrap">
                              {sectionLabel}
                            </span>
                            <span className="h-px flex-1 bg-[var(--border-divider)]" />
                          </div>
                        )}
                        {renderSidebarGateCard(type)}
                      </React.Fragment>
                    );
                  })}

                  {category === 'starter' && (
                    <button
                      type="button"
                      data-testid="palette-sidebar-open-advanced"
                      onClick={() => setCategory('advanced')}
                      className="group w-full mt-1 py-2.5 px-2.5 rounded-xl border border-dashed border-[var(--border-strong)] bg-transparent hover:bg-[var(--surface-hover)] text-left flex items-center justify-between gap-2 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-[var(--text-primary)] truncate">
                          高度な回路を見る
                        </div>
                        <div className="text-[9.5px] text-[var(--text-muted)] truncate mt-0.5">
                          CLOCK・D-FF・加算器
                        </div>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:translate-x-0.5 transition-transform shrink-0" />
                    </button>
                  )}
                </>
              ) : activeChallenge ? (
                <div className="p-3 rounded-xl bg-[var(--surface-recessed)] border border-[var(--border-divider)] text-[11px] text-[var(--text-secondary)] leading-relaxed">
                  課題モードでは標準論理ゲートのみを使用して解答します（マイICは使用できません）。
                </div>
              ) : customLibrary.length === 0 ? (
                <div className="p-3 rounded-xl bg-[var(--surface-recessed)] border border-[var(--border-divider)] text-[11px] text-[var(--text-secondary)] leading-relaxed">
                  複数の部品を選んで「1ブロック化」→「マイICライブラリに保存」すると、オリジナルICをここから配置できます。
                </div>
              ) : (
                customLibrary.map((item) => {
                  const customColor = paletteTokens.categoryColors.custom;
                  return (
                    <div
                      key={item.id}
                      data-testid={`custom-lib-sidebar-${item.id}`}
                      style={{ backgroundColor: customColor.blockFill }}
                      className="studio-block-tile relative rounded-lg py-2 pl-2.5 pr-1 flex items-center gap-1 overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => onAddCustomBlock(item)}
                        className="flex flex-col items-start justify-center text-left min-w-0 flex-1 py-0.5 cursor-pointer"
                        title={`${item.title} をキャンバスに配置`}
                      >
                        <span
                          className="text-xs font-bold truncate w-full"
                          style={{ color: customColor.blockText }}
                        >
                          {item.title}
                        </span>
                        <span
                          className="text-[10px] font-mono-tabular mt-0.5"
                          style={{ color: customColor.blockSubText }}
                        >
                          IN:{item.block.inputs.length} · OUT:{item.block.outputs.length} ·{' '}
                          {item.block.nodes.length}部品
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteCustomBlock(item.id);
                        }}
                        aria-label={`${item.title}をライブラリから削除`}
                        className="h-7 w-7 rounded-lg flex items-center justify-center text-white/80 hover:text-white hover:bg-black/20 transition-colors shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            {/* Contextual Beginner-Friendly Guide Footer */}
            <div
              data-testid="palette-sidebar-guide"
              className="px-3 py-2.5 border-t border-[var(--border-divider)] bg-[var(--surface-subtle)] shrink-0 min-h-[68px] flex flex-col justify-center"
            >
              {hoveredDef ? (
                <>
                  <div className="text-[11px] font-bold text-[var(--text-primary)] truncate">
                    {hoveredDef.japaneseName}
                  </div>
                  <p
                    className={`text-[10.5px] leading-snug mt-0.5 line-clamp-2 ${
                      hoveredRestriction
                        ? 'text-[var(--danger-text)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {hoveredRestriction ?? hoveredDef.description}
                  </p>
                </>
              ) : (
                <p className="text-[10.5px] text-[var(--text-muted)] leading-snug">
                  {defaultTabHint}
                </p>
              )}
            </div>
          </div>
        )}
      </aside>

      {/* =====================================================================
          MOBILE & TABLET (< 1024px): Bottom Horizontal Studio Palette
          ===================================================================== */}
      <section
        aria-label="論理ゲートパレット"
        className="lg:hidden shrink-0 z-30 bg-[var(--surface-panel)] border-t border-[var(--border-subtle)] px-2 sm:px-4 pt-1.5 pb-2"
      >
        {/* Category Tabs with Scratch-inspired Color Dots + Live Description */}
        <div className="flex items-center justify-between gap-3 mb-2 border-b border-[var(--border-divider)]">
          <div
            data-testid="palette-tabs-strip"
            className="grid grid-cols-6 w-full sm:flex sm:w-auto sm:items-center sm:gap-1 shrink-0"
          >
            {tabs.map((tab) => {
              const active = category === tab.id;
              const dotColor = getTabDotColor(tab);
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`palette-tab-${tab.id}`}
                  aria-label={tab.label}
                  onClick={() => {
                    setCategory(tab.id);
                    setHoveredGate(null);
                  }}
                  className={`h-8 sm:h-7 px-0.5 sm:px-2.5 text-[11px] font-semibold border-b-2 -mb-px transition-colors whitespace-nowrap flex items-center justify-center gap-1.5 shrink-0 cursor-pointer ${
                    active
                      ? 'border-[var(--brand-primary)] text-[var(--text-primary)]'
                      : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0 hidden xs:inline-block sm:inline-block"
                    style={{ backgroundColor: dotColor }}
                    aria-hidden="true"
                  />
                  <span className="sm:hidden">{tab.mobileLabel}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Inline calm learning guide on md screens */}
          <div
            data-testid="palette-guide-bar"
            className="hidden md:flex items-center gap-2 min-w-0 pb-1 text-[11px] text-[var(--text-muted)]"
          >
            {hoveredDef ? (
              <p className="truncate">
                <span className="font-semibold text-[var(--text-primary)] mr-1.5">
                  {hoveredDef.japaneseName}
                </span>
                <span
                  className={
                    hoveredRestriction
                      ? 'text-[var(--danger-text)]'
                      : 'text-[var(--text-secondary)]'
                  }
                >
                  {hoveredRestriction ?? hoveredDef.description}
                </span>
              </p>
            ) : (
              <span className="truncate">{defaultTabHint}</span>
            )}
          </div>
        </div>

        {/* Standard, Starter & Advanced Gates */}
        {category !== 'custom' && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 pt-0.5">
            {visibleGates.map((type, idx) => {
              const prevType = idx > 0 ? visibleGates[idx - 1] : null;
              const showGroupDivider =
                (category === 'starter' || category === 'all') &&
                prevType !== null &&
                GATE_DEFINITIONS[prevType].category !==
                  GATE_DEFINITIONS[type].category;

              return (
                <React.Fragment key={type}>
                  {showGroupDivider && (
                    <div
                      className="w-px h-10 bg-[var(--border-subtle)] mx-0.5 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  {renderHorizontalGateButton(type)}
                </React.Fragment>
              );
            })}

            {category === 'starter' && (
              <>
                <div
                  className="w-px h-10 bg-[var(--border-subtle)] mx-0.5 shrink-0"
                  aria-hidden="true"
                />
                <button
                  type="button"
                  data-testid="palette-open-advanced"
                  onClick={() => setCategory('advanced')}
                  className="group flex flex-col items-center justify-center shrink-0 min-w-[88px] h-[68px] px-2.5 rounded-xl border border-dashed border-[var(--border-strong)] bg-transparent hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold whitespace-nowrap">
                    <span>高度な回路</span>
                    <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:translate-x-0.5 transition-transform" />
                  </span>
                  <span className="text-[9.5px] text-[var(--text-muted)] leading-none mt-1.5 whitespace-nowrap">
                    CLOCK・D-FF等
                  </span>
                </button>
              </>
            )}
          </div>
        )}

        {/* Saved Reusable Custom IC Library */}
        {category === 'custom' && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 pt-0.5 min-h-[68px]">
            {activeChallenge ? (
              <div className="text-xs text-[var(--text-muted)] px-2 py-2">
                課題モードでは標準論理ゲートのみを使用して解答します（マイICは使用できません）。
              </div>
            ) : customLibrary.length === 0 ? (
              <div className="text-xs text-[var(--text-muted)] px-2 py-2">
                複数の部品を選んで「1ブロック化」→「マイICライブラリに保存」すると、自分だけのオリジナルICをここから配置できます。
              </div>
            ) : (
              customLibrary.map((item) => {
                const customColor = paletteTokens.categoryColors.custom;
                return (
                  <div
                    key={item.id}
                    data-testid={`custom-lib-${item.id}`}
                    style={{ backgroundColor: customColor.blockFill }}
                    className="studio-block-tile relative shrink-0 flex items-center gap-1 rounded-lg pl-3 pr-1 h-[68px] overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => onAddCustomBlock(item)}
                      className="flex flex-col items-start justify-center text-left min-w-[96px] max-w-[152px] h-full cursor-pointer"
                      title={`${item.title} をキャンバスに配置`}
                    >
                      <span className="text-xs font-bold text-white truncate w-full">
                        {item.title}
                      </span>
                      <span
                        className="text-[10px] font-mono-tabular mt-1"
                        style={{ color: customColor.blockSubText }}
                      >
                        IN:{item.block.inputs.length} · OUT:{item.block.outputs.length} ·{' '}
                        {item.block.nodes.length}部品
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteCustomBlock(item.id);
                      }}
                      aria-label={`${item.title}をライブラリから削除`}
                      className="h-7 w-7 rounded-md flex items-center justify-center text-white/80 hover:text-white hover:bg-black/15 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        )}
      </section>

      {/* Pure flat touch drag ghost preview */}
      {ghost && (() => {
        const ghostCat = paletteTokens.categoryColors[getGateVisualCategory(ghost.type)];
        return (
          <div
            className="fixed z-50 pointer-events-none -translate-x-1/2 -translate-y-1/2 py-2 px-3 rounded-lg flex items-center gap-2.5 overflow-hidden"
            style={{
              left: ghost.x,
              top: ghost.y - 36,
              backgroundColor: ghostCat.blockFill,
            }}
          >
            <GateSymbol
              type={ghost.type}
              width={30}
              height={19}
              strokeColor="#FFFFFF"
            />
            <div className="flex flex-col">
              <span className="text-xs font-bold font-mono-tabular text-white leading-tight">
                {GATE_DEFINITIONS[ghost.type].label}
              </span>
              <span
                className="text-[10px] leading-tight"
                style={{ color: ghostCat.blockSubText }}
              >
                {GATE_DEFINITIONS[ghost.type].shortHint}
              </span>
            </div>
          </div>
        );
      })()}
    </>
  );
}
