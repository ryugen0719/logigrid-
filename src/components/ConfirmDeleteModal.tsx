import { useEffect, useRef } from 'react';
import { Trash2, X } from 'lucide-react';

interface ConfirmDeleteModalProps {
  isOpen: boolean;
  circuitName: string;
  title?: string;
  description?: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDeleteModal({
  isOpen,
  circuitName,
  title = 'この回路を削除しますか？',
  description = '削除した回路はゴミ箱へ移動され、管理画面のゴミ箱からいつでも復元できます。',
  confirmLabel = '削除する',
  onConfirm,
  onCancel,
}: ConfirmDeleteModalProps) {
  const cancelBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    cancelBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      data-home-interactive="true"
      data-testid="confirm-delete-modal"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-title"
      aria-describedby="confirm-delete-desc"
      onClick={(e) => {
        e.stopPropagation();
        onCancel();
      }}
      className="fixed inset-0 z-50 bg-[var(--scrim)] flex items-center justify-center pt-[calc(1rem+var(--safe-top))] pb-[calc(1rem+var(--safe-bottom))] pl-[calc(1rem+var(--safe-left))] pr-[calc(1rem+var(--safe-right))] animate-modal-backdrop"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[380px] rounded-xl surface-floating border border-[var(--border-strong)] p-5 animate-modal-panel"
      >
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)] flex items-center justify-center shrink-0 mt-0.5">
            <Trash2 className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <h3
              id="confirm-delete-title"
              className="text-sm font-semibold text-[var(--text-primary)] leading-snug"
            >
              {title}
            </h3>
            <p className="mt-1.5 text-xs font-semibold text-[var(--text-primary)] bg-[var(--surface-recessed)] border border-[var(--border-subtle)] rounded-md px-2.5 py-1.5 truncate">
              {circuitName}
            </p>
            <p
              id="confirm-delete-desc"
              className="mt-2 text-xs text-[var(--text-secondary)] leading-relaxed"
            >
              {description}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="閉じる"
            className="h-7 w-7 -mr-1 -mt-1 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            ref={cancelBtnRef}
            type="button"
            data-testid="confirm-delete-cancel"
            onClick={onCancel}
            className="h-9 px-3.5 rounded-lg bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            キャンセル
          </button>
          <button
            type="button"
            data-testid="confirm-delete-submit"
            onClick={onConfirm}
            className="h-9 px-4 rounded-lg bg-red-600 hover:bg-red-500 active:scale-[0.98] text-white text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
