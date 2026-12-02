import type { CircuitDocument, CustomBlockLibraryItem } from '../types/circuit';

/**
 * Computes a deterministic content fingerprint for a circuit document.
 * Intentionally excludes volatile metadata (`updatedAt`) so identical
 * circuit content is never re-uploaded to Firestore.
 */
export function computeCircuitFingerprint(doc: CircuitDocument): string {
  const normalized = {
    id: doc.id,
    name: (doc.name || '無題の回路').trim().slice(0, 80) || '無題の回路',
    nodes: doc.nodes.map((n) => ({
      id: n.id,
      type: n.type,
      x: n.x,
      y: n.y,
      value: n.value ?? 0,
      label: n.label ?? '',
      custom: n.custom ?? null,
    })),
    wires: doc.wires.map((w) => ({
      id: w.id,
      fromNodeId: w.fromNodeId,
      fromPortId: w.fromPortId,
      toNodeId: w.toNodeId,
      toPortId: w.toPortId,
    })),
    groups: (doc.groups ?? []).map((g) => ({
      id: g.id,
      title: g.title,
      memo: g.memo,
      x: g.x,
      y: g.y,
      width: g.width,
      height: g.height,
      color: g.color,
    })),
  };
  return JSON.stringify(normalized);
}

/**
 * Computes a deterministic content fingerprint for a custom IC library item.
 * Excludes volatile `updatedAt`.
 */
export function computeCustomBlockFingerprint(item: CustomBlockLibraryItem): string {
  const normalized = {
    id: item.id,
    title: (item.title || 'カスタムIC').trim().slice(0, 48) || 'カスタムIC',
    memo: (item.memo ?? item.block.memo ?? '').trim().slice(0, 300),
    block: item.block,
  };
  return JSON.stringify(normalized);
}

/**
 * Builds a lookup map of starter sample circuit IDs to their unmodified fingerprints.
 */
export function buildStarterFingerprintMap(
  starters: CircuitDocument[],
): Map<string, string> {
  const map = new Map<string, string>();
  for (const starter of starters) {
    map.set(starter.id, computeCircuitFingerprint(starter));
  }
  return map;
}

/**
 * Determines whether a circuit document actually needs to be written to Firestore.
 * Skips writes when:
 * 1. The content fingerprint matches what is already confirmed in Firestore.
 * 2. The circuit is an unmodified built-in starter sample that does not yet exist in Firestore.
 */
export function shouldUploadCircuit(
  doc: CircuitDocument,
  syncedFingerprints: ReadonlyMap<string, string>,
  starterFingerprints: ReadonlyMap<string, string>,
  knownCloudIds: ReadonlySet<string>,
): { upload: boolean; fingerprint: string } {
  const fingerprint = computeCircuitFingerprint(doc);
  if (syncedFingerprints.get(doc.id) === fingerprint) {
    return { upload: false, fingerprint };
  }
  const starterFp = starterFingerprints.get(doc.id);
  if (starterFp !== undefined && starterFp === fingerprint && !knownCloudIds.has(doc.id)) {
    return { upload: false, fingerprint };
  }
  return { upload: true, fingerprint };
}

/**
 * Filters candidate circuits down to only those with actual unsynced content changes.
 */
export function planCircuitUploads(
  candidates: CircuitDocument[],
  syncedFingerprints: ReadonlyMap<string, string>,
  starterFingerprints: ReadonlyMap<string, string>,
  knownCloudIds: ReadonlySet<string>,
): Array<{ doc: CircuitDocument; fingerprint: string }> {
  const result: Array<{ doc: CircuitDocument; fingerprint: string }> = [];
  for (const doc of candidates) {
    const decision = shouldUploadCircuit(
      doc,
      syncedFingerprints,
      starterFingerprints,
      knownCloudIds,
    );
    if (decision.upload) {
      result.push({ doc, fingerprint: decision.fingerprint });
    }
  }
  return result;
}

/**
 * Filters candidate custom blocks down to only those with actual unsynced content changes.
 */
export function planCustomBlockUploads(
  candidates: CustomBlockLibraryItem[],
  syncedFingerprints: ReadonlyMap<string, string>,
): Array<{ item: CustomBlockLibraryItem; fingerprint: string }> {
  const result: Array<{ item: CustomBlockLibraryItem; fingerprint: string }> = [];
  for (const item of candidates) {
    const fingerprint = computeCustomBlockFingerprint(item);
    if (syncedFingerprints.get(item.id) !== fingerprint) {
      result.push({ item, fingerprint });
    }
  }
  return result;
}
