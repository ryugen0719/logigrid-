import { useEffect, useRef } from 'react';
import {
  Box,
  CheckSquare,
  ClipboardPaste,
  Copy,
  CopyPlus,
  FolderOutput,
  Maximize2,
  Pencil,
  StickyNote,
  Trash2,
  Unlink,
} from 'lucide-react';
import type { ContextMenuTarget } from './CircuitCanvas';

interface ContextMenuProps {
  target: ContextMenuTarget | null;
  hasClipboard: boolean;
  selectedNodeCount: number;
  onClose: () => void;
  onEditNode?: (nodeId: string) => void;
  onCopyNode: (nodeId: string) => void;
  onDuplicateNode: (nodeId: string) => void;
  onDisconnectNode: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
  onGroupFromNode: (nodeId: string) => void;
  onBundleFromNode: (nodeId: string) => void;
  onUnpackNode: (nodeId: string) => void;
  onBundleGroup: (groupId: string) => void;
  onDeleteGroup: (groupId: string) => void;
  onAddGroupAt: (worldX: number, worldY: number) => void;
  onDeleteWire: (wireId: string) => void;
  onPasteAt: (worldX: number, worldY: number) => void;
  onSelectAll: () => void;
  onFitView: () => void;
}

export function ContextMenu({
  target,
  hasClipboard,
  selectedNodeCount,
  onClose,
  onEditNode,
  onCopyNode,
  onDuplicateNode,
  onDisconnectNode,
  onDeleteNode,
  onGroupFromNode,
  onBundleFromNode,
  onUnpackNode,
  onBundleGroup,
  onDeleteGroup,
  onAddGroupAt,
  onDeleteWire,
  onPasteAt,
  onSelectAll,
  onFitView,
}: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!target) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKey);
    };
  }, [target, onClose]);

  if (!target) return null;

  const menuWidth = 204;
  const menuHeight = 290;
  const left = Math.min(
    Math.max(12, target.screenX),
    Math.max(12, window.innerWidth - menuWidth - 12),
  );
  const top = Math.min(
    Math.max(56, target.screenY),
    Math.max(56, window.innerHeight - menuHeight - 12),
  );

  const itemClass =
    'h-9 px-2.5 rounded-md text-xs font-medium text-zinc-200 hover:text-white hover:bg-[#27272C] flex items-center gap-2.5 text-left transition-colors cursor-pointer';
  const dangerClass =
    'h-9 px-2.5 rounded-md text-xs font-medium text-red-400 hover:text-red-300 hover:bg-red-500/12 flex items-center gap-2.5 text-left transition-colors cursor-pointer';

  return (
    <div
      ref={menuRef}
      role="menu"
      style={{ left, top }}
      className="fixed z-50 w-[204px] surface-floating border border-[#2E2E34] rounded-lg p-1 flex flex-col gap-0.5"
    >
      {target.type === 'node' && target.nodeId && (
        <>
          {onEditNode && (
            <button
              type="button"
              role="menuitem"
              data-testid="context-edit-node-btn"
              onClick={() => {
                onEditNode(target.nodeId!);
                onClose();
              }}
              className={itemClass}
            >
              <Pencil className="w-3.5 h-3.5 text-zinc-400" />
              <span>名前・詳細を編集</span>
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onGroupFromNode(target.nodeId!);
              onClose();
            }}
            className={itemClass}
          >
            <StickyNote className="w-3.5 h-3.5 text-zinc-400" />
            <span>メモ枠で囲む</span>
          </button>
          {selectedNodeCount >= 2 && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onBundleFromNode(target.nodeId!);
                onClose();
              }}
              className={itemClass}
            >
              <Box className="w-3.5 h-3.5 text-zinc-400" />
              <span>1ブロック化</span>
            </button>
          )}
          {target.isCustomNode && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onUnpackNode(target.nodeId!);
                onClose();
              }}
              className={itemClass}
            >
              <FolderOutput className="w-3.5 h-3.5 text-zinc-400" />
              <span>元の部品に展開</span>
            </button>
          )}
          <div className="h-px bg-[#27272A] my-1" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onCopyNode(target.nodeId!);
              onClose();
            }}
            className={itemClass}
          >
            <Copy className="w-3.5 h-3.5 text-zinc-500" />
            <span>コピー</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onDuplicateNode(target.nodeId!);
              onClose();
            }}
            className={itemClass}
          >
            <CopyPlus className="w-3.5 h-3.5 text-zinc-500" />
            <span>複製</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onDisconnectNode(target.nodeId!);
              onClose();
            }}
            className={itemClass}
          >
            <Unlink className="w-3.5 h-3.5 text-zinc-500" />
            <span>配線を解除</span>
          </button>
          <div className="h-px bg-[#27272A] my-1" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onDeleteNode(target.nodeId!);
              onClose();
            }}
            className={dangerClass}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>部品を削除</span>
          </button>
        </>
      )}

      {target.type === 'group' && target.groupId && (
        <>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onBundleGroup(target.groupId!);
              onClose();
            }}
            className={itemClass}
          >
            <Box className="w-3.5 h-3.5 text-zinc-400" />
            <span>中の部品を1ブロック化</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onDeleteGroup(target.groupId!);
              onClose();
            }}
            className={dangerClass}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>枠だけ削除</span>
          </button>
        </>
      )}

      {target.type === 'wire' && target.wireId && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onDeleteWire(target.wireId!);
            onClose();
          }}
          className={dangerClass}
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>配線を削除</span>
        </button>
      )}

      {target.type === 'canvas' && (
        <>
          {hasClipboard && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onPasteAt(target.worldX, target.worldY);
                onClose();
              }}
              className={itemClass}
            >
              <ClipboardPaste className="w-3.5 h-3.5 text-zinc-400" />
              <span>ここに貼り付け</span>
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onAddGroupAt(target.worldX, target.worldY);
              onClose();
            }}
            className={itemClass}
          >
            <StickyNote className="w-3.5 h-3.5 text-zinc-400" />
            <span>メモ枠を追加</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onSelectAll();
              onClose();
            }}
            className={itemClass}
          >
            <CheckSquare className="w-3.5 h-3.5 text-zinc-500" />
            <span>すべて選択</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onFitView();
              onClose();
            }}
            className={itemClass}
          >
            <Maximize2 className="w-3.5 h-3.5 text-zinc-500" />
            <span>全体を表示</span>
          </button>
        </>
      )}
    </div>
  );
}
