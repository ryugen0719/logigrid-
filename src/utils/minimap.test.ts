import test from 'node:test';
import assert from 'node:assert/strict';
import type { CircuitGroup, CircuitNode } from '../types/circuit';
import {
  computeMinimapLayout,
  minimapPointToWorld,
  projectViewportToMinimap,
  worldToMinimap,
} from './minimap';

const SAMPLE_NODES: CircuitNode[] = [
  { id: 'in1', type: 'INPUT', x: 100, y: 100, value: 1 },
  { id: 'and1', type: 'AND', x: 340, y: 140 },
  { id: 'out1', type: 'OUTPUT', x: 580, y: 140 },
];

const SAMPLE_GROUPS: CircuitGroup[] = [
  { id: 'g1', title: '判定', memo: '', x: 80, y: 60, width: 640, height: 200, color: 'sky' },
];

test('computeMinimapLayout frames circuit content with stable bounds independent of viewport', () => {
  const layout = computeMinimapLayout(SAMPLE_NODES, SAMPLE_GROUPS, 216, 132);
  assert.equal(layout.contentBounds.minX, 80);
  assert.equal(layout.contentBounds.maxX, 720);
  assert.equal(layout.contentBounds.minY, 60);
  assert.equal(layout.contentBounds.maxY, 260);
  assert.ok(layout.bounds.minX < layout.contentBounds.minX);
  assert.ok(layout.bounds.maxX > layout.contentBounds.maxX);
  assert.ok(layout.scale > 0);

  // Round-trip world -> minimap -> world inside content bounds
  const mapped = worldToMinimap(340, 140, layout);
  const back = minimapPointToWorld(mapped.x, mapped.y, layout);
  assert.ok(Math.abs(back.x - 340) < 0.01);
  assert.ok(Math.abs(back.y - 140) < 0.01);
});

test('minimapPointToWorld clamps extreme drags to content bounds so infinite canvas never runs away', () => {
  const layout = computeMinimapLayout(SAMPLE_NODES, SAMPLE_GROUPS, 216, 132);
  const farLeft = minimapPointToWorld(-9999, -9999, layout);
  assert.equal(farLeft.x, layout.bounds.minX);
  assert.equal(farLeft.y, layout.bounds.minY);

  const farRight = minimapPointToWorld(9999, 9999, layout);
  assert.equal(farRight.x, layout.bounds.maxX);
  assert.equal(farRight.y, layout.bounds.maxY);
});

test('projectViewportToMinimap detects in-view vs off-screen camera on infinite canvas', () => {
  const layout = computeMinimapLayout(SAMPLE_NODES, SAMPLE_GROUPS, 216, 132);

  // Camera framing the circuit
  const inView = projectViewportToMinimap(
    { x: 100, y: 120, zoom: 1 },
    { width: 1200, height: 800 },
    layout,
  );
  assert.equal(inView.isOffScreen, false);
  assert.equal(inView.edgeIndicator, null);
  assert.ok(inView.clampedRect.width > 10);
  assert.ok(inView.clampedRect.height > 10);

  // Camera panned far to the right (+15000px in world space)
  const offScreen = projectViewportToMinimap(
    { x: -15000, y: 0, zoom: 1 },
    { width: 1200, height: 800 },
    layout,
  );
  assert.equal(offScreen.isOffScreen, true);
  assert.ok(offScreen.edgeIndicator !== null);
  assert.ok(offScreen.edgeIndicator.x >= 0 && offScreen.edgeIndicator.x <= 216);
  assert.ok(offScreen.edgeIndicator.y >= 0 && offScreen.edgeIndicator.y <= 132);
  // Camera is to the right of the circuit, so indicator should sit near the right edge
  assert.ok(offScreen.edgeIndicator.x > 180);
});

test('computeMinimapLayout handles extreme negative/positive infinite coordinates cleanly', () => {
  const farNodes: CircuitNode[] = [
    { id: 'far1', type: 'INPUT', x: -8000, y: -4000, value: 0 },
    { id: 'far2', type: 'OUTPUT', x: -7200, y: -3800 },
  ];
  const layout = computeMinimapLayout(farNodes, [], 216, 132);
  const p1 = worldToMinimap(-8000, -4000, layout);
  const p2 = worldToMinimap(-7200, -3800, layout);
  assert.ok(p1.x >= 0 && p1.x <= 216);
  assert.ok(p2.x > p1.x && p2.x <= 216);
});
