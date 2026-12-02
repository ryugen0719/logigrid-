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

  const menuWidth = 212;
  const menuHeight = 290;
  const left = Math.min(
    Math.max(12, target.screenX),
    Math.max(12, window.innerWidth - menuWidth - 12),
  );
  const top = Math.min(
    Math.max(56, target.screenY),
    Math.max(56, window.innerHeight - menuHeight - 12),
  );

  return (
    <div
      ref={menuRef}
      role="menu"
      style={{ left, top }}
      className="fixed z-50 w-[212px] bg-[#19202D]/98 backdrop-blur-lg border border-white/12 rounded-2xl p-1.5 shadow-2xl flex flex-col gap-0.5"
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
              className="min-h-[40px] px-3 rounded-xl text-xs font-medium text-sky-200 hover:text-white hover:bg-sky-500/20 flex items-center gap-2.5 text-left transition-colors"
            >
              <Pencil className="w-4 h-4 text-sky-400" />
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
            className="min-h-[40px] px-3 rounded-xl text-xs font-medium text-slate-200 hover:text-white hover:bg-white/10 flex items-center gap-2.5 text-left transition-colors"
          >
            <StickyNote className="w-4 h-4 text-sky-400" />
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
              className="min-h-[40px] px-3 rounded-xl text-xs font-medium text-sky-200 hover:text-white hover:bg-sky-500/20 flex items-center gap-2.5 text-left transition-colors"
            >
              <Box className="w-4 h-4 text-sky-400" />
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
              className="min-h-[40px] px-3 rounded-xl text-xs font-medium text-sky-200 hover:text-white hover:bg-sky-500/20 flex items-center gap-2.5 text-left transition-colors"
            >
              <FolderOutput className="w-4 h-4 text-sky-400" />
              <span>元の部品に展開</span>
            </button>
          )}
          <div className="h-px bg-white/10 my-1" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onCopyNode(target.nodeId!);
              onClose();
            }}
            className="min-h-[40px] px-3 rounded-xl text-xs font-medium text-slate-200 hover:text-white hover:bg-white/10 flex items-center gap-2.5 text-left transition-colors"
          >
            <Copy className="w-4 h-4 text-slate-400" />
            <span>コピー</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onDuplicateNode(target.nodeId!);
              onClose();
            }}
            className="min-h-[40px] px-3 rounded-xl text-xs font-medium text-slate-200 hover:text-white hover:bg-white/10 flex items-center gap-2.5 text-left transition-colors"
          >
            <CopyPlus className="w-4 h-4 text-slate-400" />
            <span>複製</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onDisconnectNode(target.nodeId!);
              onClose();
            }}
            className="min-h-[40px] px-3 rounded-xl text-xs font-medium text-slate-200 hover:text-white hover:bg-white/10 flex items-center gap-2.5 text-left transition-colors"
          >
            <Unlink className="w-4 h-4 text-slate-400" />
            <span>配線を解除</span>
          </button>
          <div className="h-px bg-white/10 my-1" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onDeleteNode(target.nodeId!);
              onClose();
            }}
            className="min-h-[40px] px-3 rounded-xl text-xs font-medium text-rose-300 hover:text-rose-200 hover:bg-rose-500/15 flex items-center gap-2.5 text-left transition-colors"
          >
            <Trash2 className="w-4 h-4" />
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
            className="min-h-[42px] px-3 rounded-xl text-xs font-medium text-sky-200 hover:text-white hover:bg-sky-500/20 flex items-center gap-2.5 text-left transition-colors"
          >
            <Box className="w-4 h-4 text-sky-400" />
            <span>中の部品を1ブロック化</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onDeleteGroup(target.groupId!);
              onClose();
            }}
            className="min-h-[42px] px-3 rounded-xl text-xs font-medium text-rose-300 hover:text-rose-200 hover:bg-rose-500/15 flex items-center gap-2.5 text-left transition-colors"
          >
            <Trash2 className="w-4 h-4" />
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
          className="min-h-[42px] px-3 rounded-xl text-xs font-medium text-rose-300 hover:text-rose-200 hover:bg-rose-500/15 flex items-center gap-2.5 text-left transition-colors"
        >
          <Trash2 className="w-4 h-4" />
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
              className="min-h-[42px] px-3 rounded-xl text-xs font-medium text-emerald-300 hover:text-emerald-200 hover:bg-emerald-500/15 flex items-center gap-2.5 text-left transition-colors"
            >
              <ClipboardPaste className="w-4 h-4" />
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
            className="min-h-[42px] px-3 rounded-xl text-xs font-medium text-slate-200 hover:text-white hover:bg-white/10 flex items-center gap-2.5 text-left transition-colors"
          >
            <StickyNote className="w-4 h-4 text-sky-400" />
            <span>メモ枠を追加</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onSelectAll();
              onClose();
            }}
            className="min-h-[42px] px-3 rounded-xl text-xs font-medium text-slate-200 hover:text-white hover:bg-white/10 flex items-center gap-2.5 text-left transition-colors"
          >
            <CheckSquare className="w-4 h-4 text-slate-400" />
            <span>すべて選択</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onFitView();
              onClose();
            }}
            className="min-h-[42px] px-3 rounded-xl text-xs font-medium text-slate-200 hover:text-white hover:bg-white/10 flex items-center gap-2.5 text-left transition-colors"
          >
            <Maximize2 className="w-4 h-4 text-slate-400" />
            <span>全体を表示</span>
          </button>
        </>
      )}
    </div>
  );
}
