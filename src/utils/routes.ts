import { getChallengeBySlug } from './challenges';
import { isSampleCircuitId } from './storage';

export type AppRoute =
  | { kind: 'home' }
  | { kind: 'new' }
  | { kind: 'sample'; circuitId: string; slug: string }
  | { kind: 'project'; circuitId: string }
  | { kind: 'challenge'; challengeId: string; slug: string };

/**
 * Converts a built-in sample circuit ID (e.g. "sample_half_adder") to a clean URL slug ("half-adder").
 */
export function sampleIdToSlug(circuitId: string): string {
  const raw = circuitId.startsWith('sample_')
    ? circuitId.slice('sample_'.length)
    : circuitId;
  return raw.replace(/_/g, '-');
}

/**
 * Converts a sample URL slug (e.g. "half-adder") back to its internal circuit ID ("sample_half_adder").
 */
export function slugToSampleId(slug: string): string {
  const cleaned = slug.trim().replace(/^\/+|\/+$/g, '');
  if (cleaned.startsWith('sample_')) return cleaned;
  return `sample_${cleaned.replace(/-/g, '_')}`;
}

/**
 * Returns the canonical URL pathname for any circuit document.
 * - Built-in samples live under `/sample/<slug>`
 * - User projects live under `/project/<id>`
 */
export function getCircuitPath(circuitId: string): string {
  if (isSampleCircuitId(circuitId)) {
    return `/sample/${encodeURIComponent(sampleIdToSlug(circuitId))}`;
  }
  return `/project/${encodeURIComponent(circuitId)}`;
}

/**
 * Returns the canonical URL pathname for a challenge.
 */
export function getChallengePath(slug: string): string {
  return `/challenge/${encodeURIComponent(slug)}`;
}

export const HOME_PATH = '/';
export const NEW_CIRCUIT_PATH = '/new';

/**
 * Parses a URL pathname into a typed AppRoute.
 */
export function parseAppRoute(pathname: string): AppRoute {
  const normalized = pathname.replace(/\/+$/, '') || '/';

  if (normalized === '/' || normalized === '/home') {
    return { kind: 'home' };
  }

  if (normalized === '/new' || normalized === '/project/new') {
    return { kind: 'new' };
  }

  const challengeMatch = normalized.match(/^\/challenge\/([^/]+)$/);
  if (challengeMatch) {
    try {
      const slug = decodeURIComponent(challengeMatch[1]);
      const challenge = getChallengeBySlug(slug);
      if (challenge) {
        return {
          kind: 'challenge',
          challengeId: challenge.id,
          slug: challenge.slug,
        };
      }
      return { kind: 'home' };
    } catch {
      return { kind: 'home' };
    }
  }

  const sampleMatch = normalized.match(/^\/sample\/([^/]+)$/);
  if (sampleMatch) {
    try {
      const slug = decodeURIComponent(sampleMatch[1]);
      if (slug) {
        return {
          kind: 'sample',
          slug,
          circuitId: slugToSampleId(slug),
        };
      }
    } catch {
      return { kind: 'home' };
    }
  }

  const projectMatch = normalized.match(/^\/project\/([^/]+)$/);
  if (projectMatch) {
    try {
      const circuitId = decodeURIComponent(projectMatch[1]);
      if (circuitId) {
        return { kind: 'project', circuitId };
      }
    } catch {
      return { kind: 'home' };
    }
  }

  return { kind: 'home' };
}

/**
 * Returns true if a mouse click on an <a> element should be handled by client-side SPA routing
 * rather than letting the browser open a new tab/window or download.
 */
export function isPlainLeftClick(e: {
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  defaultPrevented: boolean;
}): boolean {
  return (
    !e.defaultPrevented &&
    e.button === 0 &&
    !e.metaKey &&
    !e.ctrlKey &&
    !e.shiftKey &&
    !e.altKey
  );
}
