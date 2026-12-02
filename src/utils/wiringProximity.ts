export type PortHighlightLevel = 'source' | 'snap' | 'near' | 'none';

export interface PortProximityHighlight {
  level: PortHighlightLevel;
  /** Smooth 0..1 visual intensity (1 at snap/source, fading smoothly across proximity radius, 0 outside). */
  intensity: number;
}

/** World-space radius around the active wire tip within which compatible ports receive a subtle hint. */
export const PORT_PROXIMITY_RADIUS = 136;

/**
 * Computes restrained, proximity-based port highlighting while wiring.
 * Distant compatible ports return `{ level: 'none', intensity: 0 }` so the canvas stays calm.
 */
export function computePortHighlight(params: {
  isPendingSource: boolean;
  isValidCandidate: boolean;
  isHovered: boolean;
  portWorldPos: { x: number; y: number };
  wireTipWorld: { x: number; y: number } | null;
  proximityRadius?: number;
}): PortProximityHighlight {
  const {
    isPendingSource,
    isValidCandidate,
    isHovered,
    portWorldPos,
    wireTipWorld,
    proximityRadius = PORT_PROXIMITY_RADIUS,
  } = params;

  if (isPendingSource) {
    return { level: 'source', intensity: 1 };
  }

  if (!isValidCandidate) {
    return { level: 'none', intensity: 0 };
  }

  if (isHovered) {
    return { level: 'snap', intensity: 1 };
  }

  if (!wireTipWorld) {
    return { level: 'none', intensity: 0 };
  }

  const dist = Math.hypot(
    wireTipWorld.x - portWorldPos.x,
    wireTipWorld.y - portWorldPos.y,
  );

  if (dist > proximityRadius) {
    return { level: 'none', intensity: 0 };
  }

  // Smooth ease-out intensity: strongest right next to the wire tip, fading gently to 0 at radius edge
  const normalized = 1 - dist / proximityRadius;
  const intensity = Math.max(0.18, Math.min(1, normalized * normalized * 0.85 + 0.15));
  return { level: 'near', intensity };
}
