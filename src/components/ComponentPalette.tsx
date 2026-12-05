import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronRight,
  FolderOpen,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { ChallengeDefinition } from '../types/challenge';
import type { CustomBlockLibraryItem, GateType, ThemeMode } from '../types/circuit';
import {
  getChallengeGateRestrictionReason,
  isGateAllowedInChallenge,
} from '../utils/challenges';
import {
  CUSTOM_IC_LIMITS,
  wouldCreateCircularDependency,
} from '../utils/customBlockValidation';
import {
  GATE_DEFINITIONS,
  getGatesForPaletteTab,
  type PaletteTabCategory,
} from '../utils/gates';
import {
  CANVAS_THEMES,
  ROLE_CATEGORY_META,
  getGateVisualCategory,
  getRoleCategoryMeta,
} from '../utils/theme';
import { GateSymbol } from './GateSymbol';

interface ComponentPaletteProps {
  customLibrary: CustomBlockLibraryItem[];
  theme: ThemeMode;
  activeChallenge?: ChallengeDefinition | null;
  isEditingSubCircuit?: boolean;
  editingLibraryId?: string | null;
  readOnlyTemplate?: boolean;
  onAddGate: (type: GateType) => void;
  onAddCustomBlock: (item: CustomBlockLibraryItem) => void;
  onEditCustomBlock?: (item: CustomBlockLibraryItem) => void;
  onRenameCustomBlock?: (id: string, newTitle: string) => void;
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
  dotColor: string;
}

const ALL_PALETTE_GATES: GateType[] = [
  ...getGatesForPaletteTab('all'),
  'REROUTE',
];

const RAIL_BUTTON_HEIGHT = 48;
const RAIL_BUTTON_GAP = 4;

export function ComponentPalette({
  customLibrary,
  theme,
  activeChallenge = null,
  isEditingSubCircuit = false,
  editingLibraryId = null,
  readOnlyTemplate = false,
  onAddGate,
  onAddCustomBlock,
  onEditCustomBlock,
  onRenameCustomBlock,
  onDeleteCustomBlock,
  onDragStartGate,
  onPointerDropGate,
}: ComponentPaletteProps) {
  const [category, setCategory] = useState<PaletteTabCategory>('starter');
  const [drawerOpen, setDrawerOpen] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [hoveredGate, setHoveredGate] = useState<GateType | null>(null);
  const [ghost, setGhost] = useState<DragGhost | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState<string>('');
  const paletteTokens = CANVAS_THEMES[theme];
  const dragStateRef = useRef<{
    type: GateType;
    pointerId: number;
    startX: number;
    startY: number;
    orientation: 'horizontal' | 'vertical';
    draggingOut: boolean;
  } | null>(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const isSearching = normalizedQuery.length > 0;

  const visibleGates = useMemo(() => {
    if (isSearching) {
      return ALL_PALETTE_GATES.filter((type) => {
        const def = GATE_DEFINITIONS[type];
        const role = getRoleCategoryMeta(type);
        const haystack = [
          type,
          def.label,
          def.japaneseName,
          def.shortHint,
          def.description,
          role.code,
          role.labelJa,
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(normalizedQuery);
      });
    }
    const base = getGatesForPaletteTab(category);
    if (category === 'starter' || category === 'all') {
      return [...base, 'REROUTE' as GateType];
    }
    return base;
  }, [category, isSearching, normalizedQuery]);

  const filteredCustomLibrary = useMemo(() => {
    if (!isSearching) return customLibrary;
    return customLibrary.filter((item) => {
      const haystack = [
        item.title,
        item.memo ?? '',
        'custom',
        'オリジナル回路',
        'マイic',
        'カスタム',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [customLibrary, isSearching, normalizedQuery]);

  const startRenameCustomIc = (item: CustomBlockLibraryItem) => {
    setRenamingId(item.id);
    setRenameDraft(item.title);
  };

  const commitRenameCustomIc = (id: string) => {
    const cleaned = renameDraft.trim().slice(0, CUSTOM_IC_LIMITS.MAX_TITLE_LENGTH);
    if (cleaned && onRenameCustomBlock) {
      onRenameCustomBlock(id, cleaned);
    }
    setRenamingId(null);
  };

  const cancelRenameCustomIc = () => {
    setRenamingId(null);
    setRenameDraft('');
  };

  const handleItemPointerDown = (
    e: React.PointerEvent,
    type: GateType,
    orientation: 'horizontal' | 'vertical',
  ) => {
    if (readOnlyTemplate) return;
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
      dotColor: ROLE_CATEGORY_META.logic.hex,
    },
    {
      id: 'io',
      label: '入出力',
      railLabel: '入出力',
      mobileLabel: '入出力',
      dotColor: ROLE_CATEGORY_META.input.hex,
    },
    {
      id: 'basic',
      label: '基本ゲート',
      railLabel: 'ゲート',
      mobileLabel: 'ゲート',
      dotColor: ROLE_CATEGORY_META.logic.hex,
    },
    {
      id: 'advanced',
      label: '高度な回路',
      railLabel: '高度',
      mobileLabel: '高度',
      dotColor: ROLE_CATEGORY_META.processing.hex,
    },
    {
      id: 'custom',
      label: `マイIC (${customLibrary.length})`,
      railLabel: 'マイIC',
      mobileLabel: customLibrary.length > 0 ? `IC(${customLibrary.length})` : 'マイIC',
      dotColor: ROLE_CATEGORY_META.custom.hex,
    },
    {
      id: 'all',
      label: 'すべて',
      railLabel: 'すべて',
      mobileLabel: 'すべて',
      dotColor: ROLE_CATEGORY_META.wiring.hex,
    },
  ];

  const activeTabIndex = Math.max(
    0,
    tabs.findIndex((t) => t.id === category),
  );
  const activeTabMeta = tabs[activeTabIndex] ?? tabs[0];
  const hoveredDef = hoveredGate ? GATE_DEFINITIONS[hoveredGate] : null;
  const hoveredRole = hoveredGate ? getRoleCategoryMeta(hoveredGate) : null;
  const hoveredRestriction = readOnlyTemplate
    ? '右上の「複製して編集」でマイ回路化すると部品を追加できます。'
    : hoveredGate && activeChallenge
      ? getChallengeGateRestrictionReason(activeChallenge, hoveredGate)
      : null;
  const defaultTabHint = readOnlyTemplate
    ? '右上の「複製して編集」で部品を追加・編集できます'
    : activeChallenge
      ? '使用できるブロックを配置し、固定ピンと接続して「採点する」を押してください'
      : isEditingSubCircuit
        ? 'INPUT / OUTPUT が外部ピンになります'
        : category === 'advanced'
          ? '制御(CLOCK)・記憶(D-FF)・演算(加算器/MUX)'
          : category === 'custom'
            ? '複数部品を選んで「オリジナル回路化」で登録'
            : 'クリック・ドラッグでキャンバスに配置';

  const renderHorizontalGateButton = (type: GateType) => {
    const def = GATE_DEFINITIONS[type];
    const roleCategory = getGateVisualCategory(type);
    const catToken = paletteTokens.categoryColors[roleCategory];
    const roleMeta = ROLE_CATEGORY_META[roleCategory];
    const challengeAllowed = activeChallenge
      ? isGateAllowedInChallenge(activeChallenge, type)
      : true;
    const isAllowed = !readOnlyTemplate && challengeAllowed;
    const restrictionReason = readOnlyTemplate
      ? 'テンプレートは閲覧専用です（「複製して編集」で編集可能）'
      : activeChallenge
        ? getChallengeGateRestrictionReason(activeChallenge, type)
        : null;

    return (
      <button
        key={type}
        type="button"
        draggable={isAllowed}
        aria-disabled={!isAllowed}
        data-testid={`palette-${type}`}
        data-role={roleCategory}
        data-restricted={!isAllowed ? 'true' : undefined}
        title={restrictionReason ?? `${def.japaneseName} [${roleMeta.labelJa}]（${def.shortHint}）`}
        aria-label={
          isAllowed
            ? `${def.japaneseName}を追加（${roleMeta.labelJa}・${def.shortHint}）`
            : `${def.japaneseName}は現在配置不可（${restrictionReason}）`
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
                borderColor: catToken.blockBorder,
              }
            : undefined
        }
        className={`studio-block-tile group relative flex flex-col items-center justify-center shrink-0 min-w-[82px] sm:min-w-[88px] h-[68px] px-2 py-1.5 rounded-lg border overflow-hidden ${
          isAllowed
            ? 'cursor-grab active:cursor-grabbing'
            : 'bg-[var(--surface-recessed)] border-[var(--border-divider)] opacity-45 cursor-not-allowed'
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
          strokeColor={isAllowed ? catToken.blockIconStroke : paletteTokens.textMuted}
        />
        <span
          className="text-[11px] font-bold font-mono-tabular leading-none mt-1.5 whitespace-nowrap"
          style={{ color: isAllowed ? catToken.blockText : 'var(--text-muted)' }}
        >
          {def.label}
        </span>
        <span
          className="text-[9.5px] leading-none mt-1 whitespace-nowrap"
          style={{ color: isAllowed ? catToken.blockSubText : 'var(--text-muted)' }}
        >
          {!challengeAllowed ? '使用制限' : def.shortHint}
        </span>
      </button>
    );
  };

  const renderSidebarGateCard = (type: GateType) => {
    const def = GATE_DEFINITIONS[type];
    const roleCategory = getGateVisualCategory(type);
    const catToken = paletteTokens.categoryColors[roleCategory];
    const roleMeta = ROLE_CATEGORY_META[roleCategory];
    const challengeAllowed = activeChallenge
      ? isGateAllowedInChallenge(activeChallenge, type)
      : true;
    const isAllowed = !readOnlyTemplate && challengeAllowed;
    const restrictionReason = readOnlyTemplate
      ? 'テンプレートは閲覧専用です（「複製して編集」で編集可能）'
      : activeChallenge
        ? getChallengeGateRestrictionReason(activeChallenge, type)
        : null;

    return (
      <button
        key={type}
        type="button"
        draggable={isAllowed}
        aria-disabled={!isAllowed}
        data-testid={`palette-sidebar-${type}`}
        data-role={roleCategory}
        data-restricted={!isAllowed ? 'true' : undefined}
        title={restrictionReason ?? `${def.japaneseName} [${roleMeta.labelJa}]（${def.shortHint}）`}
        aria-label={
          isAllowed
            ? `${def.japaneseName}を追加（${roleMeta.labelJa}・${def.shortHint}）`
            : `${def.japaneseName}は現在配置不可（${restrictionReason}）`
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
                borderColor: catToken.blockBorder,
              }
            : undefined
        }
        className={`studio-block-tile group relative w-full flex items-center gap-2.5 py-2 px-2.5 rounded-lg border text-left overflow-hidden ${
          isAllowed
            ? 'cursor-grab active:cursor-grabbing'
            : 'bg-[var(--surface-recessed)] border-[var(--border-divider)] opacity-45 cursor-not-allowed'
        }`}
      >
        <div className="w-8 h-6 flex items-center justify-center shrink-0">
          <GateSymbol
            type={type}
            width={30}
            height={18}
            className="w-[30px] h-[18px]"
            strokeColor={isAllowed ? catToken.blockIconStroke : paletteTokens.textMuted}
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1">
            <span
              className="text-[11.5px] font-bold font-mono-tabular leading-tight truncate"
              style={{ color: isAllowed ? catToken.blockText : 'var(--text-muted)' }}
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
            {!challengeAllowed ? '使用制限' : def.shortHint}
          </span>
        </div>
      </button>
    );
  };

  const renderSidebarCustomCard = (item: CustomBlockLibraryItem) => {
    const customColor = paletteTokens.categoryColors.custom;
    const isCircular = Boolean(
      editingLibraryId &&
        wouldCreateCircularDependency(editingLibraryId, item.id, customLibrary),
    );
    const disabled = Boolean(activeChallenge) || readOnlyTemplate || isCircular;
    const isRenaming = renamingId === item.id;
    const lockReason = isCircular
      ? '循環参照になるため内部へ配置できません'
      : readOnlyTemplate
        ? 'テンプレートは閲覧専用です'
        : activeChallenge
          ? '課題モードでは使用不可'
          : null;

    if (isRenaming) {
      return (
        <form
          key={item.id}
          onSubmit={(e) => {
            e.preventDefault();
            commitRenameCustomIc(item.id);
          }}
          data-testid={`custom-lib-rename-form-${item.id}`}
          className="rounded-lg border border-[var(--brand-primary)] bg-[var(--surface-recessed)] p-1.5 flex items-center gap-1"
        >
          <input
            type="text"
            autoFocus
            data-testid={`custom-lib-rename-input-${item.id}`}
            value={renameDraft}
            maxLength={CUSTOM_IC_LIMITS.MAX_TITLE_LENGTH}
            aria-label="カスタムIC名を入力"
            onChange={(e) => setRenameDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                cancelRenameCustomIc();
              }
            }}
            className="min-w-0 flex-1 h-7 px-2 rounded bg-[var(--surface-panel)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] focus:outline-none"
          />
          <button
            type="submit"
            data-testid={`custom-lib-rename-save-${item.id}`}
            aria-label="名前を保存"
            className="h-7 w-7 rounded flex items-center justify-center text-[var(--success-text)] hover:bg-[var(--surface-hover)] shrink-0 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={cancelRenameCustomIc}
            aria-label="キャンセル"
            className="h-7 w-7 rounded flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--surface-hover)] shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </form>
      );
    }

    return (
      <div
        key={item.id}
        draggable={!disabled}
        onDragStart={(e) => {
          if (disabled) {
            e.preventDefault();
            return;
          }
          e.dataTransfer.setData('application/logigrid-custom-id', item.id);
          e.dataTransfer.effectAllowed = 'copy';
          onDragStartGate('CUSTOM');
        }}
        onDragEnd={() => onDragStartGate(null)}
        data-testid={`custom-lib-sidebar-${item.id}`}
        data-circular={isCircular ? 'true' : undefined}
        style={
          disabled
            ? undefined
            : {
                backgroundColor: customColor.blockFill,
                borderColor: customColor.blockBorder,
              }
        }
        className={`studio-block-tile relative rounded-lg border py-2 pl-2 pr-1 flex items-center gap-0.5 overflow-hidden ${
          disabled
            ? 'bg-[var(--surface-recessed)] border-[var(--border-divider)] opacity-55 cursor-not-allowed'
            : 'cursor-grab active:cursor-grabbing'
        }`}
      >
        <button
          type="button"
          disabled={disabled}
          onClick={() => onAddCustomBlock(item)}
          className="flex items-center gap-1.5 text-left min-w-0 flex-1 py-0.5 cursor-pointer disabled:cursor-not-allowed"
          title={
            lockReason ??
            `${item.title} をキャンバスに配置（IN:${item.block.inputs.length} / OUT:${item.block.outputs.length} / ${item.block.nodes.length}部品）`
          }
        >
          {isCircular ? (
            <Lock className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
          ) : (
            <GateSymbol
              type="CUSTOM"
              width={22}
              height={15}
              className="w-[22px] h-[15px] shrink-0"
              strokeColor={disabled ? paletteTokens.textMuted : customColor.blockIconStroke}
            />
          )}
          <div className="min-w-0 flex-1">
            <span
              className="block text-[11.5px] font-bold truncate w-full leading-tight"
              style={{ color: disabled ? 'var(--text-muted)' : customColor.blockText }}
            >
              {item.title}
            </span>
            <span
              className="block text-[9.5px] font-mono-tabular mt-0.5 whitespace-nowrap"
              style={{ color: disabled ? 'var(--text-muted)' : customColor.blockSubText }}
            >
              {isCircular
                ? '循環参照のため不可'
                : `${item.block.inputs.length}入力 · ${item.block.outputs.length}出力`}
            </span>
          </div>
        </button>

        {!activeChallenge && (
          <div className="flex items-center shrink-0">
            {onRenameCustomBlock && (
              <button
                type="button"
                data-testid={`custom-lib-rename-${item.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  startRenameCustomIc(item);
                }}
                aria-label={`${item.title}の名前を変更`}
                title="名前を変更"
                className={`h-6 w-6 rounded flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                  disabled
                    ? 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                    : 'text-white/85 hover:text-white hover:bg-black/20'
                }`}
              >
                <Pencil className="w-3 h-3" />
              </button>
            )}
            {onEditCustomBlock && !disabled && (
              <button
                type="button"
                data-testid={`custom-lib-edit-${item.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onEditCustomBlock(item);
                }}
                aria-label={`${item.title}の内部回路を編集`}
                title="内部回路を編集"
                className="h-6 w-6 rounded flex items-center justify-center text-white/85 hover:text-white hover:bg-black/20 transition-colors shrink-0 cursor-pointer"
              >
                <FolderOpen className="w-3 h-3" />
              </button>
            )}
            <button
              type="button"
              data-testid={`custom-lib-delete-${item.id}`}
              onClick={(e) => {
                e.stopPropagation();
                onDeleteCustomBlock(item.id);
              }}
              aria-label={`${item.title}をライブラリから削除`}
              title="ライブラリから削除"
              className={`h-6 w-6 rounded flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                disabled
                  ? 'text-[var(--text-muted)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-bg)]'
                  : 'text-white/80 hover:text-white hover:bg-black/20'
              }`}
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {/* DESKTOP (>= 1024px): Left Category Rail + Collapsible Block Drawer */}
      <aside
        aria-label="論理ゲートパレット"
        data-testid="palette-desktop-sidebar"
        className="hidden lg:flex shrink-0 h-full z-30 bg-[var(--surface-panel)] border-r border-[var(--border-subtle)] pl-[var(--safe-left)] pb-[var(--safe-bottom)] select-none"
      >
        {/* Role Category Rail (64px) with smooth sliding active indicator */}
        <nav
          aria-label="ブロックカテゴリ"
          className="w-[64px] shrink-0 h-full bg-[var(--surface-subtle)] border-r border-[var(--border-divider)] flex flex-col items-center py-2.5 gap-1"
        >
          <div className="relative flex-1 flex flex-col items-center gap-1 w-full px-1 overflow-y-auto no-scrollbar">
            {/* Sliding active background indicator */}
            {!isSearching && drawerOpen && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1 right-1 top-0 rounded-lg bg-[var(--surface-panel)] border border-[var(--border-strong)] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
                style={{
                  height: `${RAIL_BUTTON_HEIGHT}px`,
                  transform: `translateY(${activeTabIndex * (RAIL_BUTTON_HEIGHT + RAIL_BUTTON_GAP)}px)`,
                }}
              />
            )}

            {tabs.map((tab) => {
              const active = !isSearching && category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`palette-rail-${tab.id}`}
                  aria-label={tab.label}
                  aria-pressed={active}
                  onClick={() => {
                    setSearchQuery('');
                    if (active && drawerOpen) {
                      setCategory(tab.id);
                    } else {
                      setCategory(tab.id);
                      setDrawerOpen(true);
                    }
                    setHoveredGate(null);
                  }}
                  style={{ height: `${RAIL_BUTTON_HEIGHT}px` }}
                  className={`relative z-10 w-full px-1 rounded-lg flex flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                    active && drawerOpen
                      ? 'text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span
                    className={`w-3.5 h-3.5 rounded-full shrink-0 transition-transform duration-200 motion-reduce:transition-none ${
                      active && drawerOpen ? 'scale-110' : 'scale-100'
                    }`}
                    style={{ backgroundColor: tab.dotColor }}
                    aria-hidden="true"
                  />
                  <span className="text-[10px] font-semibold leading-none whitespace-nowrap">
                    {tab.railLabel}
                  </span>
                </button>
              );
            })}
          </div>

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

        {/* Collapsible Block Drawer (204px) */}
        {drawerOpen && (
          <div className="w-[204px] shrink-0 h-full flex flex-col bg-[var(--surface-panel)]">
            {/* Drawer Header + Inline Component Search */}
            <div className="px-2.5 pt-2.5 pb-2 border-b border-[var(--border-divider)] space-y-2 shrink-0">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 transition-colors duration-200"
                    style={{
                      backgroundColor: isSearching
                        ? 'var(--brand-primary)'
                        : activeTabMeta.dotColor,
                    }}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-bold text-[var(--text-primary)] truncate">
                    {isSearching ? '検索結果' : activeTabMeta.label}
                  </span>
                </div>
                <span className="text-[10.5px] font-mono-tabular text-[var(--text-muted)] shrink-0">
                  {isSearching
                    ? visibleGates.length + filteredCustomLibrary.length
                    : category === 'custom'
                      ? customLibrary.length
                      : visibleGates.length}
                </span>
              </div>

              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  data-testid="palette-search-input"
                  aria-label="部品を絞り込み検索"
                  placeholder="部品を検索 (AND, 記憶...)"
                  className="w-full h-8 pl-8 pr-7 rounded-md bg-[var(--surface-recessed)] border border-[var(--border-subtle)] text-[11.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--brand-primary)] transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="部品検索をクリア"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 h-5 w-5 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            {/* Scrollable Block List with crisp tab-switch entrance */}
            <div className="flex-1 overflow-y-auto px-2.5 py-2.5 no-scrollbar">
              <div
                key={isSearching ? 'search' : category}
                className="space-y-2 animate-palette-enter"
              >
                {isSearching ? (
                  <>
                    {visibleGates.length === 0 && filteredCustomLibrary.length === 0 ? (
                      <div className="p-3 rounded-lg bg-[var(--surface-recessed)] border border-[var(--border-divider)] text-[11px] text-[var(--text-secondary)] text-center">
                        「{searchQuery}」に一致する部品はありません
                      </div>
                    ) : (
                      <>
                        {visibleGates.map((type) => renderSidebarGateCard(type))}
                        {filteredCustomLibrary.length > 0 && (
                          <>
                            <div className="pt-2 pb-0.5 px-0.5 flex items-center gap-2">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: ROLE_CATEGORY_META.custom.hex }}
                              />
                              <span className="text-[10px] font-semibold text-[var(--text-muted)] whitespace-nowrap">
                                マイIC（オリジナル回路）
                              </span>
                              <span className="h-px flex-1 bg-[var(--border-divider)]" />
                            </div>
                            {filteredCustomLibrary.map((item) => renderSidebarCustomCard(item))}
                          </>
                        )}
                      </>
                    )}
                  </>
                ) : category !== 'custom' ? (
                  <>
                    {visibleGates.map((type, idx) => {
                      const roleCat = getGateVisualCategory(type);
                      const prevRoleCat =
                        idx > 0 ? getGateVisualCategory(visibleGates[idx - 1]) : null;
                      const showRoleHeader =
                        (category === 'starter' ||
                          category === 'all' ||
                          category === 'io' ||
                          category === 'advanced') &&
                        roleCat !== prevRoleCat;
                      const roleMeta = ROLE_CATEGORY_META[roleCat];

                      return (
                        <React.Fragment key={type}>
                          {showRoleHeader && (
                            <div
                              className={`${idx === 0 ? 'pt-0.5' : 'pt-2.5'} pb-0.5 px-0.5 flex items-center gap-1.5`}
                            >
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: roleMeta.hex }}
                                aria-hidden="true"
                              />
                              <span className="text-[10px] font-bold tracking-wide text-[var(--text-secondary)] whitespace-nowrap">
                                {roleMeta.labelJa}
                              </span>
                              <span className="text-[9px] font-mono-tabular text-[var(--text-muted)] whitespace-nowrap">
                                {roleMeta.code}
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
                        className="group w-full mt-1 py-2.5 px-2.5 rounded-lg border border-dashed border-[var(--border-strong)] bg-transparent hover:bg-[var(--surface-hover)] text-left flex items-center justify-between gap-2 transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold text-[var(--text-primary)] truncate">
                            高度な回路を見る
                          </div>
                          <div className="text-[9.5px] text-[var(--text-muted)] truncate mt-0.5">
                            制御・記憶・演算回路
                          </div>
                        </div>
                        <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:translate-x-0.5 transition-transform shrink-0" />
                      </button>
                    )}
                  </>
                ) : activeChallenge ? (
                  <div className="p-3 rounded-lg bg-[var(--surface-recessed)] border border-[var(--border-divider)] text-[11px] text-[var(--text-secondary)] leading-relaxed">
                    課題モードでは標準論理ゲートのみを使用して解答します（マイICは使用できません）。
                  </div>
                ) : customLibrary.length === 0 ? (
                  <div className="p-3 rounded-lg bg-[var(--surface-recessed)] border border-[var(--border-divider)] text-[11px] text-[var(--text-secondary)] leading-relaxed space-y-1.5">
                    <div className="font-semibold text-[var(--text-primary)]">
                      まだマイICがありません
                    </div>
                    <p>
                      キャンバス上で複数の部品を選択し、「オリジナル回路を作成」から登録すると、ここから何度でも再利用できます。
                    </p>
                  </div>
                ) : (
                  customLibrary.map((item) => renderSidebarCustomCard(item))
                )}
              </div>
            </div>

            {/* Contextual Beginner-Friendly Guide Footer */}
            <div
              data-testid="palette-sidebar-guide"
              className="px-3 py-2.5 border-t border-[var(--border-divider)] bg-[var(--surface-subtle)] shrink-0 min-h-[70px] flex flex-col justify-center"
            >
              {hoveredDef && hoveredRole ? (
                <>
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[11px] font-bold text-[var(--text-primary)] truncate">
                      {hoveredDef.japaneseName}
                    </span>
                    <span
                      className="text-[9.5px] font-mono-tabular font-semibold shrink-0"
                      style={{
                        color: paletteTokens.categoryColors[hoveredRole.id].text,
                      }}
                    >
                      {hoveredRole.labelJa}
                    </span>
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

      {/* MOBILE & TABLET (< 1024px): Bottom Horizontal Studio Palette */}
      <section
        aria-label="論理ゲートパレット"
        data-testid="palette-mobile-dock"
        className="lg:hidden shrink-0 z-30 bg-[var(--surface-panel)] border-t border-[var(--border-subtle)] pt-1.5 pb-[calc(0.5rem+var(--safe-bottom))] pl-[calc(0.5rem+var(--safe-left))] pr-[calc(0.5rem+var(--safe-right))] sm:pl-[calc(1rem+var(--safe-left))] sm:pr-[calc(1rem+var(--safe-right))]"
      >
        <div className="flex items-center justify-between gap-2 mb-2 border-b border-[var(--border-divider)]">
          <div
            data-testid="palette-tabs-strip"
            className="relative grid grid-cols-6 w-full sm:flex sm:w-auto sm:items-center sm:gap-1 shrink-0"
          >
            {tabs.map((tab) => {
              const active = !isSearching && category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`palette-tab-${tab.id}`}
                  aria-label={tab.label}
                  onClick={() => {
                    setSearchQuery('');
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
                    style={{ backgroundColor: tab.dotColor }}
                    aria-hidden="true"
                  />
                  <span className="sm:hidden">{tab.mobileLabel}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="hidden sm:flex items-center gap-2 min-w-0 pb-1">
            <div className="relative w-36 md:w-44">
              <Search
                className="w-3 h-3 text-[var(--text-muted)] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="部品を絞り込み"
                placeholder="部品を検索..."
                className="w-full h-6 pl-6 pr-5 rounded bg-[var(--surface-recessed)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--brand-primary)]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="クリア"
                  className="absolute right-1 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        </div>

        {(isSearching || category !== 'custom') && (
          <div
            key={isSearching ? 'm-search' : `m-${category}`}
            className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 pt-0.5 animate-palette-enter"
          >
            {visibleGates.map((type, idx) => {
              const prevType = idx > 0 ? visibleGates[idx - 1] : null;
              const showGroupDivider =
                !isSearching &&
                (category === 'starter' || category === 'all') &&
                prevType !== null &&
                getGateVisualCategory(prevType) !== getGateVisualCategory(type);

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

            {!isSearching && category === 'starter' && (
              <>
                <div
                  className="w-px h-10 bg-[var(--border-subtle)] mx-0.5 shrink-0"
                  aria-hidden="true"
                />
                <button
                  type="button"
                  data-testid="palette-open-advanced"
                  onClick={() => setCategory('advanced')}
                  className="group flex flex-col items-center justify-center shrink-0 min-w-[88px] h-[68px] px-2.5 rounded-lg border border-dashed border-[var(--border-strong)] bg-transparent hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold whitespace-nowrap">
                    <span>高度な回路</span>
                    <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:translate-x-0.5 transition-transform" />
                  </span>
                  <span className="text-[9.5px] text-[var(--text-muted)] leading-none mt-1.5 whitespace-nowrap">
                    制御・記憶・演算
                  </span>
                </button>
              </>
            )}
          </div>
        )}

        {!isSearching && category === 'custom' && (
          <div
            key="m-custom"
            className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 pt-0.5 min-h-[68px] animate-palette-enter"
          >
            {activeChallenge ? (
              <div className="text-xs text-[var(--text-muted)] px-2 py-2">
                課題モードでは標準論理ゲートのみを使用して解答します（マイICは使用できません）。
              </div>
            ) : customLibrary.length === 0 ? (
              <div className="text-xs text-[var(--text-muted)] px-2 py-2">
                複数の部品を選んで「オリジナル回路を作成」すると、自分だけのオリジナルICをここから配置できます。
              </div>
            ) : (
              customLibrary.map((item) => {
                const customColor = paletteTokens.categoryColors.custom;
                const isCircular = Boolean(
                  editingLibraryId &&
                    wouldCreateCircularDependency(editingLibraryId, item.id, customLibrary),
                );
                const disabled = readOnlyTemplate || isCircular;
                const isRenaming = renamingId === item.id;

                if (isRenaming) {
                  return (
                    <form
                      key={item.id}
                      onSubmit={(e) => {
                        e.preventDefault();
                        commitRenameCustomIc(item.id);
                      }}
                      className="shrink-0 h-[68px] rounded-lg border border-[var(--brand-primary)] bg-[var(--surface-recessed)] px-2 flex items-center gap-1"
                    >
                      <input
                        type="text"
                        autoFocus
                        value={renameDraft}
                        maxLength={CUSTOM_IC_LIMITS.MAX_TITLE_LENGTH}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') {
                            e.stopPropagation();
                            cancelRenameCustomIc();
                          }
                        }}
                        className="w-28 h-8 px-2 rounded bg-[var(--surface-panel)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] focus:outline-none"
                      />
                      <button
                        type="submit"
                        aria-label="保存"
                        className="h-7 w-7 rounded flex items-center justify-center text-[var(--success-text)] cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={cancelRenameCustomIc}
                        aria-label="キャンセル"
                        className="h-7 w-7 rounded flex items-center justify-center text-[var(--text-muted)] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  );
                }

                return (
                  <div
                    key={item.id}
                    data-testid={`custom-lib-${item.id}`}
                    style={
                      disabled
                        ? undefined
                        : {
                            backgroundColor: customColor.blockFill,
                            borderColor: customColor.blockBorder,
                          }
                    }
                    className={`studio-block-tile relative shrink-0 flex items-center gap-1 rounded-lg border pl-3 pr-1 h-[68px] overflow-hidden ${
                      disabled
                        ? 'bg-[var(--surface-recessed)] border-[var(--border-divider)] opacity-55'
                        : ''
                    }`}
                  >
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => onAddCustomBlock(item)}
                      className="flex flex-col items-start justify-center text-left min-w-[96px] max-w-[152px] h-full cursor-pointer disabled:cursor-not-allowed"
                      title={
                        isCircular
                          ? '循環参照になるため内部へ配置できません'
                          : readOnlyTemplate
                            ? 'テンプレートは閲覧専用です'
                            : `${item.title} をキャンバスに配置`
                      }
                    >
                      <span
                        className={`text-xs font-bold truncate w-full ${
                          disabled ? 'text-[var(--text-muted)]' : 'text-white'
                        }`}
                      >
                        {item.title}
                      </span>
                      <span
                        className="text-[10px] font-mono-tabular mt-1"
                        style={{
                          color: disabled ? 'var(--text-muted)' : customColor.blockSubText,
                        }}
                      >
                        {isCircular
                          ? '循環参照不可'
                          : `IN:${item.block.inputs.length} · OUT:${item.block.outputs.length} · ${item.block.nodes.length}部品`}
                      </span>
                    </button>
                    {onRenameCustomBlock && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          startRenameCustomIc(item);
                        }}
                        aria-label={`${item.title}の名前を変更`}
                        className={`h-7 w-7 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                          disabled
                            ? 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)]'
                            : 'text-white/85 hover:text-white hover:bg-black/15'
                        }`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {onEditCustomBlock && !disabled && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditCustomBlock(item);
                        }}
                        aria-label={`${item.title}の内部回路を編集`}
                        className="h-7 w-7 rounded-md flex items-center justify-center text-white/85 hover:text-white hover:bg-black/15 transition-colors cursor-pointer"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteCustomBlock(item.id);
                      }}
                      aria-label={`${item.title}をライブラリから削除`}
                      className={`h-7 w-7 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                        disabled
                          ? 'text-[var(--text-muted)] hover:text-[var(--danger-text)]'
                          : 'text-white/80 hover:text-white hover:bg-black/15'
                      }`}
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

      {/* Touch drag ghost preview */}
      {ghost && (() => {
        const ghostCat = paletteTokens.categoryColors[getGateVisualCategory(ghost.type)];
        return (
          <div
            className="fixed z-50 pointer-events-none -translate-x-1/2 -translate-y-1/2 py-2 px-3 rounded-lg border flex items-center gap-2.5 overflow-hidden"
            style={{
              left: ghost.x,
              top: ghost.y - 36,
              backgroundColor: ghostCat.blockFill,
              borderColor: ghostCat.blockBorder,
            }}
          >
            <GateSymbol
              type={ghost.type}
              width={30}
              height={19}
              strokeColor={ghostCat.blockIconStroke}
            />
            <div className="flex flex-col">
              <span
                className="text-xs font-bold font-mono-tabular leading-tight"
                style={{ color: ghostCat.blockText }}
              >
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
