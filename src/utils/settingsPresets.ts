import type { AppSettings } from '../types/circuit';
import { DEFAULT_SETTINGS } from './storage';

export type SettingsPresetId = 'standard' | 'compact' | 'darkFocus';

export interface SettingsPreset {
  id: SettingsPresetId;
  label: string;
  description: string;
  settings: AppSettings;
}

export const SETTINGS_PRESETS: ReadonlyArray<SettingsPreset> = [
  {
    id: 'standard',
    label: '学習向け（標準）',
    description: '曲線・端子名・信号',
    settings: {
      ...DEFAULT_SETTINGS,
    },
  },
  {
    id: 'compact',
    label: '設計・省スペース',
    description: '直線・全体マップ',
    settings: {
      theme: 'light',
      wireStyle: 'straight',
      snapToGrid: true,
      animateSignals: false,
      showPortLabels: false,
      showMinimap: true,
    },
  },
  {
    id: 'darkFocus',
    label: 'ダーク集中',
    description: 'ダーク・信号・マップ',
    settings: {
      theme: 'dark',
      wireStyle: 'bezier',
      snapToGrid: true,
      animateSignals: true,
      showPortLabels: true,
      showMinimap: true,
    },
  },
];

function settingsEqual(a: AppSettings, b: AppSettings): boolean {
  return (
    a.theme === b.theme &&
    a.wireStyle === b.wireStyle &&
    a.snapToGrid === b.snapToGrid &&
    a.animateSignals === b.animateSignals &&
    a.showPortLabels === b.showPortLabels &&
    a.showMinimap === b.showMinimap
  );
}

/**
 * Returns the matching preset ID if all AppSettings fields match one of the curated presets,
 * or null if the user has customized settings manually.
 */
export function matchSettingsPreset(settings: AppSettings): SettingsPresetId | null {
  const found = SETTINGS_PRESETS.find((preset) =>
    settingsEqual(preset.settings, settings),
  );
  return found ? found.id : null;
}

/**
 * Returns a fresh copy of the AppSettings for the requested preset ID.
 */
export function applySettingsPreset(presetId: SettingsPresetId): AppSettings {
  const preset =
    SETTINGS_PRESETS.find((item) => item.id === presetId) ?? SETTINGS_PRESETS[0];
  return { ...preset.settings };
}

/**
 * Checks whether the current settings match LogiGrid's factory default settings.
 */
export function isDefaultSettings(settings: AppSettings): boolean {
  return settingsEqual(settings, DEFAULT_SETTINGS);
}

/**
 * Returns a fresh copy of LogiGrid's default AppSettings.
 */
export function resetToDefaultSettings(): AppSettings {
  return { ...DEFAULT_SETTINGS };
}
