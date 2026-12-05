import { useEffect, useRef, useState } from 'react';
import {
  Box,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ClipboardPaste,
  Copy,
  CopyPlus,
  FolderOpen,
  FolderOutput,
  GitFork,
  Maximize2,
  Pencil,
  PlusCircle,
  RefreshCw,
  StickyNote,
  Trash2,
  Unlink,
  Unlink2,
} from 'lucide-react';
import type { GateType } from '../types/circuit';
import { getReplacementGateGroups } from '../utils/circuitOps';
import { GATE_DEFINITIONS } from '../utils/gates';
import type { ContextMenuTarget } from './CircuitCanvas';

interface ContextMenuProps {
  target: ContextMenuTarget | null;
  targetNodeType?: GateType | null;
  hasClipboard: boolean;
  selectedNodeCount: number;
  readOnly?: boolean;
  onForkTemplate?: () => void;
  onClose: () => void;
  onEditNode?: (nodeId: string) => void;
  onReplaceNode?: (nodeId: string, nextType: GateType) => void;
  onCopyNode: (nodeId: string) => void;
  onDuplicateNode: (nodeId: string) => void;
  onDisconnectNode: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
  onGroupFromNode: (nodeId: string) => void;
  onBundleFromNode: (nodeId: string) => void;
  onEditCustomInternals?: (nodeId: string) => void;
  onUnpackNode: (nodeId: string) => void;
  onBundleGroup: (groupId: string) => void;
  onDeleteGroup: (groupId: string) => void;
  onAddGroupAt: (worldX: number, worldY: number) => void;
  onAddRerouteAt?: (worldX: number, worldY: number) => void;
  onInsertRerouteOnWire?: (wireId: string, worldX: number, worldY: number) => void;
  onBranchFromReroute?: (nodeId: string) => void;
  onDissolveReroute?: (nodeId: string) => void;
  onDeleteWire: (wireId: string) => void;
  onPasteAt: (worldX: number, worldY: number) => void;
  onSelectAll: () => void;
  onFitView: () => void;
}

export function ContextMenu({
  target,
  targetNodeType = null,
  hasClipboard,
  selectedNodeCount,
  readOnly = false,
  onForkTemplate,
  onClose,
  onEditNode,
  onReplaceNode,
  onCopyNode,
  onDuplicateNode,
  onDisconnectNode,
  onDeleteNode,
  onGroupFromNode,
  onBundleFromNode,
  onEditCustomInternals,
  onUnpackNode,
  onBundleGroup,
  onDeleteGroup,
  onAddGroupAt,
  onAddRerouteAt,
  onInsertRerouteOnWire,
  onBranchFromReroute,
  onDissolveReroute,
  onDeleteWire,
  onPasteAt,
  onSelectAll,
  onFitView,
}: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [replaceExpanded, setReplaceExpanded] = useState(false);

  useEffect(() => {
    setReplaceExpanded(false);
  }, [target]);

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

  const rootStyle =
    typeof window !== 'undefined'
      ? window.getComputedStyle(document.documentElement)
      : null;
  const safeTop = parseFloat(rootStyle?.getPropertyValue('--safe-top') || '0') || 0;
  const safeRight = parseFloat(rootStyle?.getPropertyValue('--safe-right') || '0') || 0;
  const safeBottom = parseFloat(rootStyle?.getPropertyValue('--safe-bottom') || '0') || 0;
  const safeLeft = parseFloat(rootStyle?.getPropertyValue('--safe-left') || '0') || 0;

  const menuWidth = 204;
  const menuHeight = readOnly ? 164 : 290;
  const minLeft = 12 + safeLeft;
  const maxLeft = Math.max(minLeft, window.innerWidth - menuWidth - 12 - safeRight);
  const left = Math.min(Math.max(minLeft, target.screenX), maxLeft);
  const minTop = 56 + safeTop;
  const maxTop = Math.max(minTop, window.innerHeight - menuHeight - 12 - safeBottom);
  const top = Math.min(Math.max(minTop, target.screenY), maxTop);

  const itemClass =
    'h-9 px-2.5 rounded-md text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)] flex items-center gap-2.5 text-left transition-colors cursor-pointer';
  const dangerClass =
    'h-9 px-2.5 rounded-md text-xs font-medium text-[var(--danger-text)] hover:text-[var(--danger-text-hover)] hover:bg-[var(--danger-bg)] flex items-center gap-2.5 text-left transition-colors cursor-pointer';

  if (readOnly) {
    return (
      <div
        ref={menuRef}
        role="menu"
        style={{ left, top }}
        className="fixed z-50 w-[212px] surface-floating border border-[var(--border-strong)] rounded-lg p-1 flex flex-col gap-0.5"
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
                <Pencil className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                <span>詳細・真理値表を見る</span>
              </button>
            )}
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onCopyNode(target.nodeId!);
                onClose();
              }}
              className={itemClass}
            >
              <Copy className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              <span>コピー</span>
            </button>
            <div className="h-px bg-[var(--border-subtle)] my-1" />
          </>
        )}
        {target.type === 'canvas' && (
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onSelectAll();
              onClose();
            }}
            className={itemClass}
          >
            <CheckSquare className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <span>すべて選択</span>
          </button>
        )}
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onFitView();
            onClose();
          }}
          className={itemClass}
        >
          <Maximize2 className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          <span>全体を表示</span>
        </button>
        {onForkTemplate && (
          <>
            <div className="h-px bg-[var(--border-subtle)] my-1" />
            <button
              type="button"
              role="menuitem"
              data-testid="context-fork-template-btn"
              onClick={() => {
                onForkTemplate();
                onClose();
              }}
              className="h-9 px-2.5 rounded-md text-xs font-semibold text-[var(--brand-primary-text)] hover:bg-[var(--brand-primary-soft)] flex items-center gap-2.5 text-left transition-colors cursor-pointer"
            >
              <CopyPlus className="w-3.5 h-3.5" />
              <span>マイ回路に複製して編集</span>
            </button>
          </>
        )}
      </div>
    );
  }

  return (
    <div
      ref={menuRef}
      role="menu"
      style={{ left, top }}
      className="fixed z-50 w-[204px] surface-floating border border-[var(--border-strong)] rounded-lg p-1 flex flex-col gap-0.5"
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
              <Pencil className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
              <span>名前・詳細を編集</span>
            </button>
          )}
          {targetNodeType === 'REROUTE' && onBranchFromReroute && (
            <button
              type="button"
              role="menuitem"
              data-testid="context-reroute-branch-btn"
              onClick={() => {
                onBranchFromReroute(target.nodeId!);
                onClose();
              }}
              className={itemClass}
            >
              <GitFork className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
              <span>ここから分岐配線</span>
            </button>
          )}
          {targetNodeType === 'REROUTE' && onDissolveReroute && (
            <button
              type="button"
              role="menuitem"
              data-testid="context-reroute-dissolve-btn"
              onClick={() => {
                onDissolveReroute(target.nodeId!);
                onClose();
              }}
              className={itemClass}
            >
              <Unlink2 className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
              <span>中継点を解除（直結）</span>
            </button>
          )}
          {onReplaceNode &&
            targetNodeType &&
            targetNodeType !== 'CUSTOM' &&
            targetNodeType !== 'REROUTE' && (
              <>
                <button
                  type="button"
                  role="menuitem"
                  data-testid="context-replace-node-btn"
                  aria-expanded={replaceExpanded}
                  onClick={() => setReplaceExpanded((v) => !v)}
                  className={`${itemClass} justify-between`}
                >
                  <span className="flex items-center gap-2.5">
                    <RefreshCw className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                    <span>ゲートを置き換え</span>
                  </span>
                  {replaceExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  )}
                </button>
                {replaceExpanded && (
                  <div className="px-1.5 py-1.5 rounded-md bg-[var(--surface-recessed)] border border-[var(--border-subtle)] grid grid-cols-3 gap-1">
                    {getReplacementGateGroups(targetNodeType)[0].gates.map((gateType) => {
                      const isCurrent = gateType === targetNodeType;
                      return (
                        <button
                          key={gateType}
                          type="button"
                          disabled={isCurrent}
                          onClick={() => {
                            onReplaceNode(target.nodeId!, gateType);
                            onClose();
                          }}
                          className={`h-7 px-1 rounded text-[10.5px] font-semibold font-mono-tabular transition-colors truncate ${
                            isCurrent
                              ? 'bg-[var(--surface-active)] text-[var(--signal-high-text)] cursor-default'
                              : 'bg-[var(--surface-panel)] hover:bg-[var(--surface-hover)] text-[var(--text-primary)] cursor-pointer'
                          }`}
                        >
                          {GATE_DEFINITIONS[gateType].label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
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
            <StickyNote className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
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
              <Box className="w-3.5 h-3.5 text-[#E45D91]" />
              <span>オリジナル回路を作成</span>
            </button>
          )}
          {target.isCustomNode && onEditCustomInternals && (
            <button
              type="button"
              role="menuitem"
              data-testid="context-edit-custom-btn"
              onClick={() => {
                onEditCustomInternals(target.nodeId!);
                onClose();
              }}
              className={itemClass}
            >
              <FolderOpen className="w-3.5 h-3.5 text-[#E45D91]" />
              <span>内部回路を確認・編集</span>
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
              <FolderOutput className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
              <span>元の部品に展開</span>
            </button>
          )}
          <div className="h-px bg-[var(--border-subtle)] my-1" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onCopyNode(target.nodeId!);
              onClose();
            }}
            className={itemClass}
          >
            <Copy className="w-3.5 h-3.5 text-[var(--text-muted)]" />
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
            <CopyPlus className="w-3.5 h-3.5 text-[var(--text-muted)]" />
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
            <Unlink className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <span>配線を解除</span>
          </button>
          <div className="h-px bg-[var(--border-subtle)] my-1" />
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
            <Box className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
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
        <>
          {onInsertRerouteOnWire && (
            <button
              type="button"
              role="menuitem"
              data-testid="context-wire-add-reroute-btn"
              onClick={() => {
                onInsertRerouteOnWire(target.wireId!, target.worldX, target.worldY);
                onClose();
              }}
              className={itemClass}
            >
              <PlusCircle className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
              <span>ここに中継点を追加</span>
            </button>
          )}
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
        </>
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
              <ClipboardPaste className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
              <span>ここに貼り付け</span>
            </button>
          )}
          {onAddRerouteAt && (
            <button
              type="button"
              role="menuitem"
              data-testid="context-canvas-add-reroute-btn"
              onClick={() => {
                onAddRerouteAt(target.worldX, target.worldY);
                onClose();
              }}
              className={itemClass}
            >
              <PlusCircle className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
              <span>中継点を追加</span>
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
            <StickyNote className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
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
            <CheckSquare className="w-3.5 h-3.5 text-[var(--text-muted)]" />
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
            <Maximize2 className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <span>全体を表示</span>
          </button>
        </>
      )}
    </div>
  );
}
