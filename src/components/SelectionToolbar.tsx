import {
  ArrowLeftRight,
  Box,
  ClipboardPaste,
  Copy,
  CopyPlus,
  FolderOpen,
  FolderOutput,
  GitFork,
  Info,
  Pencil,
  PlusCircle,
  ScanSearch,
  StickyNote,
  Trash2,
  Unlink2,
  X,
} from 'lucide-react';
import WarmTooltip, { WarmTooltipGroup } from '@/components/WarmTooltip';
import type { GateType, ThemeMode } from '../types/circuit';
import { CANVAS_THEMES, ROLE_CATEGORY_META } from '../utils/theme';

interface SelectionToolbarProps {
  selectedNodeCount: number;
  selectedWireCount: number;
  selectedGroupId: string | null;
  selectedSingleNodeType?: GateType | null;
  isSingleCustomSelected: boolean;
  canEditSelectedNode?: boolean;
  isInspectorOpen?: boolean;
  hasClipboard: boolean;
  readOnly?: boolean;
  theme: ThemeMode;
  onToggleInspector?: () => void;
  onCopy: () => void;
  onPaste: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onGroupSelection: () => void;
  onBundleSelection: () => void;
  onEditSelectedCustom?: () => void;
  onUnpackSelectedCustom: () => void;
  onBundleSelectedGroup: () => void;
  onDeleteSelectedGroup: () => void;
  onRewireStart?: () => void;
  onRewireEnd?: () => void;
  onInsertRerouteOnSelectedWire?: () => void;
  onBranchFromSelectedReroute?: () => void;
  onDissolveSelectedReroute?: () => void;
  onFocusSelection?: () => void;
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
  readOnly = false,
  theme,
  onToggleInspector,
  onCopy,
  onPaste,
  onDuplicate,
  onDelete,
  onGroupSelection,
  onBundleSelection,
  onEditSelectedCustom,
  onUnpackSelectedCustom,
  onBundleSelectedGroup,
  onDeleteSelectedGroup,
  onRewireStart,
  onRewireEnd,
  onInsertRerouteOnSelectedWire,
  onBranchFromSelectedReroute,
  onDissolveSelectedReroute,
  onFocusSelection,
  onClearSelection,
}: SelectionToolbarProps) {
  const isSingleRerouteSelected =
    selectedNodeCount === 1 && selectedSingleNodeType === 'REROUTE';

  const totalSelected = selectedNodeCount + selectedWireCount;
  const hasAnySelection = totalSelected > 0 || selectedGroupId !== null;
  const showPasteOnly = !readOnly && hasClipboard;
  if (!hasAnySelection && !showPasteOnly) return null;

  const isSingleWireOnly =
    selectedWireCount === 1 && selectedNodeCount === 0 && !selectedGroupId;
  const paletteTokens = CANVAS_THEMES[theme];
  const tip = paletteTokens.tooltip;

  const actionBtn =
    'h-8 px-2.5 rounded-md text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer';
  const iconBtn =
    'h-8 w-8 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] flex items-center justify-center transition-colors shrink-0 cursor-pointer';
  const iconBtnActive =
    'h-8 w-8 rounded-md bg-[var(--surface-active)] text-[var(--text-primary)] flex items-center justify-center transition-colors shrink-0 cursor-pointer';
  const dangerIconBtn =
    'h-8 w-8 rounded-md text-[var(--danger-text)] hover:text-[var(--danger-text-hover)] hover:bg-[var(--danger-bg)] flex items-center justify-center transition-colors shrink-0 cursor-pointer';

  return (
    <WarmTooltipGroup delay={240} warmWindow={400} travel={200} lean={3}>
      <div
        data-testid="selection-toolbar"
        className="absolute top-[var(--editor-overlay-top)] left-1/2 -translate-x-1/2 z-25 max-w-[calc(100%-1.5rem-var(--safe-left)-var(--safe-right))] surface-floating border border-[var(--border-strong)] rounded-xl px-1.5 py-1 flex items-center gap-0.5 overflow-x-auto no-scrollbar"
      >
        {selectedGroupId && totalSelected === 0 && (
          <>
            <span className="px-2 text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap shrink-0">
              メモ枠
            </span>
            {onToggleInspector && (
              <WarmTooltip
                content={readOnly ? 'メモ枠の詳細を表示' : 'メモ枠の名前・色・メモを編集'}
                side="bottom"
                size="sm"
                surfaceColor={tip.surfaceColor}
                inkColor={tip.inkColor}
                className="shrink-0"
              >
                <button
                  type="button"
                  data-testid="toolbar-edit-group-btn"
                  onClick={onToggleInspector}
                  aria-pressed={isInspectorOpen}
                  aria-label={readOnly ? 'メモ枠の詳細を表示' : 'メモ枠を編集'}
                  className={isInspectorOpen ? iconBtnActive : iconBtn}
                >
                  {readOnly ? (
                    <Info className="w-3.5 h-3.5" />
                  ) : (
                    <Pencil className="w-3.5 h-3.5" />
                  )}
                </button>
              </WarmTooltip>
            )}
            {!readOnly && (
              <>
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
                  shortcut="Del"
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
                    className={dangerIconBtn}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </WarmTooltip>
              </>
            )}
          </>
        )}

        {totalSelected > 0 && (
          <>
            <span className="px-2 text-xs font-medium text-[var(--text-secondary)] font-mono-tabular whitespace-nowrap shrink-0">
              {isSingleWireOnly ? '配線' : isSingleRerouteSelected ? '中継点' : `${totalSelected}件`}
            </span>

            {!readOnly && isSingleWireOnly && (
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
                {!readOnly && isSingleRerouteSelected && onBranchFromSelectedReroute && (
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

                {!readOnly && isSingleRerouteSelected && onDissolveSelectedReroute && (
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

                {selectedNodeCount === 1 && canEditSelectedNode && onToggleInspector && (
                  <WarmTooltip
                    content={readOnly ? '部品の詳細・真理値表を表示' : '部品の名前・詳細を編集'}
                    side="bottom"
                    size="sm"
                    surfaceColor={tip.surfaceColor}
                    inkColor={tip.inkColor}
                    className="shrink-0"
                  >
                    <button
                      type="button"
                      data-testid="toolbar-edit-node-btn"
                      onClick={onToggleInspector}
                      aria-pressed={isInspectorOpen}
                      aria-label={readOnly ? '部品の詳細を表示' : '部品の名前や詳細を編集'}
                      className={isInspectorOpen ? iconBtnActive : iconBtn}
                    >
                      {readOnly ? (
                        <Info className="w-3.5 h-3.5" />
                      ) : (
                        <Pencil className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </WarmTooltip>
                )}

                {!readOnly && selectedNodeCount >= 2 && (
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
                )}

                {!readOnly && selectedNodeCount >= 2 && (
                  <WarmTooltip
                    content="選択した部品からオリジナル回路を作成"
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
                      aria-label="選択をオリジナル回路にまとめる"
                      className={actionBtn}
                    >
                      <Box
                        className="w-3.5 h-3.5"
                        style={{ color: ROLE_CATEGORY_META.custom.hex }}
                      />
                      <span>オリジナル回路化</span>
                    </button>
                  </WarmTooltip>
                )}

                {!readOnly && isSingleCustomSelected && onEditSelectedCustom && (
                  <WarmTooltip
                    content="オリジナル回路の内部構造を確認・編集"
                    side="bottom"
                    size="sm"
                    surfaceColor={tip.surfaceColor}
                    inkColor={tip.inkColor}
                    className="shrink-0"
                  >
                    <button
                      type="button"
                      data-testid="toolbar-edit-custom-btn"
                      onClick={onEditSelectedCustom}
                      aria-label="オリジナル回路の内部を編集"
                      className={actionBtn}
                    >
                      <FolderOpen
                        className="w-3.5 h-3.5"
                        style={{ color: ROLE_CATEGORY_META.custom.hex }}
                      />
                      <span>内部を編集</span>
                    </button>
                  </WarmTooltip>
                )}

                {!readOnly && isSingleCustomSelected && (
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

                <div className="flex items-center gap-0.5 pl-0.5 ml-0.5 border-l border-[var(--border-subtle)] shrink-0">
                  {selectedNodeCount >= 1 && (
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
                        data-testid="toolbar-copy-btn"
                        onClick={onCopy}
                        aria-label="選択をコピー"
                        className={iconBtn}
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </WarmTooltip>
                  )}

                  {!readOnly && (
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
                        data-testid="toolbar-duplicate-btn"
                        onClick={onDuplicate}
                        aria-label="選択を複製"
                        className={iconBtn}
                      >
                        <CopyPlus className="w-3.5 h-3.5" />
                      </button>
                    </WarmTooltip>
                  )}
                </div>
              </>
            )}

            {!readOnly && (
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
                  data-testid="toolbar-delete-btn"
                  onClick={onDelete}
                  aria-label="選択を削除"
                  className={dangerIconBtn}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </WarmTooltip>
            )}
          </>
        )}

        {showPasteOnly && (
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
              data-testid="toolbar-paste-btn"
              onClick={onPaste}
              aria-label="貼り付け"
              className={iconBtn}
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
            </button>
          </WarmTooltip>
        )}

        {hasAnySelection && onFocusSelection && (
          <WarmTooltip
            content="選択箇所に拡大フォーカス"
            shortcut="F"
            side="bottom"
            size="sm"
            surfaceColor={tip.surfaceColor}
            inkColor={tip.inkColor}
            className="shrink-0"
          >
            <button
              type="button"
              data-testid="toolbar-focus-selection-btn"
              onClick={onFocusSelection}
              aria-label="選択箇所へ拡大"
              className={iconBtn}
            >
              <ScanSearch className="w-3.5 h-3.5" />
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
              data-testid="toolbar-clear-btn"
              onClick={onClearSelection}
              aria-label="選択を解除"
              className={iconBtn}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </WarmTooltip>
        )}
      </div>
    </WarmTooltipGroup>
  );
}
