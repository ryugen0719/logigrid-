import {
  AlignHorizontalJustifyStart,
  AlignVerticalJustifyStart,
  AlignVerticalSpaceAround,
  ArrowLeftRight,
  Box,
  ClipboardPaste,
  Copy,
  CopyPlus,
  FolderOutput,
  Pencil,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import type { NodeAlignment } from '../utils/circuitOps';

interface SelectionToolbarProps {
  selectedNodeCount: number;
  selectedWireCount: number;
  selectedGroupId: string | null;
  isSingleCustomSelected: boolean;
  canEditSelectedNode?: boolean;
  isInspectorOpen?: boolean;
  hasClipboard: boolean;
  onToggleInspector?: () => void;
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
  onClearSelection: () => void;
}

export function SelectionToolbar({
  selectedNodeCount,
  selectedWireCount,
  selectedGroupId,
  isSingleCustomSelected,
  canEditSelectedNode = false,
  isInspectorOpen = false,
  hasClipboard,
  onToggleInspector,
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
  onClearSelection,
}: SelectionToolbarProps) {
  const totalSelected = selectedNodeCount + selectedWireCount;
  const hasAnySelection = totalSelected > 0 || selectedGroupId !== null;
  if (!hasAnySelection && !hasClipboard) return null;

  const isSingleWireOnly =
    selectedWireCount === 1 && selectedNodeCount === 0 && !selectedGroupId;

  return (
    <div
      data-testid="selection-toolbar"
      className="fixed top-14 left-1/2 -translate-x-1/2 z-25 max-w-[calc(100vw-24px)] surface-floating border border-[#2E2E34] rounded-lg px-1.5 py-1 flex items-center gap-0.5 overflow-x-auto no-scrollbar"
    >
      {selectedGroupId && totalSelected === 0 && (
        <>
          <span className="px-2 text-xs font-medium text-zinc-400 whitespace-nowrap shrink-0">
            メモ枠
          </span>
          <button
            type="button"
            data-testid="toolbar-group-bundle-btn"
            onClick={onBundleSelectedGroup}
            aria-label="枠内の部品を1ブロック化"
            className="h-8 px-2.5 rounded-md text-xs font-medium text-zinc-200 hover:text-white hover:bg-[#27272C] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Box className="w-3.5 h-3.5 text-zinc-400" />
            <span>1ブロック化</span>
          </button>
          <button
            type="button"
            data-testid="toolbar-group-delete-btn"
            onClick={onDeleteSelectedGroup}
            aria-label="メモ枠を削除"
            className="h-8 px-2.5 rounded-md text-xs font-medium text-red-400 hover:text-red-300 hover:bg-red-500/12 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>枠を削除</span>
          </button>
        </>
      )}

      {totalSelected > 0 && (
        <>
          <span className="px-2 text-xs font-medium text-zinc-400 font-mono-tabular whitespace-nowrap shrink-0">
            {isSingleWireOnly ? '配線' : `${totalSelected}件`}
          </span>

          {isSingleWireOnly && onRewireStart && onRewireEnd && (
            <>
              <button
                type="button"
                onClick={onRewireStart}
                aria-label="始点をつなぎかえ"
                className="h-8 px-2.5 rounded-md text-xs font-medium text-zinc-200 hover:text-white hover:bg-[#27272C] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5 text-zinc-400" />
                <span>始点を変更</span>
              </button>
              <button
                type="button"
                onClick={onRewireEnd}
                aria-label="終点をつなぎかえ"
                className="h-8 px-2.5 rounded-md text-xs font-medium text-zinc-200 hover:text-white hover:bg-[#27272C] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5 text-zinc-400" />
                <span>終点を変更</span>
              </button>
            </>
          )}

          {selectedNodeCount > 0 && (
            <>
              {selectedNodeCount === 1 && canEditSelectedNode && onToggleInspector && (
                <button
                  type="button"
                  data-testid="toolbar-edit-node-btn"
                  onClick={onToggleInspector}
                  aria-pressed={isInspectorOpen}
                  aria-label="部品の名前や詳細を編集"
                  className={`h-8 px-2.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isInspectorOpen
                      ? 'bg-[#2B2B32] text-white'
                      : 'text-zinc-100 hover:text-white hover:bg-[#27272C]'
                  }`}
                >
                  <Pencil className="w-3.5 h-3.5 text-zinc-400" />
                  <span>編集</span>
                </button>
              )}

              <button
                type="button"
                data-testid="toolbar-group-btn"
                onClick={onGroupSelection}
                aria-label="選択をメモ枠で囲む"
                className="h-8 px-2.5 rounded-md text-xs font-medium text-zinc-200 hover:text-white hover:bg-[#27272C] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <StickyNote className="w-3.5 h-3.5 text-zinc-400" />
                <span>メモ枠</span>
              </button>

              {selectedNodeCount >= 2 && (
                <button
                  type="button"
                  data-testid="toolbar-bundle-btn"
                  onClick={onBundleSelection}
                  aria-label="選択を1つのブロックにまとめる"
                  className="h-8 px-2.5 rounded-md text-xs font-medium text-zinc-100 hover:text-white hover:bg-[#27272C] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Box className="w-3.5 h-3.5 text-zinc-400" />
                  <span>1ブロック化</span>
                </button>
              )}

              {selectedNodeCount >= 2 && onAlignNodes && (
                <div className="flex items-center gap-0.5 px-1 mx-0.5 border-x border-[#27272A] shrink-0">
                  <button
                    type="button"
                    onClick={() => onAlignNodes('left')}
                    title="左揃え"
                    aria-label="左揃え"
                    className="h-8 w-8 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-[#27272C] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <AlignHorizontalJustifyStart className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onAlignNodes('top')}
                    title="上揃え"
                    aria-label="上揃え"
                    className="h-8 w-8 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-[#27272C] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <AlignVerticalJustifyStart className="w-3.5 h-3.5" />
                  </button>
                  {selectedNodeCount >= 3 && (
                    <button
                      type="button"
                      onClick={() => onAlignNodes('distribute-v')}
                      title="縦方向に等間隔整列"
                      aria-label="縦方向に等間隔整列"
                      className="h-8 w-8 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-[#27272C] flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <AlignVerticalSpaceAround className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}

              {isSingleCustomSelected && (
                <button
                  type="button"
                  data-testid="toolbar-unpack-btn"
                  onClick={onUnpackSelectedCustom}
                  aria-label="機能ブロックを元の部品へ展開"
                  className="h-8 px-2.5 rounded-md text-xs font-medium text-zinc-200 hover:text-white hover:bg-[#27272C] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FolderOutput className="w-3.5 h-3.5 text-zinc-400" />
                  <span>展開</span>
                </button>
              )}

              <button
                type="button"
                onClick={onCopy}
                aria-label="選択をコピー"
                className="h-8 px-2.5 rounded-md text-xs font-medium text-zinc-200 hover:text-white hover:bg-[#27272C] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 text-zinc-400" />
                <span>コピー</span>
              </button>
              <button
                type="button"
                onClick={onDuplicate}
                aria-label="選択を複製"
                className="h-8 px-2.5 rounded-md text-xs font-medium text-zinc-200 hover:text-white hover:bg-[#27272C] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <CopyPlus className="w-3.5 h-3.5 text-zinc-400" />
                <span>複製</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onDelete}
            aria-label="選択を削除"
            className="h-8 px-2.5 rounded-md text-xs font-medium text-red-400 hover:text-red-300 hover:bg-red-500/12 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>削除</span>
          </button>
        </>
      )}

      {hasClipboard && (
        <button
          type="button"
          onClick={onPaste}
          aria-label="貼り付け"
          className="h-8 px-2.5 rounded-md text-xs font-medium text-zinc-100 hover:text-white hover:bg-[#27272C] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ClipboardPaste className="w-3.5 h-3.5 text-zinc-400" />
          <span>貼り付け</span>
        </button>
      )}

      {hasAnySelection && (
        <button
          type="button"
          onClick={onClearSelection}
          aria-label="選択を解除"
          className="h-8 w-8 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-[#27272C] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
