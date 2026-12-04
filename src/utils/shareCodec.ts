import type { CircuitGroup, CircuitNode, CircuitWire } from '../types/circuit';
import { SHARE_LIMITS, type SharedCircuitRecord } from '../types/share';
import { sanitizeCircuitDocument } from './circuitOps';

interface CompactSharePayloadV1 {
  v: 1;
  t: string;
  d?: string;
  a?: string;
  n: CircuitNode[];
  w: CircuitWire[];
  g?: CircuitGroup[];
}

export type EncodeShareResult =
  | { ok: true; token: string; byteLength: number }
  | { ok: false; error: string };

export type DecodeShareResult =
  | { ok: true; record: SharedCircuitRecord }
  | { ok: false; error: string };

const SHARE_ID_ALPHABET =
  'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

/**
 * Generates an unguessable 11-character alphanumeric URL-safe share ID.
 * Always matches `^[a-zA-Z0-9_-]+$` for Firestore security rules.
 */
export function generateShareId(length = 11): string {
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let out = '';
  for (let i = 0; i < length; i++) {
    out += SHARE_ID_ALPHABET[bytes[i] % SHARE_ID_ALPHABET.length];
  }
  return out;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64url: string): Uint8Array {
  const cleaned = b64url.trim();
  if (!/^[A-Za-z0-9_-]+$/.test(cleaned)) {
    throw new Error('Invalid base64url characters');
  }
  const padLen = (4 - (cleaned.length % 4)) % 4;
  const padded = cleaned.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function deflateRawBytes(input: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const stream = new CompressionStream('deflate-raw');
    const writer = stream.writable.getWriter();
    const copy = new Uint8Array(input.byteLength);
    copy.set(input);
    const writePromise = writer.write(copy).then(() => writer.close());
    const reader = stream.readable.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        total += value.byteLength;
      }
    }
    await writePromise;
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.byteLength;
    }
    return merged;
  } catch {
    return null;
  }
}

async function inflateRawBytes(
  input: Uint8Array,
  maxBytes: number,
): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('DecompressionStream is not supported in this browser');
  }
  const stream = new DecompressionStream('deflate-raw');
  const writer = stream.writable.getWriter();
  const copy = new Uint8Array(input.byteLength);
  copy.set(input);
  const writePromise = writer
    .write(copy)
    .then(() => writer.close())
    .catch(() => {
      // Ignore abort/write error if reader aborted early due to size limit
    });
  const reader = stream.readable.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel();
          throw new Error('Decompressed payload exceeds safe size limit');
        }
        chunks.push(value);
      }
    }
  } finally {
    await writePromise;
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return merged;
}

export function clampShareText(value: string | undefined, maxLen: number): string {
  return (value ?? '').trim().slice(0, maxLen);
}

/**
 * Encodes a circuit snapshot into a self-contained URL-safe token (`z1.<deflate>` or `p1.<plain>`).
 */
export async function encodeCircuitToShareToken(input: {
  title: string;
  description?: string;
  authorName?: string;
  nodes: CircuitNode[];
  wires: CircuitWire[];
  groups?: CircuitGroup[];
}): Promise<EncodeShareResult> {
  const title = clampShareText(input.title, SHARE_LIMITS.MAX_TITLE) || '共有された回路';
  const description = clampShareText(input.description, SHARE_LIMITS.MAX_DESCRIPTION);
  const authorName = clampShareText(input.authorName, SHARE_LIMITS.MAX_AUTHOR);

  const payload: CompactSharePayloadV1 = {
    v: 1,
    t: title,
    n: input.nodes.slice(0, SHARE_LIMITS.MAX_NODES),
    w: input.wires.slice(0, SHARE_LIMITS.MAX_WIRES),
  };
  if (description) payload.d = description;
  if (authorName) payload.a = authorName;
  if (input.groups && input.groups.length > 0) {
    payload.g = input.groups.slice(0, SHARE_LIMITS.MAX_GROUPS);
  }

  try {
    const jsonBytes = new TextEncoder().encode(JSON.stringify(payload));
    const compressed = await deflateRawBytes(jsonBytes);
    const token =
      compressed && compressed.byteLength < jsonBytes.byteLength
        ? `z1.${bytesToBase64Url(compressed)}`
        : `p1.${bytesToBase64Url(jsonBytes)}`;

    if (token.length > SHARE_LIMITS.MAX_URL_TOKEN_LENGTH) {
      return {
        ok: false,
        error:
          '回路データが大きいためURL圧縮の上限を超えました。Googleログインすると短いクラウドURLで共有できます。',
      };
    }

    return { ok: true, token, byteLength: jsonBytes.byteLength };
  } catch {
    return {
      ok: false,
      error: '共有リンクの生成に失敗しました。',
    };
  }
}

/**
 * Decodes and validates a compressed guest share token back into a SharedCircuitRecord.
 */
export async function decodeShareTokenToCircuit(
  rawToken: string,
): Promise<DecodeShareResult> {
  const trimmed = rawToken.trim();
  if (!trimmed || trimmed.length > SHARE_LIMITS.MAX_URL_TOKEN_LENGTH * 2) {
    return {
      ok: false,
      error: '共有リンクのデータが空、またはサイズ上限を超えています。',
    };
  }

  let jsonText: string;
  try {
    if (trimmed.startsWith('z1.')) {
      const compressed = base64UrlToBytes(trimmed.slice(3));
      const inflated = await inflateRawBytes(
        compressed,
        SHARE_LIMITS.MAX_DECOMPRESSED_BYTES,
      );
      jsonText = new TextDecoder().decode(inflated);
    } else if (trimmed.startsWith('p1.')) {
      const plain = base64UrlToBytes(trimmed.slice(3));
      if (plain.byteLength > SHARE_LIMITS.MAX_DECOMPRESSED_BYTES) {
        return { ok: false, error: '共有データが大きすぎます。' };
      }
      jsonText = new TextDecoder().decode(plain);
    } else {
      return {
        ok: false,
        error: '未対応の共有リンク形式です。リンクが途中で切れていないか確認してください。',
      };
    }
  } catch {
    return {
      ok: false,
      error: '共有リンクを展開できませんでした。URLが途中で切れている可能性があります。',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: '共有回路のデータ形式が破損しています。' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: '共有回路のデータが不正です。' };
  }

  const obj = parsed as Partial<CompactSharePayloadV1>;
  if (obj.v !== 1 || !Array.isArray(obj.n) || !Array.isArray(obj.w)) {
    return { ok: false, error: '共有回路のバージョンまたは構造が不正です。' };
  }

  const title =
    typeof obj.t === 'string' && obj.t.trim()
      ? clampShareText(obj.t, SHARE_LIMITS.MAX_TITLE)
      : '共有された回路';
  const description =
    typeof obj.d === 'string'
      ? clampShareText(obj.d, SHARE_LIMITS.MAX_DESCRIPTION)
      : '';
  const authorName =
    typeof obj.a === 'string' && obj.a.trim()
      ? clampShareText(obj.a, SHARE_LIMITS.MAX_AUTHOR)
      : 'ゲスト';

  const sanitized = sanitizeCircuitDocument({
    id: 'url_shared_preview',
    name: title,
    nodes: obj.n,
    wires: obj.w,
    groups: obj.g,
    updatedAt: Date.now(),
  });

  if (!sanitized) {
    return { ok: false, error: '共有回路に含まれる部品データを読み込めませんでした。' };
  }

  const now = Date.now();
  return {
    ok: true,
    record: {
      id: 'url_shared',
      source: 'url',
      ownerId: null,
      sourceCircuitId: null,
      visibility: 'unlisted',
      title: sanitized.name,
      description,
      authorName,
      nodes: sanitized.nodes,
      wires: sanitized.wires,
      groups: sanitized.groups,
      gateCount: sanitized.nodes.length,
      wireCount: sanitized.wires.length,
      likesCount: 0,
      forkCount: 0,
      createdAt: now,
      updatedAt: now,
    },
  };
}

export function extractShareTokenFromHash(hash: string): string | null {
  if (!hash) return null;
  const cleaned = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!cleaned) return null;
  const params = new URLSearchParams(cleaned);
  const token = params.get('c');
  return token && token.trim() ? token.trim() : null;
}

export function buildCloudShareUrl(origin: string, shareId: string): string {
  const base = origin.replace(/\/+$/, '');
  return `${base}/share/${encodeURIComponent(shareId)}`;
}

export function buildGuestShareUrl(origin: string, token: string): string {
  const base = origin.replace(/\/+$/, '');
  return `${base}/share#c=${encodeURIComponent(token)}`;
}
