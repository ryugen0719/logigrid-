import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Globe,
  Heart,
  RefreshCw,
  Settings2,
} from 'lucide-react';
import type { CloudUserProfile, ThemeMode } from '../types/circuit';
import type { SharedCircuitRecord } from '../types/share';
import { formatExactTimestamp, formatRelativeEditedAt } from '../utils/relativeTime';
import { getSharePath, isPlainLeftClick } from '../utils/routes';
import { buildCloudShareUrl } from '../utils/shareCodec';
import { CircuitThumbnail } from './CircuitThumbnail';

type CommunitySort = 'recent' | 'likes' | 'forks';
type CommunityScope = 'all' | 'mine';

interface HomeCommunitySectionProps {
  theme: ThemeMode;
  searchQuery: string;
  cloudUser: CloudUserProfile | null;
  publicCircuits: SharedCircuitRecord[];
  mySharedCircuits: SharedCircuitRecord[];
  likedShareIds: Set<string>;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onOpenShared: (shareId: string) => void;
  onToggleLike: (record: SharedCircuitRecord) => void;
  onManageShare?: (record: SharedCircuitRecord) => void;
}

export function HomeCommunitySection({
  theme,
  searchQuery,
  cloudUser,
  publicCircuits,
  mySharedCircuits,
  likedShareIds,
  loading,
  error,
  onRefresh,
  onOpenShared,
  onToggleLike,
  onManageShare,
}: HomeCommunitySectionProps) {
  const [sortMode, setSortMode] = useState<CommunitySort>('recent');
  const [scope, setScope] = useState<CommunityScope>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const effectiveScope: CommunityScope = cloudUser ? scope : 'all';

  const visibleItems = useMemo(() => {
    const sourceList =
      effectiveScope === 'mine' ? mySharedCircuits : publicCircuits;
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? sourceList.filter(
          (item) =>
            item.title.toLowerCase().includes(q) ||
            item.description.toLowerCase().includes(q) ||
            item.authorName.toLowerCase().includes(q),
        )
      : sourceList;

    const sorted = [...filtered];
    if (sortMode === 'likes') {
      sorted.sort((a, b) => b.likesCount - a.likesCount || b.updatedAt - a.updatedAt);
    } else if (sortMode === 'forks') {
      sorted.sort((a, b) => b.forkCount - a.forkCount || b.updatedAt - a.updatedAt);
    } else {
      sorted.sort((a, b) => b.updatedAt - a.updatedAt);
    }
    return sorted;
  }, [effectiveScope, mySharedCircuits, publicCircuits, searchQuery, sortMode]);

  const handleCopyShareLink = async (shareId: string) => {
    const url = buildCloudShareUrl(window.location.origin, shareId);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(shareId);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === shareId ? null : prev));
      }, 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <section
      role="tabpanel"
      aria-label="みんなの回路"
      data-testid="home-community-section"
      className="space-y-4 animate-palette-enter"
    >
      {/* Controls Bar */}
      <div
        data-home-interactive="true"
        className="flex items-center justify-between gap-2 flex-wrap"
      >
        <div className="flex items-center gap-2">
          {cloudUser ? (
            <div
              role="group"
              aria-label="表示対象の切替"
              className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-panel)] p-0.5"
            >
              <button
                type="button"
                data-testid="community-scope-all"
                onClick={() => setScope('all')}
                aria-pressed={effectiveScope === 'all'}
                className={`h-7 px-2.5 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  effectiveScope === 'all'
                    ? 'bg-[var(--surface-active)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                すべて
              </button>
              <button
                type="button"
                data-testid="community-scope-mine"
                onClick={() => setScope('mine')}
                aria-pressed={effectiveScope === 'mine'}
                className={`h-7 px-2.5 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  effectiveScope === 'mine'
                    ? 'bg-[var(--surface-active)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                自分が公開中 ({mySharedCircuits.length})
              </button>
            </div>
          ) : (
            <span className="text-[12px] font-mono-tabular text-[var(--text-muted)]">
              公開中の回路 {visibleItems.length}件
            </span>
          )}

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            aria-label="一覧を再読み込み"
            title="最新の公開回路を取得"
            className="h-7 w-7 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Sort Segmented Control */}
        <div
          role="group"
          aria-label="並び替え"
          className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-panel)] p-0.5"
        >
          {(
            [
              { id: 'recent' as const, label: '新着順' },
              { id: 'likes' as const, label: '人気順' },
              { id: 'forks' as const, label: 'コピー順' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              data-testid={`community-sort-${opt.id}`}
              onClick={() => setSortMode(opt.id)}
              aria-pressed={sortMode === opt.id}
              className={`h-7 px-2.5 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                sortMode === opt.id
                  ? 'bg-[var(--surface-active)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="p-4 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-[var(--danger-text)]">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="h-8 px-3 rounded-md bg-[var(--surface-elevated)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap cursor-pointer"
          >
            再試行
          </button>
        </div>
      )}

      {/* Loading Skeleton (exact 16:10 matte gallery geometry) */}
      {loading && visibleItems.length === 0 ? (
        <div
          data-testid="community-loading-grid"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-9 pt-1"
        >
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex flex-col animate-pulse">
              <div className="relative aspect-[16/10] w-full rounded-2xl bg-[#ECF0F6] dark:bg-[#141B29]">
                <div className="absolute inset-3.5 sm:inset-4 rounded-[10px] bg-white/75 dark:bg-[#222D40]/75" />
              </div>
              <div className="pt-2.5 px-0.5 space-y-2">
                <div className="h-4 w-2/3 rounded bg-[var(--surface-hover)]" />
                <div className="h-3 w-1/2 rounded bg-[var(--surface-hover)]" />
              </div>
            </div>
          ))}
        </div>
      ) : visibleItems.length === 0 ? (
        <div
          data-testid="community-empty-state"
          className="rounded-2xl border border-dashed border-[var(--border-subtle)] px-6 py-16 text-center space-y-2"
        >
          <Globe className="w-5 h-5 mx-auto text-[var(--text-muted)]" />
          <p className="text-[14px] font-medium text-[var(--text-primary)]">
            {searchQuery.trim()
              ? `「${searchQuery}」に一致する共有回路が見つかりませんでした`
              : effectiveScope === 'mine'
                ? '公開中の回路はまだありません'
                : 'まだ公開されている回路がありません'}
          </p>
          <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto leading-relaxed">
            {effectiveScope === 'mine'
              ? 'マイ回路を開いて右上の「共有」ボタンからリンクを発行すると、ここに一覧表示され更新や公開停止を管理できます。'
              : '作成した回路の右上「共有」ボタンから「みんなに公開」を選ぶと、このギャラリーに掲載されます。'}
          </p>
        </div>
      ) : (
        <div
          data-testid="community-circuits-grid"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-9 pt-1"
        >
          {visibleItems.map((record) => {
            const shareHref = getSharePath(record.id);
            const isLiked = likedShareIds.has(record.id);
            const isOwn = Boolean(cloudUser && record.ownerId === cloudUser.uid);
            const authorInitial = (record.authorName.trim() || 'U').charAt(0).toUpperCase();
            const relativeTime = formatRelativeEditedAt(record.updatedAt);
            const exactTime = formatExactTimestamp(record.updatedAt);
            const showCapsuleAlways = isLiked || record.likesCount > 0;

            return (
              <article
                key={record.id}
                data-home-interactive="true"
                data-testid={`community-card-${record.id}`}
                className="group relative flex flex-col"
              >
                {/* Canva-inspired recessed matte tray + elevated inner blueprint sheet */}
                <div className="relative aspect-[16/10] w-full rounded-2xl bg-[#ECF0F6] dark:bg-[#141B29] group-hover:bg-[#E4EAF3] dark:group-hover:bg-[#101622] dark:ring-1 dark:ring-inset dark:ring-white/[0.05] transition-colors duration-200">
                  <div className="absolute inset-3.5 sm:inset-4 rounded-[10px] overflow-hidden bg-white dark:bg-[#222D40] shadow-[0_2px_8px_rgba(15,23,42,0.06),0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.38)] ring-1 ring-slate-900/[0.05] dark:ring-white/[0.08] transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.02] group-hover:shadow-[0_8px_20px_rgba(15,23,42,0.10)] dark:group-hover:shadow-[0_10px_24px_rgba(0,0,0,0.48)] will-change-transform">
                    <CircuitThumbnail
                      circuit={{
                        id: record.id,
                        name: record.title,
                        nodes: record.nodes,
                        wires: record.wires,
                        groups: record.groups,
                        updatedAt: record.updatedAt,
                      }}
                      theme={theme}
                      width={360}
                      height={225}
                    />
                  </div>

                  {/* Floating top-right Canva quick-action capsule */}
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className={`absolute top-2.5 right-2.5 z-20 transition-all duration-150 ${
                      showCapsuleAlways
                        ? 'opacity-100'
                        : 'opacity-95 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100'
                    }`}
                  >
                    <div className="inline-flex items-center gap-0.5 p-0.5 rounded-xl bg-white/95 dark:bg-[#232F44]/95 backdrop-blur-sm shadow-[0_2px_8px_rgba(15,23,42,0.10)] dark:shadow-[0_4px_12px_rgba(0,0,0,0.42)] ring-1 ring-slate-900/[0.08] dark:ring-white/[0.12]">
                      <button
                        type="button"
                        data-testid={`community-like-${record.id}`}
                        onClick={() => onToggleLike(record)}
                        aria-pressed={isLiked}
                        aria-label={`いいね (${record.likesCount})`}
                        className={`h-7 px-2 rounded-[9px] text-[12px] font-medium font-mono-tabular flex items-center gap-1 transition-colors cursor-pointer ${
                          isLiked
                            ? 'text-rose-600 dark:text-rose-400 hover:bg-rose-500/10'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-current' : ''}`} />
                        <span>{record.likesCount}</span>
                      </button>

                      {isOwn && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              void handleCopyShareLink(record.id);
                            }}
                            title="共有URLをコピー"
                            aria-label="共有URLをコピー"
                            className="h-7 w-7 rounded-[9px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] flex items-center justify-center transition-colors cursor-pointer"
                          >
                            {copiedId === record.id ? (
                              <Check className="w-3.5 h-3.5 text-[var(--success-text)]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          {onManageShare && (
                            <button
                              type="button"
                              onClick={() => onManageShare(record)}
                              title="共有設定を管理"
                              aria-label="共有設定を管理"
                              className="h-7 w-7 rounded-[9px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Settings2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Clean full-width title + Canva-style author initial medallion & metadata */}
                <div className="pt-2.5 px-0.5 flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[14.5px] font-semibold tracking-[-0.015em] text-[var(--text-primary)] group-hover:text-[var(--brand-primary)] transition-colors truncate leading-snug min-w-0 flex-1">
                      <a
                        href={shareHref}
                        data-testid={`community-card-link-${record.id}`}
                        onClick={(e) => {
                          if (!isPlainLeftClick(e)) return;
                          e.preventDefault();
                          onOpenShared(record.id);
                        }}
                        className="text-inherit no-underline focus-visible:outline-none after:content-[''] after:absolute after:inset-0 after:z-0"
                      >
                        {record.title}
                      </a>
                    </h3>

                    <span
                      title={record.authorName}
                      aria-hidden="true"
                      className="inline-flex h-5 w-5 rounded-full bg-[var(--surface-active)] dark:bg-[#2D3B54] text-[10px] font-semibold text-[var(--text-secondary)] items-center justify-center shrink-0 ring-1 ring-slate-900/[0.06] dark:ring-white/[0.10]"
                    >
                      {authorInitial}
                    </span>
                  </div>

                  <div
                    className="flex items-center gap-1.5 text-[12px] text-[var(--text-muted)] truncate"
                    title={exactTime}
                  >
                    <span
                      className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-sky-500/90 text-white shrink-0"
                      aria-hidden="true"
                    >
                      <Globe className="w-2.5 h-2.5" strokeWidth={2.4} />
                    </span>
                    <span className="truncate">
                      <span className="text-[var(--text-secondary)]">{record.authorName}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{relativeTime}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono-tabular">{record.gateCount}部品</span>
                      {effectiveScope === 'mine' && record.visibility === 'unlisted' && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="text-[var(--text-secondary)]">リンク限定</span>
                        </>
                      )}
                    </span>
                  </div>

                  {record.description && (
                    <p className="text-[12px] text-[var(--text-secondary)] truncate">
                      {record.description}
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
