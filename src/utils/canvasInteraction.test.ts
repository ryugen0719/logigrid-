import assert from 'node:assert/strict';
import test from 'node:test';
import type { CircuitGroup, CircuitNode, CircuitWire } from '../types/circuit';
import {
  computeFocusViewportForBounds,
  computeSelectionWorldBounds,
  computeWheelViewportUpdate,
  getPortHitRadiusWorld,
  getZoomInteractionPolicy,
  OVERVIEW_GUARD_ZOOM,
} from './canvasInteraction';

test('getZoomInteractionPolicy enables overview guard below 35% and restores precision at 35%+', () => {
  const lowEdit = getZoomInteractionPolicy(0.15, { readOnly: false });
  assert.equal(lowEdit.isOverviewGuard, true);
  assert.equal(lowEdit.allowPortHit, false);
  assert.equal(lowEdit.showWireHandles, false);
  assert.equal(lowEdit.allowWireDoubleClickReroute, false);
  assert.equal(lowEdit.allowNodeToggleOnTap, false);
  assert.equal(lowEdit.allowCustomNodeDoubleClickOpen, false);
  assert.equal(lowEdit.showRerouteBranchHandle, false);
  assert.ok(lowEdit.nodeDragDeadzonePx >= 10);

  // Read-only viewer still allows tapping switches even when zoomed out
  const lowReadOnly = getZoomInteractionPolicy(0.15, { readOnly: true });
  assert.equal(lowReadOnly.isOverviewGuard, true);
  assert.equal(lowReadOnly.allowNodeToggleOnTap, true);

  // Active pending wire still allows port hits so tap-to-wire can finish cleanly
  const lowPending = getZoomInteractionPolicy(0.2, { hasPendingConnection: true });
  assert.equal(lowPending.allowPortHit, true);

  // Threshold boundary (35% and 100%)
  const atThreshold = getZoomInteractionPolicy(OVERVIEW_GUARD_ZOOM, { readOnly: false });
  assert.equal(atThreshold.isOverviewGuard, false);
  assert.equal(atThreshold.allowPortHit, true);
  assert.equal(atThreshold.showWireHandles, true);
  assert.equal(atThreshold.allowNodeToggleOnTap, true);
  assert.equal(atThreshold.nodeDragDeadzonePx, 6);
});

test('getPortHitRadiusWorld stays bounded so ports never swallow adjacent gate bodies', () => {
  const r100 = getPortHitRadiusWorld(1.0, 3);
  const r35 = getPortHitRadiusWorld(0.35, 3);
  const rDense = getPortHitRadiusWorld(0.5, 8);
  assert.ok(r100 >= 14 && r100 <= 20);
  assert.ok(r35 <= 20);
  assert.ok(rDense <= 12);
});

test('computeWheelViewportUpdate handles mouse zoom, trackpad pinch, and trackpad 2D pan cleanly', () => {
  const baseVp = { x: 100, y: 100, zoom: 0.5 };
  const pointer = { x: 400, y: 300 };

  // Plain vertical wheel zooms smoothly toward pointer and preserves world point under cursor
  const zoomedIn = computeWheelViewportUpdate(
    baseVp,
    { deltaX: 0, deltaY: -100, deltaMode: 0, ctrlKey: false, metaKey: false },
    pointer,
  );
  assert.ok(zoomedIn.zoom > baseVp.zoom && zoomedIn.zoom < 0.7);
  const worldBefore = (pointer.x - baseVp.x) / baseVp.zoom;
  const worldAfter = (pointer.x - zoomedIn.x) / zoomedIn.zoom;
  assert.ok(Math.abs(worldBefore - worldAfter) < 1e-6);

  // Trackpad 2D scroll (non-zero deltaX, no ctrlKey) pans without changing zoom
  const panned = computeWheelViewportUpdate(
    baseVp,
    { deltaX: 18, deltaY: -12, deltaMode: 0, ctrlKey: false, metaKey: false },
    pointer,
  );
  assert.equal(panned.zoom, baseVp.zoom);
  assert.equal(panned.x, baseVp.x - 18);
  assert.equal(panned.y, baseVp.y + 12);

  // Trackpad pinch (ctrlKey: true) zooms even if small deltaX accompanies it
  const pinched = computeWheelViewportUpdate(
    baseVp,
    { deltaX: 2, deltaY: -40, deltaMode: 0, ctrlKey: true, metaKey: false },
    pointer,
  );
  assert.ok(pinched.zoom > baseVp.zoom);

  // Extreme deltaY is clamped so sensitive trackpads never teleport 15% <-> 240%
  const clamped = computeWheelViewportUpdate(
    { x: 0, y: 0, zoom: 0.15 },
    { deltaX: 0, deltaY: -5000, deltaMode: 0, ctrlKey: false, metaKey: false },
    pointer,
  );
  assert.ok(clamped.zoom < 0.3);
});

test('computeSelectionWorldBounds and computeFocusViewportForBounds center selected elements cleanly', () => {
  const nodes: CircuitNode[] = [
    { id: 'n1', type: 'INPUT', x: 200, y: 100, value: 0 },
    { id: 'n2', type: 'AND', x: 500, y: 300 },
  ];
  const wires: CircuitWire[] = [
    { id: 'w1', fromNodeId: 'n1', fromPortId: 'out0', toNodeId: 'n2', toPortId: 'in0' },
  ];
  const groups: CircuitGroup[] = [
    { id: 'g1', title: 'ALU', memo: '', x: 40, y: 60, width: 320, height: 220, color: 'sky' },
  ];

  // Single node selection
  const singleBounds = computeSelectionWorldBounds(nodes, wires, groups, new Set(['n1']), new Set(), null);
  assert.ok(singleBounds);
  assert.equal(singleBounds.minX, 200);
  const singleVp = computeFocusViewportForBounds(singleBounds, { width: 1200, height: 800 });
  assert.ok(singleVp.zoom >= 0.85 && singleVp.zoom <= 1.05);

  // Wire selection includes both endpoint nodes
  const wireBounds = computeSelectionWorldBounds(nodes, wires, groups, new Set(), new Set(['w1']), null);
  assert.ok(wireBounds);
  assert.equal(wireBounds.minX, 200);
  assert.ok(wireBounds.maxX >= 600);

  // Group selection
  const groupBounds = computeSelectionWorldBounds(nodes, wires, groups, new Set(), new Set(), 'g1');
  assert.deepEqual(groupBounds, { minX: 40, minY: 60, maxX: 360, maxY: 280 });
});
