import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyCircuitKind,
  formatExactTimestamp,
  formatRelativeEditedAt,
} from './relativeTime';

test('formatRelativeEditedAt formats seconds, minutes, hours, days, months, and years naturally in Japanese', () => {
  const now = new Date('2026-12-05T12:00:00Z').getTime();
  assert.equal(formatRelativeEditedAt(now - 20_000, now), 'たった今編集');
  assert.equal(formatRelativeEditedAt(now - 5 * 60_000, now), '5分前に編集');
  assert.equal(formatRelativeEditedAt(now - 3 * 3_600_000, now), '3時間前に編集');
  assert.equal(formatRelativeEditedAt(now - 26 * 3_600_000, now), '昨日編集');
  assert.equal(formatRelativeEditedAt(now - 9 * 86_400_000, now), '9日前に編集');
  assert.equal(formatRelativeEditedAt(now - 45 * 86_400_000, now), '1か月前に編集');
  assert.equal(formatRelativeEditedAt(now - 210 * 86_400_000, now), '7か月前に編集');
  assert.equal(formatRelativeEditedAt(now - 400 * 86_400_000, now), '1年前に編集');
  assert.equal(formatRelativeEditedAt(now + 10_000, now), 'たった今編集');
});

test('formatExactTimestamp formats valid timestamps cleanly and handles invalid values', () => {
  const ts = new Date(2026, 11, 5, 9, 7).getTime();
  assert.equal(formatExactTimestamp(ts), '2026/12/5 09:07');
  assert.equal(formatExactTimestamp(0), '');
});

test('classifyCircuitKind classifies sample, complex, sequential, and standard circuits', () => {
  assert.equal(classifyCircuitKind([{ type: 'AND' }], true), 'sample');
  assert.equal(
    classifyCircuitKind(
      Array.from({ length: 24 }, () => ({ type: 'AND' })),
      false,
    ),
    'complex',
  );
  assert.equal(classifyCircuitKind([{ type: 'CLOCK' }, { type: 'DFF' }], false), 'sequential');
  assert.equal(classifyCircuitKind([{ type: 'INPUT' }, { type: 'AND' }], false), 'standard');
});
