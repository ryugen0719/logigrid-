import type { CircuitGroup, CircuitNode, CircuitWire } from './circuit';

export type ShareVisibility = 'public' | 'unlisted';

export const SHARE_LIMITS = {
  MAX_TITLE: 80,
  MAX_DESCRIPTION: 400,
  MAX_AUTHOR: 40,
  MAX_NODES: 600,
  MAX_WIRES: 1500,
  MAX_GROUPS: 100,
  MAX_URL_TOKEN_LENGTH: 16000,
  MAX_DECOMPRESSED_BYTES: 512 * 1024,
} as const;

export interface SharedCircuitRecord {
  id: string;
  source: 'cloud' | 'url';
  ownerId: string | null;
  sourceCircuitId: string | null;
  visibility: ShareVisibility;
  title: string;
  description: string;
  authorName: string;
  nodes: CircuitNode[];
  wires: CircuitWire[];
  groups?: CircuitGroup[];
  gateCount: number;
  wireCount: number;
  likesCount: number;
  forkCount: number;
  createdAt: number;
  updatedAt: number;
}

export type ShareLinkMap = Record<string, string>;
