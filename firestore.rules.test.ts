import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Security TDD verification suite for LogiGrid Firestore rules & blueprint synchronicity.
 * Verifies the Eight Pillars and "Dirty Dozen" adversarial payloads statically against
 * firebase-blueprint.json and firestore.rules / DRAFT_firestore.rules.
 */

const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');
const rulesPath = fs.existsSync(path.resolve(process.cwd(), 'firestore.rules'))
  ? path.resolve(process.cwd(), 'firestore.rules')
  : path.resolve(process.cwd(), 'DRAFT_firestore.rules');

const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8'));
const rulesText = fs.readFileSync(rulesPath, 'utf8');

test('rules enforce default-deny catch-all and rules_version 2', () => {
  assert.match(rulesText, /rules_version\s*=\s*'2'/);
  assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('all blueprint collections have dedicated match blocks and no blanket reads', () => {
  const paths = Object.keys(blueprint.firestore ?? {});
  assert.ok(paths.includes('/users/{userId}'));
  assert.ok(paths.includes('/users/{userId}/circuits/{circuitId}'));
  assert.ok(paths.includes('/users/{userId}/customBlocks/{blockId}'));

  assert.match(rulesText, /match \/users\/\{userId\}/);
  assert.match(rulesText, /match \/circuits\/\{circuitId\}/);
  assert.match(rulesText, /match \/customBlocks\/\{blockId\}/);

  // Dirty Dozen #1 & #2: No blanket allow read/list for signed-in users
  assert.doesNotMatch(rulesText, /allow\s+(read|list|get)\s*:\s*if\s+isSignedIn\(\)\s*;/);
  assert.match(rulesText, /allow list:\s*if false;/);
});

test('Dirty Dozen #3-#12 guards exist in security rules and sync with blueprint limits', () => {
  // #3 Identity spoofing guard
  assert.match(rulesText, /data\.ownerId == request\.auth\.uid/);
  // #4 Path/ID poisoning guard
  assert.match(rulesText, /id\.matches\('\^\[a-zA-Z0-9_\\\\-\]\+\$'\)/);
  assert.match(rulesText, /data\.id == circuitId/);
  assert.match(rulesText, /data\.id == blockId/);
  // #5 Shadow/ghost fields rejected via hasOnly & affectedKeys().hasOnly
  assert.match(rulesText, /data\.keys\(\)\.hasOnly\(/);
  assert.match(rulesText, /affectedKeys\(\)\.hasOnly\(/);
  // #6 Email verified guard
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  // #7 Immutable field protection
  assert.match(rulesText, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);
  assert.match(rulesText, /incoming\(\)\.ownerId == existing\(\)\.ownerId/);
  // #8 Strict server timestamps
  assert.match(rulesText, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesText, /incoming\(\)\.updatedAt == request\.time/);
  // #9 Volumetric string bounds match blueprint maxLength
  const circuitNameMax = blueprint.entities.CloudCircuit.properties.name.maxLength;
  const blockTitleMax = blueprint.entities.CustomBlockLibraryItem.properties.title.maxLength;
  const blockMemoMax = blueprint.entities.CustomBlockLibraryItem.properties.memo.maxLength;
  assert.ok(rulesText.includes(`data.name.size() <= ${circuitNameMax}`));
  assert.ok(rulesText.includes(`data.title.size() <= ${blockTitleMax}`));
  assert.ok(rulesText.includes(`data.memo.size() <= ${blockMemoMax}`));
  // #10 Array size + element type guard
  assert.match(rulesText, /nodes\.size\(\) <= 600/);
  assert.match(rulesText, /nodes\[0\] is map/);
  assert.match(rulesText, /wires\.size\(\) <= 1500/);
  // #11 Update blocks call validation blueprints
  assert.match(rulesText, /allow update:[\s\S]*isValidUserWorkspace\(incoming\(\), userId\)/);
  assert.match(rulesText, /allow update:[\s\S]*isValidCloudCircuit\(incoming\(\), userId, circuitId\)/);
  assert.match(rulesText, /allow update:[\s\S]*isValidCustomBlockLibraryItem\(incoming\(\), userId, blockId\)/);
  // #12 Parent Master Gate existence check on subcollection writes
  assert.match(rulesText, /parentWorkspaceExists\(userId\)/);
});

test('SharedCircuit and SharedCircuitLike rules enforce blueprint bounds, unlisted protection, and atomic likes', () => {
  const paths = Object.keys(blueprint.firestore ?? {});
  assert.ok(paths.includes('/sharedCircuits/{shareId}'));
  assert.ok(paths.includes('/sharedCircuits/{shareId}/likes/{userId}'));

  assert.match(rulesText, /match \/sharedCircuits\/\{shareId\}/);
  assert.match(rulesText, /match \/likes\/\{userId\}/);

  // Unlisted circuits cannot be scraped via list
  assert.match(rulesText, /existing\(\)\.visibility == 'public'/);
  // Validation blueprint wraps updates
  assert.match(rulesText, /allow update:[\s\S]*isValidSharedCircuit\(incoming\(\), shareId\)/);
  // Blueprint maxLength sync
  const titleMax = blueprint.entities.SharedCircuit.properties.title.maxLength;
  const descMax = blueprint.entities.SharedCircuit.properties.description.maxLength;
  const authorMax = blueprint.entities.SharedCircuit.properties.authorName.maxLength;
  assert.ok(rulesText.includes(`data.title.size() <= ${titleMax}`));
  assert.ok(rulesText.includes(`data.description.size() <= ${descMax}`));
  assert.ok(rulesText.includes(`data.authorName.size() <= ${authorMax}`));

  // Atomic likesCount <-> likes/{uid}
  assert.match(rulesText, /existsAfter\(\/databases\/\$\(database\)\/documents\/sharedCircuits\/\$\(shareId\)\/likes\/\$\(request\.auth\.uid\)\)/);
  assert.match(rulesText, /getAfter\(\/databases\/\$\(database\)\/documents\/sharedCircuits\/\$\(shareId\)\)\.data\.likesCount/);
  // Initial counters forced to 0 on create
  assert.match(rulesText, /incoming\(\)\.likesCount == 0/);
  assert.match(rulesText, /incoming\(\)\.forkCount == 0/);
});

