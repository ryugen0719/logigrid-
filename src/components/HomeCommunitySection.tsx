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

      {/* Loading Skeleton (exact 16:10 borderless gallery geometry) */}
      {loading && visibleItems.length === 0 ? (
        <div
          data-testid="community-loading-grid"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-9 pt-1"
        >
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex flex-col animate-pulse">
              <div className="aspect-[16/10] w-full rounded-xl bg-[var(--surface-panel)] ring-1 ring-inset ring-black/[0.05] dark:ring-white/[0.06]" />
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
          className="rounded-xl border border-dashed border-[var(--border-subtle)] px-6 py-16 text-center space-y-2"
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

            return (
              <article
                key={record.id}
                data-home-interactive="true"
                data-testid={`community-card-${record.id}`}
                className="group relative flex flex-col"
              >
                {/* Borderless 16:10 schematic gallery stage */}
                <div className="relative aspect-[16/10] w-full rounded-xl overflow-hidden bg-[var(--surface-panel)] dark:bg-[#192232] shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none after:pointer-events-none after:absolute after:inset-0 after:rounded-xl after:ring-1 after:ring-inset after:ring-slate-900/[0.08] dark:after:ring-white/[0.09] group-hover:after:ring-slate-900/[0.17] dark:group-hover:after:ring-white/[0.18] transition-all duration-150">
                  <div className="w-full h-full transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.018] will-change-transform">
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
                </div>

                {/* Borderless caption & quiet actions */}
                <div className="pt-2.5 px-0.5 flex flex-col gap-0.5">
                  <div className="flex items-center justify-between gap-2 min-h-[28px]">
                    <h3 className="text-[14px] font-medium tracking-[-0.01em] text-[var(--text-primary)] group-hover:text-[var(--brand-primary)] transition-colors truncate leading-snug min-w-0 flex-1">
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

                    <div className="relative z-10 flex items-center gap-0.5 shrink-0">
                      {isOwn && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleCopyShareLink(record.id);
                            }}
                            title="共有URLをコピー"
                            aria-label="共有URLをコピー"
                            className="h-7 w-7 rounded-md opacity-55 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] flex items-center justify-center transition-all cursor-pointer"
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
                              onClick={(e) => {
                                e.stopPropagation();
                                onManageShare(record);
                              }}
                              title="共有設定を管理"
                              aria-label="共有設定を管理"
                              className="h-7 w-7 rounded-md opacity-55 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] flex items-center justify-center transition-all cursor-pointer"
                            >
                              <Settings2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </>
                      )}

                      <button
                        type="button"
                        data-testid={`community-like-${record.id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleLike(record);
                        }}
                        aria-pressed={isLiked}
                        aria-label={`いいね (${record.likesCount})`}
                        className={`h-7 px-1.5 rounded-md text-[12px] font-medium font-mono-tabular flex items-center gap-1 transition-colors cursor-pointer ${
                          isLiked
                            ? 'text-rose-600 dark:text-rose-400 hover:bg-rose-500/10'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-current' : ''}`} />
                        <span>{record.likesCount}</span>
                      </button>
                    </div>
                  </div>

                  <div className="text-[12px] text-[var(--text-muted)] font-mono-tabular truncate">
                    <span className="font-sans text-[var(--text-secondary)]">
                      {record.authorName}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span>{record.gateCount}部品</span>
                    <span aria-hidden="true"> · </span>
                    <span>複製 {record.forkCount}</span>
                    {effectiveScope === 'mine' && record.visibility === 'unlisted' && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span className="font-sans text-[var(--text-secondary)]">
                          リンク限定
                        </span>
                      </>
                    )}
                  </div>

                  {record.description && (
                    <p className="text-[12px] text-[var(--text-secondary)] truncate pt-0.5">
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
