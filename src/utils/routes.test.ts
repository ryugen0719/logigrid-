import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getCircuitPath,
  HOME_PATH,
  isPlainLeftClick,
  NEW_CIRCUIT_PATH,
  parseAppRoute,
  sampleIdToSlug,
  slugToSampleId,
} from './routes';
import { createStarterCircuits } from './storage';

test('built-in sample circuits map cleanly to /sample/<slug> and round-trip accurately', () => {
  const starters = createStarterCircuits();
  assert.ok(starters.length > 0);
  for (const sample of starters) {
    const path = getCircuitPath(sample.id);
    assert.ok(path.startsWith('/sample/'), `Expected /sample/ path for ${sample.id}, got ${path}`);
    assert.ok(!path.includes('sample_'), `Slug should omit sample_ prefix: ${path}`);
    const parsed = parseAppRoute(path);
    assert.equal(parsed.kind, 'sample');
    if (parsed.kind === 'sample') {
      assert.equal(parsed.circuitId, sample.id);
      assert.equal(parsed.slug, sampleIdToSlug(sample.id));
    }
  }
  assert.equal(getCircuitPath('sample_half_adder'), '/sample/half-adder');
  assert.equal(slugToSampleId('4bit-counter'), 'sample_4bit_counter');
});

test('user projects map to /project/<id> separate from /sample/<slug>', () => {
  const id = 'circuit_m9ab12_1_x4k2';
  const path = getCircuitPath(id);
  assert.equal(path, `/project/${id}`);
  const parsed = parseAppRoute(path);
  assert.deepEqual(parsed, { kind: 'project', circuitId: id });
});

test('home, new, trailing slash, and unknown paths resolve deterministically', () => {
  assert.deepEqual(parseAppRoute(HOME_PATH), { kind: 'home' });
  assert.deepEqual(parseAppRoute('/'), { kind: 'home' });
  assert.deepEqual(parseAppRoute(NEW_CIRCUIT_PATH), { kind: 'new' });
  assert.deepEqual(parseAppRoute('/new/'), { kind: 'new' });
  assert.deepEqual(parseAppRoute('/project/new'), { kind: 'new' });
  assert.deepEqual(parseAppRoute('/sample/half-adder/'), {
    kind: 'sample',
    slug: 'half-adder',
    circuitId: 'sample_half_adder',
  });
  assert.deepEqual(parseAppRoute('/unknown/nested/path'), { kind: 'home' });
  assert.deepEqual(parseAppRoute('/share/AbC123xYz99'), {
    kind: 'share',
    shareId: 'AbC123xYz99',
  });
  assert.deepEqual(parseAppRoute('/s/AbC123xYz99/'), {
    kind: 'share',
    shareId: 'AbC123xYz99',
  });
  assert.deepEqual(parseAppRoute('/share', '#c=z1.abc123_def'), {
    kind: 'shareUrl',
    token: 'z1.abc123_def',
  });
  assert.deepEqual(parseAppRoute('/', '#c=p1.xyz'), {
    kind: 'shareUrl',
    token: 'p1.xyz',
  });
});

test('isPlainLeftClick allows modifier clicks and middle-clicks to open in new tabs natively', () => {
  assert.equal(
    isPlainLeftClick({
      button: 0,
      metaKey: false,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      defaultPrevented: false,
    }),
    true,
  );
  assert.equal(
    isPlainLeftClick({
      button: 1,
      metaKey: false,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      defaultPrevented: false,
    }),
    false,
  );
  assert.equal(
    isPlainLeftClick({
      button: 0,
      metaKey: true,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      defaultPrevented: false,
    }),
    false,
  );
  assert.equal(
    isPlainLeftClick({
      button: 0,
      metaKey: false,
      ctrlKey: true,
      shiftKey: false,
      altKey: false,
      defaultPrevented: false,
    }),
    false,
  );
});
