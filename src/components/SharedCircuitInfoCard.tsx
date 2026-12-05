import { useState } from 'react';
import { Check, Copy, CopyPlus, Heart, Settings2, X } from 'lucide-react';
import type { SharedCircuitRecord } from '../types/share';

interface SharedCircuitInfoCardProps {
  record: SharedCircuitRecord;
  isLiked: boolean;
  isOwner: boolean;
  onToggleLike?: () => void;
  onFork: () => void;
  onCopyUrl: () => void;
  onManageShare?: () => void;
  onClose: () => void;
}

function formatDateYmd(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
}

export function SharedCircuitInfoCard({
  record,
  isLiked,
  isOwner,
  onToggleLike,
  onFork,
  onCopyUrl,
  onManageShare,
  onClose,
}: SharedCircuitInfoCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    onCopyUrl();
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <aside
      data-testid="shared-circuit-info-card"
      aria-label="共有回路の情報"
      className="absolute right-[calc(0.75rem+var(--safe-right))] top-[var(--editor-overlay-top)] z-20 w-[min(328px,calc(100%-1.5rem-var(--safe-left)-var(--safe-right)))] max-h-[calc(100%-var(--editor-overlay-top)-1rem)] overflow-y-auto surface-floating border border-[var(--border-strong)] rounded-xl p-4 space-y-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <h2 className="text-sm font-bold text-[var(--text-primary)] leading-snug break-words">
            {record.title}
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            作者: <span className="font-medium text-[var(--text-primary)]">{record.authorName}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="詳細パネルを閉じる"
          className="h-7 w-7 rounded-md flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Clean unboxed metadata row */}
      <div className="text-[11px] text-[var(--text-secondary)] font-mono-tabular flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
        <span>{record.gateCount}部品</span>
        <span aria-hidden="true">·</span>
        <span>{record.wireCount}配線</span>
        {record.source === 'cloud' ? (
          <>
            <span aria-hidden="true">·</span>
            <span>コピー {record.forkCount}</span>
            <span aria-hidden="true">·</span>
            <span>{formatDateYmd(record.updatedAt)}</span>
          </>
        ) : (
          <>
            <span aria-hidden="true">·</span>
            <span>URL共有</span>
          </>
        )}
      </div>

      {/* Description memo */}
      <div className="pt-2 border-t border-[var(--border-subtle)]">
        {record.description ? (
          <p
            data-testid="shared-circuit-description"
            className="text-xs text-[var(--text-primary)] leading-relaxed whitespace-pre-wrap break-words"
          >
            {record.description}
          </p>
        ) : (
          <p className="text-xs text-[var(--text-muted)]">
            説明メモはありません。左のスイッチやクロックを操作して動作を試せます。
          </p>
        )}
      </div>

      {/* Actions */}
      <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
        <div className="flex items-center gap-1.5">
          {record.source === 'cloud' && onToggleLike && (
            <button
              type="button"
              onClick={onToggleLike}
              aria-pressed={isLiked}
              className={`h-8 px-2.5 rounded-md border text-xs font-semibold font-mono-tabular flex items-center gap-1.5 transition-colors cursor-pointer ${
                isLiked
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400'
                  : 'border-[var(--border-strong)] bg-[var(--surface-recessed)] hover:bg-[var(--surface-hover)] text-[var(--text-primary)]'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-current' : ''}`} />
              <span>{record.likesCount}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleCopy}
            className="flex-1 h-8 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-recessed)] hover:bg-[var(--surface-hover)] text-xs font-medium text-[var(--text-primary)] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[var(--success-text)]" />
                <span>コピー済み</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                <span>リンクコピー</span>
              </>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={onFork}
          className="w-full h-9 px-3 rounded-md bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-text)] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <CopyPlus className="w-3.5 h-3.5" />
          <span>マイ回路に複製して編集</span>
        </button>

        {isOwner && record.source === 'cloud' && onManageShare && (
          <button
            type="button"
            onClick={onManageShare}
            className="w-full h-8 px-3 rounded-md border border-[var(--border-subtle)] hover:bg-[var(--surface-hover)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>共有設定・公開管理</span>
          </button>
        )}
      </div>
    </aside>
  );
}
