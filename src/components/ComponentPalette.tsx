import React, { useMemo, useRef, useState } from 'react';
import { ChevronRight, Lock, Trash2 } from 'lucide-react';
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
import { CANVAS_THEMES } from '../utils/theme';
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
  const [hoveredGate, setHoveredGate] = useState<GateType | null>(null);
  const [ghost, setGhost] = useState<DragGhost | null>(null);
  const paletteTokens = CANVAS_THEMES[theme];
  const dragStateRef = useRef<{
    type: GateType;
    pointerId: number;
    startX: number;
    startY: number;
    draggingOut: boolean;
  } | null>(null);

  const visibleGates = useMemo(() => {
    const base = getGatesForPaletteTab(category);
    if (category === 'starter' || category === 'all') {
      return [...base, 'REROUTE' as GateType];
    }
    return base;
  }, [category]);

  const handleItemPointerDown = (e: React.PointerEvent, type: GateType) => {
    if (e.button === 2) return;
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
    dragStateRef.current = {
      type,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      draggingOut: false,
    };
  };

  const handleItemPointerMove = (e: React.PointerEvent) => {
    const state = dragStateRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    if (!state.draggingOut && dy < -26 && Math.abs(dy) > Math.abs(dx) * 1.15) {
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

  const tabs: { id: PaletteTabCategory; label: string; mobileLabel: string }[] = [
    { id: 'starter', label: '基本セット', mobileLabel: '基本' },
    { id: 'io', label: '入出力部品', mobileLabel: '入出力' },
    { id: 'basic', label: '基本ゲート', mobileLabel: 'ゲート' },
    { id: 'advanced', label: '高度な回路', mobileLabel: '高度' },
    {
      id: 'custom',
      label: `マイIC (${customLibrary.length})`,
      mobileLabel: customLibrary.length > 0 ? `IC(${customLibrary.length})` : 'マイIC',
    },
    { id: 'all', label: 'すべて', mobileLabel: 'すべて' },
  ];

  const hoveredDef = hoveredGate ? GATE_DEFINITIONS[hoveredGate] : null;
  const hoveredRestriction =
    hoveredGate && activeChallenge
      ? getChallengeGateRestrictionReason(activeChallenge, hoveredGate)
      : null;
  const defaultTabHint = activeChallenge
    ? '課題で使用できるゲートを配置し、固定ピンと接続して「採点する」を押してください'
    : category === 'advanced'
      ? 'カウンタ・メモリ・多ビット加算器など発展回路向けの部品'
      : category === 'custom'
        ? '複数部品を「1ブロック化」して保存すると再利用できます'
        : 'タップまたはドラッグで配置';

  const renderGateButton = (type: GateType) => {
    const def = GATE_DEFINITIONS[type];
    const isIo = def.category === 'io';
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
          handleItemPointerDown(e, type);
        }}
        onPointerMove={handleItemPointerMove}
        onPointerUp={handleItemPointerUpOrCancel}
        onPointerCancel={handleItemPointerUpOrCancel}
        className={`group relative flex flex-col items-center justify-center shrink-0 min-w-[78px] sm:min-w-[84px] h-[64px] px-2 rounded-lg border transition-colors ${
          isAllowed
            ? 'bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] border-[var(--border-subtle)] hover:border-[var(--border-strong)] cursor-grab active:cursor-grabbing'
            : 'bg-[var(--surface-recessed)] border-[var(--border-divider)] opacity-40 cursor-not-allowed'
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
          strokeColor={
            isIo ? paletteTokens.signalHigh : paletteTokens.gateSymbolIdle
          }
        />
        <span className="text-[11px] font-semibold font-mono-tabular text-[var(--text-primary)] leading-none mt-1.5 whitespace-nowrap">
          {def.label}
        </span>
        <span className="text-[9.5px] text-[var(--text-muted)] group-hover:text-[var(--text-secondary)] leading-none mt-1 whitespace-nowrap">
          {!isAllowed ? '使用制限' : def.shortHint}
        </span>
      </button>
    );
  };

  return (
    <>
      <section
        aria-label="論理ゲートパレット"
        className="shrink-0 z-30 bg-[var(--surface-panel)] border-t border-[var(--border-subtle)] px-2 sm:px-4 pt-1.5 pb-2"
      >
        {/* Flat underline category tabs + live contextual description */}
        <div className="flex items-center justify-between gap-3 mb-1.5 border-b border-[var(--border-divider)]">
          <div
            data-testid="palette-tabs-strip"
            className="grid grid-cols-6 w-full sm:flex sm:w-auto sm:items-center sm:gap-0.5 shrink-0"
          >
            {tabs.map((tab) => {
              const active = category === tab.id;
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
                  className={`h-8 sm:h-7 px-0.5 sm:px-2.5 text-[11px] font-medium border-b-2 -mb-px transition-colors whitespace-nowrap flex items-center justify-center shrink-0 cursor-pointer ${
                    active
                      ? 'border-[var(--text-primary)] text-[var(--text-primary)]'
                      : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span className="sm:hidden">{tab.mobileLabel}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Inline calm learning guide — updates live on hover without layout shift */}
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
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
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
                      className="w-px h-9 bg-[var(--border-subtle)] mx-1 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  {renderGateButton(type)}
                </React.Fragment>
              );
            })}

            {/* Gentle progressive-disclosure bridge from Starter kit to Advanced circuits */}
            {category === 'starter' && (
              <>
                <div
                  className="w-px h-9 bg-[var(--border-subtle)] mx-1 shrink-0"
                  aria-hidden="true"
                />
                <button
                  type="button"
                  data-testid="palette-open-advanced"
                  onClick={() => setCategory('advanced')}
                  className="group flex flex-col items-center justify-center shrink-0 min-w-[84px] h-[64px] px-2.5 rounded-lg border border-dashed border-[var(--border-strong)] bg-transparent hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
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
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 min-h-[64px]">
            {activeChallenge ? (
              <div className="text-xs text-[var(--text-muted)] px-2 py-2">
                課題モードでは標準論理ゲートのみを使用して解答します（マイICは使用できません）。
              </div>
            ) : customLibrary.length === 0 ? (
              <div className="text-xs text-[var(--text-muted)] px-2 py-2">
                複数の部品を選んで「1ブロック化」→「マイICライブラリに保存」すると、自分だけのオリジナルICをここから配置できます。
              </div>
            ) : (
              customLibrary.map((item) => (
                <div
                  key={item.id}
                  data-testid={`custom-lib-${item.id}`}
                  className="shrink-0 flex items-center gap-1 rounded-lg bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] pl-2.5 pr-1 h-[64px] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onAddCustomBlock(item)}
                    className="flex flex-col items-start justify-center text-left min-w-[96px] max-w-[152px] h-full cursor-pointer"
                    title={`${item.title} をキャンバスに配置`}
                  >
                    <span className="text-xs font-semibold text-[var(--text-primary)] truncate w-full">
                      {item.title}
                    </span>
                    <span className="text-[10px] font-mono-tabular text-[var(--text-muted)] mt-1">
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
                    className="h-7 w-7 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-bg)] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </section>

      {/* Touch drag ghost preview */}
      {ghost && (
        <div
          className="fixed z-50 pointer-events-none -translate-x-1/2 -translate-y-1/2 px-3 py-2 rounded-lg surface-floating border border-[var(--border-strong)] flex items-center gap-2"
          style={{ left: ghost.x, top: ghost.y - 36 }}
        >
          <GateSymbol
            type={ghost.type}
            width={34}
            height={22}
            strokeColor={paletteTokens.textPrimary}
          />
          <div className="flex flex-col">
            <span className="text-xs font-semibold font-mono-tabular text-[var(--text-primary)] leading-tight">
              {GATE_DEFINITIONS[ghost.type].label}
            </span>
            <span className="text-[10px] text-[var(--text-muted)] leading-tight">
              {GATE_DEFINITIONS[ghost.type].shortHint}
            </span>
          </div>
        </div>
      )}
    </>
  );
}
