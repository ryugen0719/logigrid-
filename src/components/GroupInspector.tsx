import { Box, Maximize2, StickyNote, Trash2, X } from 'lucide-react';
import type { CircuitGroup, GroupColor } from '../types/circuit';

interface GroupInspectorProps {
  group: CircuitGroup;
  insideNodeCount: number;
  onUpdateGroup: (
    groupId: string,
    patch: Partial<Pick<CircuitGroup, 'title' | 'memo' | 'color'>>,
  ) => void;
  onFitToNodes: (groupId: string) => void;
  onBundleGroup: (groupId: string) => void;
  onDeleteGroupOnly: (groupId: string) => void;
  dockSide?: 'right' | 'left';
  onDismiss: () => void;
}

const COLOR_OPTIONS: { id: GroupColor; label: string; dotClass: string }[] = [
  { id: 'sky', label: 'コバルト', dotClass: 'bg-blue-500' },
  { id: 'emerald', label: 'エメラルド', dotClass: 'bg-emerald-500' },
  { id: 'amber', label: 'アンバー', dotClass: 'bg-amber-500' },
  { id: 'violet', label: 'バイオレット', dotClass: 'bg-violet-500' },
];

export function GroupInspector({
  group,
  insideNodeCount,
  onUpdateGroup,
  onFitToNodes,
  onBundleGroup,
  onDeleteGroupOnly,
  dockSide = 'right',
  onDismiss,
}: GroupInspectorProps) {
  return (
    <aside
      data-testid="group-inspector"
      aria-label="グループ枠とメモの編集"
      className={`absolute left-[calc(0.75rem+var(--safe-left))] bottom-3 lg:bottom-[calc(0.75rem+var(--safe-bottom))] sm:top-[var(--editor-overlay-top)] sm:bottom-auto z-25 w-[min(320px,calc(100%-1.5rem-var(--safe-left)-var(--safe-right)))] max-h-[calc(100%-var(--editor-overlay-top)-0.75rem)] overflow-y-auto surface-floating border border-[var(--border-strong)] rounded-xl p-3.5 space-y-3 ${
        dockSide === 'left'
          ? 'sm:left-[calc(0.75rem+var(--safe-left))] sm:right-auto'
          : 'sm:left-auto sm:right-[calc(0.75rem+var(--safe-right))]'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-7 rounded-md bg-[var(--surface-recessed)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0">
            <StickyNote className="w-4 h-4 text-[var(--text-secondary)]" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs font-semibold text-[var(--text-primary)] truncate">
              メモ枠の設定
            </h3>
            <p className="text-[11px] text-[var(--text-secondary)] font-mono-tabular">
              枠内の部品: {insideNodeCount}個
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="メモ枠パネルを閉じる"
          className="h-7 w-7 rounded-md flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="space-y-2">
        <input
          type="text"
          data-testid="group-title-input"
          value={group.title}
          onChange={(e) => onUpdateGroup(group.id, { title: e.target.value })}
          maxLength={48}
          placeholder="枠のタイトル（例: 加算処理）"
          aria-label="グループタイトル"
          className="w-full h-8 px-2.5 rounded-md bg-[var(--surface-recessed)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--text-secondary)]"
        />

        <textarea
          data-testid="group-memo-input"
          value={group.memo}
          onChange={(e) => onUpdateGroup(group.id, { memo: e.target.value })}
          rows={2}
          maxLength={300}
          placeholder="この囲みは何をしているかメモ（例: 2つの入力を足して桁上がりを計算）"
          aria-label="機能メモ"
          className="w-full px-2.5 py-2 rounded-md bg-[var(--surface-recessed)] border border-[var(--border-strong)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--text-secondary)] resize-none"
        />
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-[var(--text-secondary)]">枠の色</span>
        <div className="flex items-center gap-1.5">
          {COLOR_OPTIONS.map((c) => {
            const active = group.color === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onUpdateGroup(group.id, { color: c.id })}
                aria-label={`色を${c.label}に変更`}
                aria-pressed={active}
                className={`w-7 h-7 rounded-md flex items-center justify-center border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--surface-hover)] border-[var(--text-secondary)]'
                    : 'bg-[var(--surface-recessed)] border-[var(--border-subtle)] hover:bg-[var(--surface-elevated)]'
                }`}
              >
                <span className={`w-3 h-3 rounded-full ${c.dotClass}`} />
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1.5 pt-0.5">
        <button
          type="button"
          onClick={() => onFitToNodes(group.id)}
          disabled={insideNodeCount === 0}
          className="h-8 px-2.5 rounded-md bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] disabled:opacity-40 disabled:pointer-events-none border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
          <span>中身に合わせる</span>
        </button>

        <button
          type="button"
          data-testid="group-bundle-btn"
          onClick={() => onBundleGroup(group.id)}
          disabled={insideNodeCount === 0}
          className="h-8 px-2.5 rounded-md bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] disabled:opacity-40 disabled:pointer-events-none text-xs font-semibold text-[var(--btn-primary-text)] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
        >
          <Box className="w-3.5 h-3.5" />
          <span>1ブロック化</span>
        </button>
      </div>

      <button
        type="button"
        data-testid="group-delete-only-btn"
        onClick={() => onDeleteGroupOnly(group.id)}
        className="w-full h-8 px-2.5 rounded-md bg-transparent hover:bg-[var(--danger-bg)] border border-[var(--border-subtle)] hover:border-[var(--danger-border)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--danger-text)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
      >
        <Trash2 className="w-3.5 h-3.5" />
        <span>枠だけ削除（中の部品は残す）</span>
      </button>
    </aside>
  );
}
