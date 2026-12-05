import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applySettingsPreset,
  isDefaultSettings,
  matchSettingsPreset,
  resetToDefaultSettings,
  SETTINGS_PRESETS,
} from './settingsPresets';
import { DEFAULT_SETTINGS } from './storage';

test('SETTINGS_PRESETS round-trip cleanly through applySettingsPreset and matchSettingsPreset', () => {
  assert.equal(SETTINGS_PRESETS.length, 3);
  for (const preset of SETTINGS_PRESETS) {
    const applied = applySettingsPreset(preset.id);
    assert.deepEqual(applied, preset.settings);
    assert.equal(matchSettingsPreset(applied), preset.id);
    assert.notEqual(applied, preset.settings);
  }
});

test('matchSettingsPreset returns null for custom user combinations', () => {
  const custom = {
    ...DEFAULT_SETTINGS,
    wireStyle: 'straight' as const,
  };
  assert.equal(matchSettingsPreset(custom), null);
  assert.equal(isDefaultSettings(custom), false);
});

test('resetToDefaultSettings matches standard preset and DEFAULT_SETTINGS', () => {
  const reset = resetToDefaultSettings();
  assert.deepEqual(reset, DEFAULT_SETTINGS);
  assert.equal(isDefaultSettings(reset), true);
  assert.equal(matchSettingsPreset(reset), 'standard');
});
