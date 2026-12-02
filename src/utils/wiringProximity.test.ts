import test from 'node:test';
import assert from 'node:assert/strict';
import { computePortHighlight, PORT_PROXIMITY_RADIUS } from './wiringProximity';

test('pending source port always returns source highlight', () => {
  const res = computePortHighlight({
    isPendingSource: true,
    isValidCandidate: false,
    isHovered: false,
    portWorldPos: { x: 100, y: 100 },
    wireTipWorld: { x: 900, y: 900 },
  });
  assert.equal(res.level, 'source');
  assert.equal(res.intensity, 1);
});

test('hovered compatible port returns snap highlight', () => {
  const res = computePortHighlight({
    isPendingSource: false,
    isValidCandidate: true,
    isHovered: true,
    portWorldPos: { x: 200, y: 120 },
    wireTipWorld: { x: 205, y: 122 },
  });
  assert.equal(res.level, 'snap');
  assert.equal(res.intensity, 1);
});

test('nearby compatible ports fade smoothly by distance and distant ports stay unhighlighted', () => {
  const close = computePortHighlight({
    isPendingSource: false,
    isValidCandidate: true,
    isHovered: false,
    portWorldPos: { x: 100, y: 100 },
    wireTipWorld: { x: 120, y: 100 }, // dist 20
  });
  const mid = computePortHighlight({
    isPendingSource: false,
    isValidCandidate: true,
    isHovered: false,
    portWorldPos: { x: 100, y: 100 },
    wireTipWorld: { x: 190, y: 100 }, // dist 90
  });
  const far = computePortHighlight({
    isPendingSource: false,
    isValidCandidate: true,
    isHovered: false,
    portWorldPos: { x: 100, y: 100 },
    wireTipWorld: { x: 100 + PORT_PROXIMITY_RADIUS + 40, y: 100 },
  });

  assert.equal(close.level, 'near');
  assert.equal(mid.level, 'near');
  assert.ok(close.intensity > mid.intensity);
  assert.ok(mid.intensity > 0);

  assert.equal(far.level, 'none');
  assert.equal(far.intensity, 0);
});

test('incompatible ports or null wire tip return none', () => {
  const incompatible = computePortHighlight({
    isPendingSource: false,
    isValidCandidate: false,
    isHovered: true,
    portWorldPos: { x: 100, y: 100 },
    wireTipWorld: { x: 100, y: 100 },
  });
  assert.equal(incompatible.level, 'none');
  assert.equal(incompatible.intensity, 0);

  const noTip = computePortHighlight({
    isPendingSource: false,
    isValidCandidate: true,
    isHovered: false,
    portWorldPos: { x: 100, y: 100 },
    wireTipWorld: null,
  });
  assert.equal(noTip.level, 'none');
  assert.equal(noTip.intensity, 0);
});
