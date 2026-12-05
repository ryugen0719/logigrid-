/**
 * Human-friendly relative time formatting (Japanese) inspired by modern
 * design-tool galleries (Canva / Figma), plus exact tooltip formatting.
 */

export function formatRelativeEditedAt(ts: number, now: number = Date.now()): string {
  if (!Number.isFinite(ts) || ts <= 0) return '編集済み';
  const diffMs = Math.max(0, now - ts);
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return 'たった今編集';
  if (diffMin < 60) return `${diffMin}分前に編集`;

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}時間前に編集`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return '昨日編集';
  if (diffDays < 30) return `${diffDays}日前に編集`;

  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) return `${diffMonths}か月前に編集`;

  const diffYears = Math.floor(diffDays / 365);
  return `${Math.max(1, diffYears)}年前に編集`;
}

export function formatExactTimestamp(ts: number): string {
  if (!Number.isFinite(ts) || ts <= 0) return '';
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  const day = d.getDate();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}/${m}/${day} ${hh}:${mm}`;
}

export type CircuitBadgeKind = 'sample' | 'complex' | 'sequential' | 'standard';

export function classifyCircuitKind(
  nodes: ReadonlyArray<{ type: string }>,
  isSample: boolean,
): CircuitBadgeKind {
  if (isSample) return 'sample';
  if (nodes.length >= 20) return 'complex';
  if (
    nodes.some(
      (n) =>
        n.type === 'CLOCK' ||
        n.type === 'DFF' ||
        n.type === 'CUSTOM' ||
        n.type === 'HEX7SEG' ||
        n.type === 'LED_MATRIX',
    )
  ) {
    return 'sequential';
  }
  return 'standard';
}
