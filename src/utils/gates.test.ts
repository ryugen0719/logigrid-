import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GATE_DEFINITIONS,
  GATE_ORDER,
  getGatesForPaletteTab,
} from './gates';

test('gate categories match exact io, basic, and advanced groupings', () => {
  const byCategory = (cat: 'io' | 'basic' | 'advanced') =>
    GATE_ORDER.filter((type) => GATE_DEFINITIONS[type].category === cat);

  assert.deepEqual(byCategory('io'), ['INPUT', 'OUTPUT', 'HEX7SEG']);
  assert.deepEqual(byCategory('basic'), [
    'AND',
    'OR',
    'NOT',
    'NAND',
    'NOR',
    'XOR',
    'XNOR',
  ]);
  assert.deepEqual(byCategory('advanced'), ['CLOCK', 'DFF', 'MUX2', 'ADDER']);
  assert.equal(GATE_DEFINITIONS.CUSTOM.category, 'advanced');
});

test('getGatesForPaletteTab separates beginner starter kit from advanced circuits cleanly', () => {
  const starter = getGatesForPaletteTab('starter');
  assert.deepEqual(starter, [
    'INPUT',
    'OUTPUT',
    'HEX7SEG',
    'AND',
    'OR',
    'NOT',
    'NAND',
    'NOR',
    'XOR',
    'XNOR',
  ]);
  assert.equal(starter.includes('DFF'), false);
  assert.equal(starter.includes('MUX2'), false);

  assert.deepEqual(getGatesForPaletteTab('io'), ['INPUT', 'OUTPUT', 'HEX7SEG']);
  assert.deepEqual(getGatesForPaletteTab('basic'), [
    'AND',
    'OR',
    'NOT',
    'NAND',
    'NOR',
    'XOR',
    'XNOR',
  ]);
  assert.deepEqual(getGatesForPaletteTab('advanced'), [
    'CLOCK',
    'DFF',
    'MUX2',
    'ADDER',
  ]);
  assert.equal(getGatesForPaletteTab('all').length, GATE_ORDER.length);
  assert.deepEqual(getGatesForPaletteTab('custom'), []);
});
