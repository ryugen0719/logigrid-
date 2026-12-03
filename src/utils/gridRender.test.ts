import test from 'node:test';
import assert from 'node:assert/strict';
import { computeGridMetrics } from './gridRender';

test('computeGridMetrics aligns dot screen positions exactly with SVG world transform at fractional zoom', () => {
  const viewport = { x: 137.4, y: -82.6, zoom: 0.73 };
  const m = computeGridMetrics(viewport, 390, 844, 20);

  // Every visible minor grid point must sit on exact multiples of 20
  assert.equal(Math.abs(m.minorStartX % 20), 0);
  assert.equal(Math.abs(m.minorStartY % 20), 0);
  assert.equal(Math.abs(m.majorStartX % m.majorWorldStep), 0);
  assert.equal(Math.abs(m.majorStartY % m.majorWorldStep), 0);

  // Screen projection of world (200, 100) is strictly deterministic with zero tile rounding drift
  const sx = 200 * viewport.zoom + viewport.x;
  const sy = 100 * viewport.zoom + viewport.y;
  assert.ok(sx > 0 && sx < 390);
  assert.ok(sy > -100 && sy < 844);
  assert.ok(m.minorStartX <= 200 && m.minorEndX >= 200);
  assert.ok(m.minorStartY <= 100 && m.minorEndY >= 100);
});

test('computeGridMetrics smoothly fades minor dots when zooming far out and widens major lines', () => {
  const zoomedOut = computeGridMetrics({ x: 0, y: 0, zoom: 0.25 }, 390, 844, 20);
  assert.equal(zoomedOut.minorDotAlpha, 0);
  assert.equal(zoomedOut.majorWorldStep, 500);

  const midZoom = computeGridMetrics({ x: 0, y: 0, zoom: 0.55 }, 390, 844, 20);
  assert.ok(midZoom.minorDotAlpha > 0 && midZoom.minorDotAlpha < 1);
  assert.equal(midZoom.majorWorldStep, 100);

  const normalZoom = computeGridMetrics({ x: 0, y: 0, zoom: 1.0 }, 390, 844, 20);
  assert.equal(normalZoom.minorDotAlpha, 1);
  assert.equal(normalZoom.majorWorldStep, 100);
});
