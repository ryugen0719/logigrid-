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
  onDismiss: () => void;
}

const COLOR_OPTIONS: { id: GroupColor; label: string; dotClass: string }[] = [
  { id: 'sky', label: 'ブルー', dotClass: 'bg-sky-400' },
  { id: 'emerald', label: 'グリーン', dotClass: 'bg-emerald-400' },
  { id: 'amber', label: 'アンバー', dotClass: 'bg-amber-400' },
  { id: 'violet', label: 'バイオレット', dotClass: 'bg-violet-400' },
];

export function GroupInspector({
  group,
  insideNodeCount,
  onUpdateGroup,
  onFitToNodes,
  onBundleGroup,
  onDeleteGroupOnly,
  onDismiss,
}: GroupInspectorProps) {
  return (
    <aside
      data-testid="group-inspector"
      aria-label="グループ枠とメモの編集"
      className="fixed left-3 bottom-[142px] sm:bottom-[84px] z-25 w-[calc(100vw-24px)] max-w-[330px] bg-[#131822]/95 backdrop-blur-md border border-white/12 rounded-2xl p-3.5 shadow-2xl space-y-2.5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-7 rounded-lg bg-[#1A2130] border border-white/8 flex items-center justify-center shrink-0">
            <StickyNote className="w-4 h-4 text-sky-400" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs font-bold text-slate-100 truncate">
              メモ枠の設定
            </h3>
            <p className="text-[11px] text-slate-400 font-mono-tabular">
              枠内の部品: {insideNodeCount}個
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="メモ枠パネルを閉じる"
          className="min-h-[32px] min-w-[32px] rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/5 transition-colors shrink-0"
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
          className="w-full min-h-[36px] px-2.5 rounded-xl bg-[#0B0E14] border border-white/12 text-xs font-semibold text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
        />

        <textarea
          data-testid="group-memo-input"
          value={group.memo}
          onChange={(e) => onUpdateGroup(group.id, { memo: e.target.value })}
          rows={2}
          maxLength={300}
          placeholder="この囲みは何をしているかメモ（例: 2つの入力を足して桁上がりを計算）"
          aria-label="機能メモ"
          className="w-full px-2.5 py-2 rounded-xl bg-[#0B0E14] border border-white/12 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-sky-400 resize-none"
        />
      </div>

      {/* Color selector */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-slate-400">枠の色</span>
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
                className={`w-7 h-7 rounded-lg flex items-center justify-center border transition-colors ${
                  active
                    ? 'bg-white/12 border-white/50'
                    : 'bg-[#0B0E14] border-white/10 hover:bg-white/8'
                }`}
              >
                <span className={`w-3 h-3 rounded-full ${c.dotClass}`} />
              </button>
            );
          })}
        </div>
      </div>

      {/* Actions */}
      <div className="grid grid-cols-2 gap-1.5 pt-0.5">
        <button
          type="button"
          onClick={() => onFitToNodes(group.id)}
          disabled={insideNodeCount === 0}
          className="min-h-[36px] px-2.5 rounded-xl bg-[#1A2130] hover:bg-[#232C3F] disabled:opacity-40 disabled:pointer-events-none border border-white/10 text-xs font-medium text-slate-200 flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <Maximize2 className="w-3.5 h-3.5 text-slate-400" />
          <span>中身に合わせる</span>
        </button>

        <button
          type="button"
          data-testid="group-bundle-btn"
          onClick={() => onBundleGroup(group.id)}
          disabled={insideNodeCount === 0}
          className="min-h-[36px] px-2.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-40 disabled:pointer-events-none border border-sky-400/30 text-xs font-semibold text-sky-200 flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <Box className="w-3.5 h-3.5" />
          <span>1ブロック化</span>
        </button>
      </div>

      <button
        type="button"
        data-testid="group-delete-only-btn"
        onClick={() => onDeleteGroupOnly(group.id)}
        className="w-full min-h-[34px] px-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-xs font-medium text-rose-300 flex items-center justify-center gap-1.5 transition-colors"
      >
        <Trash2 className="w-3.5 h-3.5" />
        <span>枠だけ削除（中の部品は残す）</span>
      </button>
    </aside>
  );
}
