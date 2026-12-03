import { useEffect, useRef, useState } from 'react';
import {
  AlignHorizontalJustifyStart,
  AlignVerticalJustifyStart,
  AlignVerticalSpaceAround,
  ArrowLeftRight,
  Box,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Copy,
  CopyPlus,
  FolderOutput,
  GitFork,
  Pencil,
  PlusCircle,
  RefreshCw,
  StickyNote,
  Trash2,
  Unlink2,
  X,
} from 'lucide-react';
import WarmTooltip, { WarmTooltipGroup } from '@/components/WarmTooltip';
import type { GateType, ThemeMode } from '../types/circuit';
import {
  getReplacementGateGroups,
  type NodeAlignment,
} from '../utils/circuitOps';
import { GATE_DEFINITIONS } from '../utils/gates';
import { CANVAS_THEMES } from '../utils/theme';
import { GateSymbol } from './GateSymbol';

interface SelectionToolbarProps {
  selectedNodeCount: number;
  selectedWireCount: number;
  selectedGroupId: string | null;
  selectedSingleNodeType?: GateType | null;
  isSingleCustomSelected: boolean;
  canEditSelectedNode?: boolean;
  isInspectorOpen?: boolean;
  hasClipboard: boolean;
  theme: ThemeMode;
  onToggleInspector?: () => void;
  onReplaceSelectedGate?: (nextType: GateType) => void;
  onCopy: () => void;
  onPaste: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onGroupSelection: () => void;
  onBundleSelection: () => void;
  onUnpackSelectedCustom: () => void;
  onBundleSelectedGroup: () => void;
  onDeleteSelectedGroup: () => void;
  onAlignNodes?: (alignment: NodeAlignment) => void;
  onRewireStart?: () => void;
  onRewireEnd?: () => void;
  onInsertRerouteOnSelectedWire?: () => void;
  onBranchFromSelectedReroute?: () => void;
  onDissolveSelectedReroute?: () => void;
  onClearSelection: () => void;
}

export function SelectionToolbar({
  selectedNodeCount,
  selectedWireCount,
  selectedGroupId,
  selectedSingleNodeType = null,
  isSingleCustomSelected,
  canEditSelectedNode = false,
  isInspectorOpen = false,
  hasClipboard,
  theme,
  onToggleInspector,
  onReplaceSelectedGate,
  onCopy,
  onPaste,
  onDuplicate,
  onDelete,
  onGroupSelection,
  onBundleSelection,
  onUnpackSelectedCustom,
  onBundleSelectedGroup,
  onDeleteSelectedGroup,
  onAlignNodes,
  onRewireStart,
  onRewireEnd,
  onInsertRerouteOnSelectedWire,
  onBranchFromSelectedReroute,
  onDissolveSelectedReroute,
  onClearSelection,
}: SelectionToolbarProps) {
  const [replaceMenuOpen, setReplaceMenuOpen] = useState(false);
  const [showOtherCategories, setShowOtherCategories] = useState(false);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const isSingleRerouteSelected =
    selectedNodeCount === 1 && selectedSingleNodeType === 'REROUTE';

  const canReplaceGate =
    selectedNodeCount === 1 &&
    selectedSingleNodeType !== null &&
    selectedSingleNodeType !== 'CUSTOM' &&
    selectedSingleNodeType !== 'REROUTE' &&
    Boolean(onReplaceSelectedGate);

  useEffect(() => {
    setReplaceMenuOpen(false);
    setShowOtherCategories(false);
  }, [selectedSingleNodeType, selectedNodeCount]);

  useEffect(() => {
    if (!replaceMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        popoverRef.current?.contains(target) ||
        toolbarRef.current?.contains(target)
      ) {
        return;
      }
      setReplaceMenuOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setReplaceMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [replaceMenuOpen]);

  const totalSelected = selectedNodeCount + selectedWireCount;
  const hasAnySelection = totalSelected > 0 || selectedGroupId !== null;
  if (!hasAnySelection && !hasClipboard) return null;

  const isSingleWireOnly =
    selectedWireCount === 1 && selectedNodeCount === 0 && !selectedGroupId;
  const paletteTokens = CANVAS_THEMES[theme];
  const tip = paletteTokens.tooltip;
  const replacementGroups = selectedSingleNodeType
    ? getReplacementGateGroups(selectedSingleNodeType)
    : [];

  const actionBtn =
    'h-8 px-2.5 rounded-md text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer';
  const iconBtn =
    'h-8 w-8 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] flex items-center justify-center transition-colors cursor-pointer';
  const dangerBtn =
    'h-8 px-2.5 rounded-md text-xs font-medium text-[var(--danger-text)] hover:text-[var(--danger-text-hover)] hover:bg-[var(--danger-bg)] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer';

  return (
    <WarmTooltipGroup delay={240} warmWindow={400} travel={200} lean={3}>
      <div
        ref={toolbarRef}
        data-testid="selection-toolbar"
        className="fixed top-14 left-1/2 -translate-x-1/2 z-25 max-w-[calc(100vw-24px)] surface-floating border border-[var(--border-strong)] rounded-lg px-1.5 py-1 flex items-center gap-0.5 overflow-x-auto no-scrollbar"
      >
        {selectedGroupId && totalSelected === 0 && (
          <>
            <span className="px-2 text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap shrink-0">
              メモ枠
            </span>
            <WarmTooltip
              content="枠内の部品を1つのICブロック化"
              side="bottom"
              size="sm"
              surfaceColor={tip.surfaceColor}
              inkColor={tip.inkColor}
              className="shrink-0"
            >
              <button
                type="button"
                data-testid="toolbar-group-bundle-btn"
                onClick={onBundleSelectedGroup}
                aria-label="枠内の部品を1ブロック化"
                className={actionBtn}
              >
                <Box className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                <span>1ブロック化</span>
              </button>
            </WarmTooltip>
            <WarmTooltip
              content="メモ枠のみ削除"
              side="bottom"
              size="sm"
              surfaceColor={tip.surfaceColor}
              inkColor={tip.inkColor}
              className="shrink-0"
            >
              <button
                type="button"
                data-testid="toolbar-group-delete-btn"
                onClick={onDeleteSelectedGroup}
                aria-label="メモ枠を削除"
                className={dangerBtn}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>枠を削除</span>
              </button>
            </WarmTooltip>
          </>
        )}

        {totalSelected > 0 && (
          <>
            <span className="px-2 text-xs font-medium text-[var(--text-secondary)] font-mono-tabular whitespace-nowrap shrink-0">
              {isSingleWireOnly ? '配線' : isSingleRerouteSelected ? '中継点' : `${totalSelected}件`}
            </span>

            {isSingleWireOnly && (
              <>
                {onInsertRerouteOnSelectedWire && (
                  <WarmTooltip
                    content="配線の途中に中継点を置いて分岐・整理"
                    side="bottom"
                    size="sm"
                    surfaceColor={tip.surfaceColor}
                    inkColor={tip.inkColor}
                    className="shrink-0"
                  >
                    <button
                      type="button"
                      data-testid="toolbar-wire-add-reroute-btn"
                      onClick={onInsertRerouteOnSelectedWire}
                      aria-label="配線に中継点を追加"
                      className={actionBtn}
                    >
                      <PlusCircle className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                      <span>中継点を追加</span>
                    </button>
                  </WarmTooltip>
                )}
                {onRewireStart && onRewireEnd && (
                  <>
                    <WarmTooltip
                      content="出力側の接続先をつなぎかえ"
                      side="bottom"
                      size="sm"
                      surfaceColor={tip.surfaceColor}
                      inkColor={tip.inkColor}
                      className="shrink-0"
                    >
                      <button
                        type="button"
                        onClick={onRewireStart}
                        aria-label="始点をつなぎかえ"
                        className={actionBtn}
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                        <span>始点を変更</span>
                      </button>
                    </WarmTooltip>
                    <WarmTooltip
                      content="入力側の接続先をつなぎかえ"
                      side="bottom"
                      size="sm"
                      surfaceColor={tip.surfaceColor}
                      inkColor={tip.inkColor}
                      className="shrink-0"
                    >
                      <button
                        type="button"
                        onClick={onRewireEnd}
                        aria-label="終点をつなぎかえ"
                        className={actionBtn}
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                        <span>終点を変更</span>
                      </button>
                    </WarmTooltip>
                  </>
                )}
              </>
            )}

            {selectedNodeCount > 0 && (
              <>
                {isSingleRerouteSelected && onBranchFromSelectedReroute && (
                  <WarmTooltip
                    content="この中継点から新しい配線先へ分岐"
                    side="bottom"
                    size="sm"
                    surfaceColor={tip.surfaceColor}
                    inkColor={tip.inkColor}
                    className="shrink-0"
                  >
                    <button
                      type="button"
                      data-testid="toolbar-reroute-branch-btn"
                      onClick={onBranchFromSelectedReroute}
                      aria-label="この中継点から分岐配線"
                      className={actionBtn}
                    >
                      <GitFork className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                      <span>ここから分岐</span>
                    </button>
                  </WarmTooltip>
                )}

                {isSingleRerouteSelected && onDissolveSelectedReroute && (
                  <WarmTooltip
                    content="中継点を外して配線を元の接続先に直結"
                    side="bottom"
                    size="sm"
                    surfaceColor={tip.surfaceColor}
                    inkColor={tip.inkColor}
                    className="shrink-0"
                  >
                    <button
                      type="button"
                      data-testid="toolbar-reroute-dissolve-btn"
                      onClick={onDissolveSelectedReroute}
                      aria-label="中継点を解除して配線を直結"
                      className={actionBtn}
                    >
                      <Unlink2 className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                      <span>中継点を解除</span>
                    </button>
                  </WarmTooltip>
                )}

                {canReplaceGate && (
                  <WarmTooltip
                    content="配線を保ったまま別のゲートに置き換え"
                    side="bottom"
                    size="sm"
                    surfaceColor={tip.surfaceColor}
                    inkColor={tip.inkColor}
                    className="shrink-0"
                  >
                    <button
                      type="button"
                      data-testid="toolbar-replace-gate-btn"
                      onClick={() => setReplaceMenuOpen((prev) => !prev)}
                      aria-expanded={replaceMenuOpen}
                      aria-label="ゲートを置き換え"
                      className={`h-8 px-2.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        replaceMenuOpen
                          ? 'bg-[var(--surface-active)] text-[var(--text-primary)]'
                          : 'text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                      }`}
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                      <span>置換</span>
                    </button>
                  </WarmTooltip>
                )}

                {selectedNodeCount === 1 && canEditSelectedNode && onToggleInspector && (
                  <WarmTooltip
                    content="部品の名前・詳細を編集"
                    side="bottom"
                    size="sm"
                    surfaceColor={tip.surfaceColor}
                    inkColor={tip.inkColor}
                    className="shrink-0"
                  >
                    <button
                      type="button"
                      data-testid="toolbar-edit-node-btn"
                      onClick={() => {
                        setReplaceMenuOpen(false);
                        onToggleInspector();
                      }}
                      aria-pressed={isInspectorOpen}
                      aria-label="部品の名前や詳細を編集"
                      className={`h-8 px-2.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isInspectorOpen
                          ? 'bg-[var(--surface-active)] text-[var(--text-primary)]'
                          : 'text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                      }`}
                    >
                      <Pencil className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                      <span>編集</span>
                    </button>
                  </WarmTooltip>
                )}

                <WarmTooltip
                  content="選択した部品をメモ枠で整理"
                  side="bottom"
                  size="sm"
                  surfaceColor={tip.surfaceColor}
                  inkColor={tip.inkColor}
                  className="shrink-0"
                >
                  <button
                    type="button"
                    data-testid="toolbar-group-btn"
                    onClick={onGroupSelection}
                    aria-label="選択をメモ枠で囲む"
                    className={actionBtn}
                  >
                    <StickyNote className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                    <span>メモ枠</span>
                  </button>
                </WarmTooltip>

                {selectedNodeCount >= 2 && (
                  <WarmTooltip
                    content="選択を1つのICブロックにまとめる"
                    side="bottom"
                    size="sm"
                    surfaceColor={tip.surfaceColor}
                    inkColor={tip.inkColor}
                    className="shrink-0"
                  >
                    <button
                      type="button"
                      data-testid="toolbar-bundle-btn"
                      onClick={onBundleSelection}
                      aria-label="選択を1つのブロックにまとめる"
                      className={actionBtn}
                    >
                      <Box className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                      <span>1ブロック化</span>
                    </button>
                  </WarmTooltip>
                )}

                {selectedNodeCount >= 2 && onAlignNodes && (
                  <div className="flex items-center gap-0.5 px-1 mx-0.5 border-x border-[var(--border-subtle)] shrink-0">
                    <WarmTooltip
                      content="左揃え"
                      side="bottom"
                      size="sm"
                      surfaceColor={tip.surfaceColor}
                      inkColor={tip.inkColor}
                    >
                      <button
                        type="button"
                        onClick={() => onAlignNodes('left')}
                        aria-label="左揃え"
                        className={iconBtn}
                      >
                        <AlignHorizontalJustifyStart className="w-3.5 h-3.5" />
                      </button>
                    </WarmTooltip>
                    <WarmTooltip
                      content="上揃え"
                      side="bottom"
                      size="sm"
                      surfaceColor={tip.surfaceColor}
                      inkColor={tip.inkColor}
                    >
                      <button
                        type="button"
                        onClick={() => onAlignNodes('top')}
                        aria-label="上揃え"
                        className={iconBtn}
                      >
                        <AlignVerticalJustifyStart className="w-3.5 h-3.5" />
                      </button>
                    </WarmTooltip>
                    {selectedNodeCount >= 3 && (
                      <WarmTooltip
                        content="縦方向に等間隔整列"
                        side="bottom"
                        size="sm"
                        surfaceColor={tip.surfaceColor}
                        inkColor={tip.inkColor}
                      >
                        <button
                          type="button"
                          onClick={() => onAlignNodes('distribute-v')}
                          aria-label="縦方向に等間隔整列"
                          className={iconBtn}
                        >
                          <AlignVerticalSpaceAround className="w-3.5 h-3.5" />
                        </button>
                      </WarmTooltip>
                    )}
                  </div>
                )}

                {isSingleCustomSelected && (
                  <WarmTooltip
                    content="ICブロックを元の部品へ展開"
                    side="bottom"
                    size="sm"
                    surfaceColor={tip.surfaceColor}
                    inkColor={tip.inkColor}
                    className="shrink-0"
                  >
                    <button
                      type="button"
                      data-testid="toolbar-unpack-btn"
                      onClick={onUnpackSelectedCustom}
                      aria-label="機能ブロックを元の部品へ展開"
                      className={actionBtn}
                    >
                      <FolderOutput className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                      <span>展開</span>
                    </button>
                  </WarmTooltip>
                )}

                <WarmTooltip
                  content="選択をコピー"
                  shortcut="Ctrl+C"
                  side="bottom"
                  size="sm"
                  surfaceColor={tip.surfaceColor}
                  inkColor={tip.inkColor}
                  className="shrink-0"
                >
                  <button
                    type="button"
                    onClick={onCopy}
                    aria-label="選択をコピー"
                    className={actionBtn}
                  >
                    <Copy className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                    <span>コピー</span>
                  </button>
                </WarmTooltip>

                <WarmTooltip
                  content="選択を複製"
                  shortcut="Ctrl+D"
                  side="bottom"
                  size="sm"
                  surfaceColor={tip.surfaceColor}
                  inkColor={tip.inkColor}
                  className="shrink-0"
                >
                  <button
                    type="button"
                    onClick={onDuplicate}
                    aria-label="選択を複製"
                    className={actionBtn}
                  >
                    <CopyPlus className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                    <span>複製</span>
                  </button>
                </WarmTooltip>
              </>
            )}

            <WarmTooltip
              content="選択を削除"
              shortcut="Del"
              side="bottom"
              size="sm"
              surfaceColor={tip.surfaceColor}
              inkColor={tip.inkColor}
              className="shrink-0"
            >
              <button
                type="button"
                onClick={onDelete}
                aria-label="選択を削除"
                className={dangerBtn}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>削除</span>
              </button>
            </WarmTooltip>
          </>
        )}

        {hasClipboard && (
          <WarmTooltip
            content="クリップボードから貼り付け"
            shortcut="Ctrl+V"
            side="bottom"
            size="sm"
            surfaceColor={tip.surfaceColor}
            inkColor={tip.inkColor}
            className="shrink-0"
          >
            <button
              type="button"
              onClick={onPaste}
              aria-label="貼り付け"
              className={actionBtn}
            >
              <ClipboardPaste className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
              <span>貼り付け</span>
            </button>
          </WarmTooltip>
        )}

        {hasAnySelection && (
          <WarmTooltip
            content="選択を解除"
            shortcut="Esc"
            side="bottom"
            size="sm"
            surfaceColor={tip.surfaceColor}
            inkColor={tip.inkColor}
            className="shrink-0"
          >
            <button
              type="button"
              onClick={onClearSelection}
              aria-label="選択を解除"
              className={`${iconBtn} shrink-0`}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </WarmTooltip>
        )}
      </div>

      {/* In-place gate replacement picker popover */}
      {canReplaceGate && replaceMenuOpen && selectedSingleNodeType && (
        <div
          ref={popoverRef}
          data-testid="gate-replace-popover"
          role="dialog"
          aria-label="ゲートを置き換え"
          className="fixed top-[102px] left-1/2 -translate-x-1/2 z-35 w-[min(340px,calc(100vw-24px))] surface-floating border border-[var(--border-strong)] rounded-xl p-3 space-y-2.5 animate-modal-panel"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                ゲートを置き換え
              </div>
              <div className="text-[10.5px] text-[var(--text-muted)]">
                接続中の配線を維持したまま変更します
              </div>
            </div>
            <button
              type="button"
              onClick={() => setReplaceMenuOpen(false)}
              aria-label="閉じる"
              className="h-6 w-6 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {replacementGroups.slice(0, showOtherCategories ? replacementGroups.length : 1).map((group) => (
            <div key={group.id} className="space-y-1.5">
              <div className="text-[10.5px] font-semibold text-[var(--text-secondary)]">
                {group.label}
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {group.gates.map((gateType) => {
                  const def = GATE_DEFINITIONS[gateType];
                  const isCurrent = gateType === selectedSingleNodeType;
                  return (
                    <button
                      key={gateType}
                      type="button"
                      disabled={isCurrent}
                      data-testid={`replace-gate-option-${gateType}`}
                      onClick={() => {
                        onReplaceSelectedGate?.(gateType);
                        setReplaceMenuOpen(false);
                      }}
                      className={`h-[52px] px-1 rounded-lg border flex flex-col items-center justify-center gap-1 transition-colors ${
                        isCurrent
                          ? 'bg-[var(--surface-active)] border-[var(--signal-high-border)] text-[var(--signal-high-text)] cursor-default'
                          : 'bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--text-primary)] cursor-pointer'
                      }`}
                    >
                      <GateSymbol
                        type={gateType}
                        width={26}
                        height={15}
                        strokeColor={
                          isCurrent
                            ? paletteTokens.signalHigh
                            : paletteTokens.gateSymbolIdle
                        }
                      />
                      <span className="text-[10px] font-semibold font-mono-tabular leading-none truncate max-w-full">
                        {def.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {replacementGroups.length > 1 && (
            <button
              type="button"
              data-testid="replace-gate-toggle-more"
              onClick={() => setShowOtherCategories((v) => !v)}
              className="w-full h-7 rounded-md hover:bg-[var(--surface-hover)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center gap-1 transition-colors cursor-pointer"
            >
              <span>{showOtherCategories ? '他のカテゴリを閉じる' : '他の部品（入出力・高度）も表示'}</span>
              {showOtherCategories ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>
      )}
    </WarmTooltipGroup>
  );
}
