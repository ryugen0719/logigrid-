import test from 'node:test';
import assert from 'node:assert/strict';
import type { CircuitNode, CircuitWire } from '../types/circuit';
import { SHARE_LIMITS } from '../types/share';
import {
  buildCloudShareUrl,
  buildGuestShareUrl,
  decodeShareTokenToCircuit,
  encodeCircuitToShareToken,
  extractShareTokenFromHash,
  generateShareId,
} from './shareCodec';

const SAMPLE_NODES: CircuitNode[] = [
  { id: 'in_a', type: 'INPUT', x: 80, y: 120, label: 'A', value: 1 },
  { id: 'in_b', type: 'INPUT', x: 80, y: 200, label: 'B', value: 0 },
  { id: 'xor_1', type: 'XOR', x: 240, y: 140 },
  { id: 'out_s', type: 'OUTPUT', x: 420, y: 140, label: 'SUM' },
];

const SAMPLE_WIRES: CircuitWire[] = [
  { id: 'w1', fromNodeId: 'in_a', fromPortId: 'out0', toNodeId: 'xor_1', toPortId: 'in0' },
  { id: 'w2', fromNodeId: 'in_b', fromPortId: 'out0', toNodeId: 'xor_1', toPortId: 'in1' },
  { id: 'w3', fromNodeId: 'xor_1', fromPortId: 'out0', toNodeId: 'out_s', toPortId: 'in0' },
];

test('encodeCircuitToShareToken and decodeShareTokenToCircuit round-trip cleanly', async () => {
  const encoded = await encodeCircuitToShareToken({
    title: '半加算器プロトタイプ',
    description: 'AとBのXORを計算するテスト回路です。',
    authorName: 'Taro',
    nodes: SAMPLE_NODES,
    wires: SAMPLE_WIRES,
    groups: [
      {
        id: 'g1',
        title: '演算部',
        memo: 'XORゲート',
        x: 200,
        y: 100,
        width: 180,
        height: 120,
        color: 'sky',
      },
    ],
  });

  assert.equal(encoded.ok, true);
  if (!encoded.ok) return;
  assert.ok(encoded.token.startsWith('z1.') || encoded.token.startsWith('p1.'));

  const decoded = await decodeShareTokenToCircuit(encoded.token);
  assert.equal(decoded.ok, true);
  if (!decoded.ok) return;

  assert.equal(decoded.record.source, 'url');
  assert.equal(decoded.record.title, '半加算器プロトタイプ');
  assert.equal(decoded.record.description, 'AとBのXORを計算するテスト回路です。');
  assert.equal(decoded.record.authorName, 'Taro');
  assert.equal(decoded.record.nodes.length, SAMPLE_NODES.length);
  assert.equal(decoded.record.wires.length, SAMPLE_WIRES.length);
  assert.equal(decoded.record.groups?.length, 1);
  assert.equal(decoded.record.gateCount, SAMPLE_NODES.length);
  assert.equal(decoded.record.wireCount, SAMPLE_WIRES.length);
});

test('decodeShareTokenToCircuit clamps oversized fields and defaults missing author', async () => {
  const encoded = await encodeCircuitToShareToken({
    title: 'A'.repeat(120),
    description: 'D'.repeat(500),
    authorName: '',
    nodes: SAMPLE_NODES,
    wires: SAMPLE_WIRES,
  });

  assert.equal(encoded.ok, true);
  if (!encoded.ok) return;

  const decoded = await decodeShareTokenToCircuit(encoded.token);
  assert.equal(decoded.ok, true);
  if (!decoded.ok) return;

  assert.equal(decoded.record.title.length, SHARE_LIMITS.MAX_TITLE);
  assert.equal(decoded.record.description.length, SHARE_LIMITS.MAX_DESCRIPTION);
  assert.equal(decoded.record.authorName, 'ゲスト');
});

test('decodeShareTokenToCircuit rejects malformed, truncated, or unsupported tokens safely', async () => {
  const empty = await decodeShareTokenToCircuit('');
  assert.equal(empty.ok, false);

  const badPrefix = await decodeShareTokenToCircuit('v9.abc123');
  assert.equal(badPrefix.ok, false);

  const corruptCompressed = await decodeShareTokenToCircuit('z1.NotValidDeflatePayload123');
  assert.equal(corruptCompressed.ok, false);

  const invalidJson = await decodeShareTokenToCircuit(
    `p1.${btoa('not-json').replace(/=+$/, '')}`,
  );
  assert.equal(invalidJson.ok, false);
});

test('generateShareId produces valid Firestore-safe IDs and URL helpers format cleanly', () => {
  const ids = new Set<string>();
  for (let i = 0; i < 30; i++) {
    const id = generateShareId();
    assert.equal(id.length, 11);
    assert.match(id, /^[a-zA-Z0-9_-]+$/);
    ids.add(id);
  }
  assert.equal(ids.size, 30);

  assert.equal(
    buildCloudShareUrl('https://example.com/', 'abcDEF12345'),
    'https://example.com/share/abcDEF12345',
  );
  const guestUrl = buildGuestShareUrl('https://example.com', 'z1.hello_world');
  assert.equal(guestUrl, 'https://example.com/share#c=z1.hello_world');
  assert.equal(extractShareTokenFromHash('#c=z1.hello_world'), 'z1.hello_world');
  assert.equal(extractShareTokenFromHash(''), null);
});
