import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Link2,
  Loader2,
  Lock,
  LogIn,
  RefreshCw,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import type { CircuitDocument, CloudUserProfile } from '../types/circuit';
import {
  SHARE_LIMITS,
  type SharedCircuitRecord,
  type ShareVisibility,
} from '../types/share';
import {
  buildCloudShareUrl,
  buildGuestShareUrl,
  encodeCircuitToShareToken,
} from '../utils/shareCodec';
import {
  loadSavedAuthorName,
  publishCloudSharedCircuit,
  saveAuthorName,
  unpublishCloudSharedCircuit,
  updateCloudSharedCircuit,
} from '../utils/shareService';

interface ShareCircuitModalProps {
  isOpen: boolean;
  circuit: CircuitDocument;
  cloudUser: CloudUserProfile | null;
  existingShare: SharedCircuitRecord | null;
  onClose: () => void;
  onSignIn: () => void;
  onPublished: (record: SharedCircuitRecord) => void;
  onUpdated: (record: SharedCircuitRecord) => void;
  onUnpublished: (shareId: string, sourceCircuitId: string | null) => void;
  onOpenSharedPreview?: (urlPath: string) => void;
}

function formatDateCompact(ts: number): string {
  const d = new Date(ts);
  const m = d.getMonth() + 1;
  const day = d.getDate();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${m}/${day} ${hh}:${mm}`;
}

export function ShareCircuitModal({
  isOpen,
  circuit,
  cloudUser,
  existingShare,
  onClose,
  onSignIn,
  onPublished,
  onUpdated,
  onUnpublished,
  onOpenSharedPreview,
}: ShareCircuitModalProps) {
  const canUseCloud = Boolean(cloudUser && cloudUser.emailVerified);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [visibility, setVisibility] = useState<ShareVisibility>('public');

  const [busyAction, setBusyAction] = useState<'publish' | 'update' | 'unpublish' | null>(null);
  const [confirmUnpublish, setConfirmUnpublish] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Guest compressed URL state
  const [guestUrl, setGuestUrl] = useState<string>('');
  const [guestEncoding, setGuestEncoding] = useState(false);
  const [guestError, setGuestError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const savedAuthor = loadSavedAuthorName();
    const defaultAuthor =
      existingShare?.authorName ||
      savedAuthor ||
      cloudUser?.displayName?.trim().slice(0, SHARE_LIMITS.MAX_AUTHOR) ||
      (canUseCloud ? 'ユーザー' : 'ゲスト');

    setTitle(
      (existingShare?.title || circuit.name || '無題の回路').slice(
        0,
        SHARE_LIMITS.MAX_TITLE,
      ),
    );
    setDescription((existingShare?.description || '').slice(0, SHARE_LIMITS.MAX_DESCRIPTION));
    setAuthorName(defaultAuthor);
    setVisibility(existingShare?.visibility ?? 'public');
    setErrorMessage(null);
    setStatusMessage(null);
    setConfirmUnpublish(false);
    setCopied(false);
  }, [isOpen, circuit.id, circuit.name, existingShare?.id, cloudUser?.displayName, canUseCloud]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  // Auto-generate compressed guest URL when unauthenticated
  useEffect(() => {
    if (!isOpen || canUseCloud) return;
    let cancelled = false;
    setGuestEncoding(true);
    setGuestError(null);
    const timer = window.setTimeout(async () => {
      const res = await encodeCircuitToShareToken({
        title: title.trim() || circuit.name || '共有された回路',
        description: description.trim(),
        authorName: authorName.trim() || 'ゲスト',
        nodes: circuit.nodes,
        wires: circuit.wires,
        groups: circuit.groups,
      });
      if (cancelled) return;
      setGuestEncoding(false);
      if (res.ok) {
        const origin =
          typeof window !== 'undefined' ? window.location.origin : '';
        setGuestUrl(buildGuestShareUrl(origin, res.token));
        setGuestError(null);
      } else {
        setGuestUrl('');
        setGuestError(res.error);
      }
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    isOpen,
    canUseCloud,
    title,
    description,
    authorName,
    circuit.name,
    circuit.nodes,
    circuit.wires,
    circuit.groups,
  ]);

  if (!isOpen) return null;

  const cloudUrl = existingShare
    ? buildCloudShareUrl(
        typeof window !== 'undefined' ? window.location.origin : '',
        existingShare.id,
      )
    : '';

  const activeShareUrl = canUseCloud ? cloudUrl : guestUrl;

  const handleCopyUrl = async (urlToCopy: string) => {
    if (!urlToCopy) return;
    try {
      await navigator.clipboard.writeText(urlToCopy);
      setCopied(true);
      if (!canUseCloud && authorName.trim()) {
        saveAuthorName(authorName.trim());
      }
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setErrorMessage('クリップボードへのコピーに失敗しました。URLを手動で選択してコピーしてください。');
    }
  };

  const validateFields = (): { cleanTitle: string; cleanAuthor: string } | null => {
    const cleanTitle = title.trim().slice(0, SHARE_LIMITS.MAX_TITLE);
    const cleanAuthor = authorName.trim().slice(0, SHARE_LIMITS.MAX_AUTHOR);
    if (!cleanTitle) {
      setErrorMessage('共有タイトルを入力してください。');
      return null;
    }
    if (!cleanAuthor) {
      setErrorMessage('作者名を入力してください。');
      return null;
    }
    if (circuit.nodes.length === 0) {
      setErrorMessage('部品が1つも配置されていないため共有できません。');
      return null;
    }
    return { cleanTitle, cleanAuthor };
  };

  const handlePublish = async () => {
    if (!cloudUser || !canUseCloud) return;
    const valid = validateFields();
    if (!valid) return;
    setBusyAction('publish');
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const record = await publishCloudSharedCircuit({
        uid: cloudUser.uid,
        sourceCircuitId: circuit.id,
        title: valid.cleanTitle,
        description: description.trim(),
        authorName: valid.cleanAuthor,
        visibility,
        nodes: circuit.nodes,
        wires: circuit.wires,
        groups: circuit.groups,
      });
      onPublished(record);
      setStatusMessage('共有リンクを発行しました。');
    } catch {
      setErrorMessage('共有リンクの作成に失敗しました。通信環境をご確認のうえ再試行してください。');
    } finally {
      setBusyAction(null);
    }
  };

  const handleUpdate = async () => {
    if (!existingShare || !canUseCloud) return;
    const valid = validateFields();
    if (!valid) return;
    setBusyAction('update');
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await updateCloudSharedCircuit({
        shareId: existingShare.id,
        title: valid.cleanTitle,
        description: description.trim(),
        authorName: valid.cleanAuthor,
        visibility,
        nodes: circuit.nodes,
        wires: circuit.wires,
        groups: circuit.groups,
      });
      onUpdated({
        ...existingShare,
        title: valid.cleanTitle,
        description: description.trim(),
        authorName: valid.cleanAuthor,
        visibility,
        nodes: circuit.nodes,
        wires: circuit.wires,
        groups: circuit.groups,
        gateCount: circuit.nodes.length,
        wireCount: circuit.wires.length,
        updatedAt: Date.now(),
      });
      setStatusMessage('最新の回路と設定で共有ページを更新しました。');
    } catch {
      setErrorMessage('共有ページの更新に失敗しました。');
    } finally {
      setBusyAction(null);
    }
  };

  const handleUnpublish = async () => {
    if (!existingShare || !canUseCloud) return;
    setBusyAction('unpublish');
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await unpublishCloudSharedCircuit(
        existingShare.id,
        existingShare.sourceCircuitId ?? circuit.id,
      );
      onUnpublished(existingShare.id, existingShare.sourceCircuitId ?? circuit.id);
      setConfirmUnpublish(false);
      setStatusMessage('共有リンクの公開を停止しました。');
    } catch {
      setErrorMessage('公開停止の処理に失敗しました。');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center pt-[calc(1rem+var(--safe-top))] pb-[calc(1rem+var(--safe-bottom))] pl-[calc(1rem+var(--safe-left))] pr-[calc(1rem+var(--safe-right))] bg-black/45 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-modal-title"
        data-testid="share-circuit-modal"
        className="w-full max-w-lg surface-floating border border-[var(--border-strong)] rounded-xl overflow-hidden flex flex-col max-h-[calc(100dvh-2rem-var(--safe-top)-var(--safe-bottom))]"
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Share2 className="w-4 h-4 text-[var(--brand-primary)] shrink-0" />
            <h2
              id="share-modal-title"
              className="text-sm font-bold text-[var(--text-primary)] truncate"
            >
              回路を共有
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="共有モーダルを閉じる"
            className="h-8 w-8 rounded-md flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Active Cloud Share Status & URL */}
          {canUseCloud && existingShare && (
            <div className="p-3.5 rounded-lg bg-[var(--surface-recessed)] border border-[var(--border-subtle)] space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[var(--success-text)]">
                  共有リンク公開中
                </span>
                <span className="text-[var(--text-secondary)] font-mono-tabular">
                  いいね {existingShare.likesCount} · コピー {existingShare.forkCount} · 更新{' '}
                  {formatDateCompact(existingShare.updatedAt)}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={cloudUrl}
                  data-testid="share-url-input"
                  aria-label="共有URL"
                  onFocus={(e) => e.currentTarget.select()}
                  className="flex-1 min-w-0 h-9 px-2.5 rounded-md bg-[var(--surface-elevated)] border border-[var(--border-strong)] text-xs font-mono text-[var(--text-primary)] focus:outline-none"
                />
                <button
                  type="button"
                  data-testid="share-copy-url-btn"
                  onClick={() => handleCopyUrl(cloudUrl)}
                  className="h-9 px-3 rounded-md bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-text)] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>コピー済み</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>URLをコピー</span>
                    </>
                  )}
                </button>
                {onOpenSharedPreview && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSharedPreview(`/share/${encodeURIComponent(existingShare.id)}`);
                    }}
                    title="共有ページをプレビュー"
                    aria-label="共有ページをプレビュー"
                    className="h-9 w-9 rounded-md border border-[var(--border-strong)] bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Metadata Form */}
          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="share-title-field"
                  className="text-xs font-semibold text-[var(--text-primary)]"
                >
                  タイトル
                </label>
                <span className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
                  {title.length}/{SHARE_LIMITS.MAX_TITLE}
                </span>
              </div>
              <input
                id="share-title-field"
                type="text"
                data-testid="share-title-input"
                value={title}
                maxLength={SHARE_LIMITS.MAX_TITLE}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例: 4bit 全加算器"
                className="w-full h-9 px-3 rounded-md bg-[var(--surface-recessed)] border border-[var(--border-strong)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--brand-primary)]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="share-desc-field"
                  className="text-xs font-semibold text-[var(--text-primary)]"
                >
                  説明メモ（任意）
                </label>
                <span className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
                  {description.length}/{SHARE_LIMITS.MAX_DESCRIPTION}
                </span>
              </div>
              <textarea
                id="share-desc-field"
                rows={3}
                data-testid="share-description-input"
                value={description}
                maxLength={SHARE_LIMITS.MAX_DESCRIPTION}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="回路の仕組みや、どのスイッチを操作すると面白いかメモを残せます"
                className="w-full px-3 py-2 rounded-md bg-[var(--surface-recessed)] border border-[var(--border-strong)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--brand-primary)] resize-none leading-relaxed"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="share-author-field"
                  className="text-xs font-semibold text-[var(--text-primary)]"
                >
                  作者名（公開用ニックネーム）
                </label>
                <span className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
                  {authorName.length}/{SHARE_LIMITS.MAX_AUTHOR}
                </span>
              </div>
              <input
                id="share-author-field"
                type="text"
                data-testid="share-author-input"
                value={authorName}
                maxLength={SHARE_LIMITS.MAX_AUTHOR}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="表示したい名前"
                className="w-full h-9 px-3 rounded-md bg-[var(--surface-recessed)] border border-[var(--border-strong)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--brand-primary)]"
              />
            </div>

            {/* Visibility Selector (Cloud mode) */}
            {canUseCloud && (
              <div>
                <span className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">
                  公開範囲
                </span>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[var(--surface-recessed)] border border-[var(--border-subtle)]">
                  <button
                    type="button"
                    data-testid="share-visibility-public"
                    onClick={() => setVisibility('public')}
                    aria-pressed={visibility === 'public'}
                    className={`h-9 px-2.5 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      visibility === 'public'
                        ? 'bg-[var(--surface-elevated)] text-[var(--text-primary)] border border-[var(--border-strong)] shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5 shrink-0" />
                    <span>みんなに公開</span>
                  </button>
                  <button
                    type="button"
                    data-testid="share-visibility-unlisted"
                    onClick={() => setVisibility('unlisted')}
                    aria-pressed={visibility === 'unlisted'}
                    className={`h-9 px-2.5 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      visibility === 'unlisted'
                        ? 'bg-[var(--surface-elevated)] text-[var(--text-primary)] border border-[var(--border-strong)] shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span>リンク限定</span>
                  </button>
                </div>
                <p className="mt-1.5 text-[11px] text-[var(--text-secondary)]">
                  {visibility === 'public'
                    ? '共有URLに加え、ホーム画面の「みんなの回路」ギャラリーにも掲載されます。'
                    : '共有URLを知っている人だけが閲覧・動作検証・複製できます。ギャラリーには載りません。'}
                </p>
              </div>
            )}
          </div>

          {/* Guest Mode: Instant Compressed URL Section */}
          {!canUseCloud && (
            <div className="space-y-3 pt-1">
              <div className="p-3.5 rounded-lg bg-[var(--surface-recessed)] border border-[var(--border-subtle)] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
                    ログイン不要の共有URL（データ圧縮）
                  </span>
                  <span className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
                    {circuit.nodes.length}部品 · {circuit.wires.length}配線
                  </span>
                </div>

                {guestError ? (
                  <p className="text-xs text-[var(--danger-text)] leading-relaxed">
                    {guestError}
                  </p>
                ) : (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={guestEncoding ? '共有URLを生成中...' : guestUrl}
                      data-testid="share-url-input"
                      aria-label="共有URL"
                      onFocus={(e) => e.currentTarget.select()}
                      className="flex-1 min-w-0 h-9 px-2.5 rounded-md bg-[var(--surface-elevated)] border border-[var(--border-strong)] text-xs font-mono text-[var(--text-primary)] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={guestEncoding || !guestUrl}
                      data-testid="share-copy-url-btn"
                      onClick={() => handleCopyUrl(guestUrl)}
                      className="h-9 px-3 rounded-md bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] disabled:opacity-40 text-[var(--btn-primary-text)] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>コピー済み</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>URLをコピー</span>
                        </>
                      )}
                    </button>
                    {onOpenSharedPreview && guestUrl && !guestEncoding && (
                      <button
                        type="button"
                        data-testid="share-preview-guest-btn"
                        onClick={() => {
                          const hashIdx = guestUrl.indexOf('#');
                          const pathWithHash =
                            hashIdx >= 0 ? `/share${guestUrl.slice(hashIdx)}` : '/share';
                          onClose();
                          onOpenSharedPreview(pathWithHash);
                        }}
                        title="共有ページを開く"
                        aria-label="共有ページを開く"
                        className="h-9 w-9 rounded-md border border-[var(--border-strong)] bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="p-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] flex items-center justify-between gap-3">
                <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                  Googleログインすると、短いURLの発行・ホーム「みんなの回路」への公開・再更新・公開停止・いいね集計が使えます。
                </p>
                <button
                  type="button"
                  data-testid="share-modal-signin-btn"
                  onClick={onSignIn}
                  className="h-8 px-3 rounded-md border border-[var(--border-strong)] bg-[var(--surface-recessed)] hover:bg-[var(--surface-hover)] text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>ログイン</span>
                </button>
              </div>
            </div>
          )}

          {/* Feedback Banners */}
          {errorMessage && (
            <div className="p-2.5 rounded-md bg-[var(--danger-bg)] border border-[var(--danger-border)] text-xs text-[var(--danger-text)] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {statusMessage && (
            <div className="p-2.5 rounded-md bg-[var(--surface-recessed)] border border-[var(--border-strong)] text-xs text-[var(--success-text)] font-medium flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}

          {/* Unpublish Confirmation Step */}
          {canUseCloud && existingShare && confirmUnpublish && (
            <div className="p-3 rounded-lg bg-[var(--danger-bg)] border border-[var(--danger-border)] space-y-2.5">
              <p className="text-xs text-[var(--danger-text)] leading-relaxed">
                公開を停止すると共有URLが無効になり、「みんなの回路」からも削除されます（あなたのマイ回路は残ります）。
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmUnpublish(false)}
                  className="h-8 px-3 rounded-md bg-[var(--surface-elevated)] border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                >
                  キャンセル
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  data-testid="share-confirm-unpublish-btn"
                  onClick={handleUnpublish}
                  className="h-8 px-3 rounded-md bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  {busyAction === 'unpublish' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                  <span>公開を停止する</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--surface-recessed)]/50 flex items-center justify-between gap-2">
          {canUseCloud && existingShare ? (
            <>
              <button
                type="button"
                disabled={busyAction !== null}
                data-testid="share-unpublish-btn"
                onClick={() => setConfirmUnpublish(true)}
                className="h-9 px-3 rounded-md border border-[var(--border-subtle)] hover:border-[var(--danger-border)] hover:bg-[var(--danger-bg)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--danger-text)] flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>公開を停止</span>
              </button>

              <button
                type="button"
                disabled={busyAction !== null}
                data-testid="share-update-btn"
                onClick={handleUpdate}
                className="h-9 px-4 rounded-md bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] disabled:opacity-50 text-[var(--btn-primary-text)] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {busyAction === 'update' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>最新の内容で更新</span>
              </button>
            </>
          ) : canUseCloud ? (
            <>
              <span className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
                {circuit.nodes.length}部品 · {circuit.wires.length}配線
              </span>
              <button
                type="button"
                disabled={busyAction !== null}
                data-testid="share-publish-btn"
                onClick={handlePublish}
                className="h-9 px-4 rounded-md bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] disabled:opacity-50 text-[var(--btn-primary-text)] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {busyAction === 'publish' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Share2 className="w-3.5 h-3.5" />
                )}
                <span>共有リンクを発行</span>
              </button>
            </>
          ) : (
            <>
              <span className="text-[11px] text-[var(--text-secondary)]">
                開いた相手はスイッチ操作と複製編集ができます
              </span>
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-4 rounded-md border border-[var(--border-strong)] bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
              >
                閉じる
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
