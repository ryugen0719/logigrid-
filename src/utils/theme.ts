import type { GateType, GroupColor, ThemeMode } from '../types/circuit';

export type GateVisualCategory =
  | 'input'
  | 'output'
  | 'logic'
  | 'processing'
  | 'memory'
  | 'control'
  | 'custom'
  | 'wiring';

export interface RoleCategoryMeta {
  id: GateVisualCategory;
  code: string;
  labelJa: string;
  hex: string;
  usesDarkInk: boolean;
}

/**
 * Single source of truth for LogiGrid's role-based color system.
 * Every block, palette indicator, inspector badge, and minimap node derives its role color here.
 */
export const ROLE_CATEGORY_META: Record<GateVisualCategory, RoleCategoryMeta> = {
  input: {
    id: 'input',
    code: 'INPUT',
    labelJa: '入力',
    hex: '#F2C94C',
    usesDarkInk: true,
  },
  output: {
    id: 'output',
    code: 'OUTPUT',
    labelJa: '出力',
    hex: '#35B878',
    usesDarkInk: false,
  },
  logic: {
    id: 'logic',
    code: 'LOGIC',
    labelJa: '論理演算',
    hex: '#F06445',
    usesDarkInk: false,
  },
  processing: {
    id: 'processing',
    code: 'PROCESSING',
    labelJa: '演算・処理',
    hex: '#3976D8',
    usesDarkInk: false,
  },
  memory: {
    id: 'memory',
    code: 'MEMORY',
    labelJa: '記憶',
    hex: '#9871E8',
    usesDarkInk: false,
  },
  control: {
    id: 'control',
    code: 'CONTROL',
    labelJa: '制御',
    hex: '#536DDB',
    usesDarkInk: false,
  },
  custom: {
    id: 'custom',
    code: 'CUSTOM',
    labelJa: 'オリジナル回路',
    hex: '#E45D91',
    usesDarkInk: false,
  },
  wiring: {
    id: 'wiring',
    code: 'WIRING',
    labelJa: '配線中継',
    hex: '#64748B',
    usesDarkInk: false,
  },
};

export interface CategoryColorToken {
  accent: string;
  capFill: string;
  tintBg: string;
  tintBorder: string;
  text: string;
  headerBg: string;
  headerDivider: string;
  headerText: string;
  minimapNode: string;
  blockFill: string;
  blockLipFill: string;
  blockBorder: string;
  blockText: string;
  blockSubText: string;
  blockPortLabel: string;
  blockDivider: string;
  blockBadgeBg: string;
  blockBadgeText: string;
  blockIconStroke: string;
  blockWindowFill: string;
  blockWindowStroke: string;
  blockSymbolIdle: string;
}

export function getGateVisualCategory(type: GateType): GateVisualCategory {
  if (type === 'INPUT') return 'input';
  if (type === 'OUTPUT' || type === 'HEX7SEG' || type === 'LEDMATRIX') return 'output';
  if (type === 'CLOCK') return 'control';
  if (type === 'DFF' || type === 'REG4' || type === 'ROM16') return 'memory';
  if (type === 'ADDER' || type === 'MUX2' || type === 'ALU4' || type === 'DEC24') {
    return 'processing';
  }
  if (type === 'CUSTOM') return 'custom';
  if (type === 'REROUTE') return 'wiring';
  return 'logic';
}

export function getRoleCategoryMeta(type: GateType): RoleCategoryMeta {
  return ROLE_CATEGORY_META[getGateVisualCategory(type)];
}

export interface CanvasThemePalette {
  canvasBg: string;
  gridDot: string;
  gridMajor: string;
  cardFill: string;
  cardFillIoHigh: string;
  cardFillIc: string;
  cardLipFill: string;
  cardLipHighFill: string;
  cardHeaderFill: string;
  cardHeaderDivider: string;
  cardRecessedFill: string;
  cardBorder: string;
  cardBorderIc: string;
  cardBorderHigh: string;
  cardBorderSelected: string;
  cardBorderOscillating: string;
  selectionRingFill: string;
  selectionRingStroke: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  signalHigh: string;
  signalHighText: string;
  signalOnBlock: string;
  signalHighGlow: string;
  signalHighPulse: string;
  signalHighStroke: string;
  wireLow: string;
  wireSelected: string;
  wirePreview: string;
  wirePeel: string;
  wirePeelText: string;
  wireHandleFill: string;
  portInFill: string;
  portOutFill: string;
  portStrokeIdle: string;
  portStrokeHigh: string;
  portProximityStroke: string;
  portProximityFill: string;
  portSnapStroke: string;
  portSnapFill: string;
  portLabelText: string;
  ledOffFill: string;
  ledOffStroke: string;
  segBgFill: string;
  segBgStroke: string;
  segOffFill: string;
  gateSymbolIdle: string;
  marqueeFill: string;
  marqueeStroke: string;
  groupMemoText: string;
  categoryColors: Record<GateVisualCategory, CategoryColorToken>;
  groupTokens: Record<
    GroupColor,
    { fill: string; headerFill: string; stroke: string; activeStroke: string; text: string }
  >;
  minimap: {
    bgClass: string;
    wireLow: string;
    wireHigh: string;
    nodeIdle: string;
    nodeIo: string;
    nodeHigh: string;
    nodeSelected: string;
    viewfinderFill: string;
    viewfinderStroke: string;
    viewfinderCorners: string;
    offscreenScrim: string;
    groupTints: Record<GroupColor, { fill: string; stroke: string }>;
  };
  inputSwitch: {
    trackOff: string;
    trackOffStroke: string;
    trackOn: string;
    trackOnStroke: string;
    knobOff: string;
    knobOn: string;
  };
  tooltip: {
    surfaceColor: string;
    inkColor: string;
  };
}

export const CANVAS_THEMES: Record<ThemeMode, CanvasThemePalette> = {
  light: {
    canvasBg: '#F8F9FC',
    gridDot: 'rgba(37, 48, 71, 0.14)',
    gridMajor: 'rgba(37, 48, 71, 0.04)',
    cardFill: '#FFFFFF',
    cardFillIoHigh: '#FFF9E6',
    cardFillIc: '#FFFFFF',
    cardLipFill: '#CBD5E1',
    cardLipHighFill: '#D97706',
    cardHeaderFill: '#F3F5FA',
    cardHeaderDivider: '#DCE2EC',
    cardRecessedFill: '#F3F5FA',
    cardBorder: '#DCE2EC',
    cardBorderIc: '#CBD4E3',
    cardBorderHigh: '#F59E0B',
    cardBorderSelected: '#2563EB',
    cardBorderOscillating: '#DC2626',
    selectionRingFill: 'rgba(37, 99, 235, 0.07)',
    selectionRingStroke: '#2563EB',
    textPrimary: '#253047',
    textSecondary: '#748096',
    textMuted: '#8B96AB',
    // Wire & Signal HIGH: Vivid amber-orange, decoupled from #F06445 LOGIC and #F2C94C INPUT
    signalHigh: '#F97316',
    signalHighText: '#C2410C',
    signalOnBlock: '#FEF08A',
    signalHighGlow: 'rgba(249, 115, 22, 0.24)',
    signalHighPulse: '#FFEDD5',
    signalHighStroke: '#EA580C',
    wireLow: '#94A3B8',
    wireSelected: '#2563EB',
    wirePreview: '#2563EB',
    wirePeel: '#DC2626',
    wirePeelText: '#DC2626',
    wireHandleFill: '#FFFFFF',
    portInFill: '#FFFFFF',
    portOutFill: '#E2E8F0',
    portStrokeIdle: '#475569',
    portStrokeHigh: '#C2410C',
    portProximityStroke: '#2563EB',
    portProximityFill: 'rgba(37, 99, 235, 0.14)',
    portSnapStroke: '#1D4ED8',
    portSnapFill: 'rgba(37, 99, 235, 0.24)',
    portLabelText: '#748096',
    ledOffFill: 'rgba(18, 42, 31, 0.28)',
    ledOffStroke: 'rgba(255, 255, 255, 0.7)',
    segBgFill: '#172030',
    segBgStroke: 'rgba(255, 255, 255, 0.35)',
    segOffFill: '#2C3A52',
    gateSymbolIdle: '#253047',
    marqueeFill: 'rgba(37, 99, 235, 0.08)',
    marqueeStroke: '#2563EB',
    groupMemoText: 'rgba(37, 48, 71, 0.85)',
    categoryColors: {
      input: {
        accent: '#F2C94C',
        capFill: '#F2C94C',
        tintBg: 'rgba(242, 201, 76, 0.18)',
        tintBorder: 'rgba(214, 168, 30, 0.45)',
        text: '#8A6400',
        headerBg: '#FEF7DB',
        headerDivider: '#F5DF96',
        headerText: '#785600',
        minimapNode: '#E0B42D',
        blockFill: '#F2C94C',
        blockLipFill: '#C99F22',
        blockBorder: '#C99F22',
        blockText: '#253047',
        blockSubText: 'rgba(37, 48, 71, 0.78)',
        blockPortLabel: '#253047',
        blockDivider: 'rgba(37, 48, 71, 0.16)',
        blockBadgeBg: 'rgba(37, 48, 71, 0.13)',
        blockBadgeText: '#253047',
        blockIconStroke: '#253047',
        blockWindowFill: '#FFFDF5',
        blockWindowStroke: 'rgba(138, 100, 0, 0.28)',
        blockSymbolIdle: '#785600',
      },
      output: {
        accent: '#35B878',
        capFill: '#35B878',
        tintBg: 'rgba(53, 184, 120, 0.12)',
        tintBorder: 'rgba(53, 184, 120, 0.38)',
        text: '#1D7A4D',
        headerBg: '#E6F8EE',
        headerDivider: '#BCEAD2',
        headerText: '#196B43',
        minimapNode: '#35B878',
        blockFill: '#35B878',
        blockLipFill: '#248D5A',
        blockBorder: '#26945E',
        blockText: '#FFFFFF',
        blockSubText: 'rgba(255, 255, 255, 0.90)',
        blockPortLabel: 'rgba(255, 255, 255, 0.96)',
        blockDivider: 'rgba(255, 255, 255, 0.24)',
        blockBadgeBg: 'rgba(15, 58, 37, 0.26)',
        blockBadgeText: '#FFFFFF',
        blockIconStroke: '#FFFFFF',
        blockWindowFill: '#FFFFFF',
        blockWindowStroke: 'rgba(36, 141, 90, 0.3)',
        blockSymbolIdle: '#1D7A4D',
      },
      logic: {
        accent: '#F06445',
        capFill: '#F06445',
        tintBg: 'rgba(240, 100, 69, 0.11)',
        tintBorder: 'rgba(240, 100, 69, 0.36)',
        text: '#C23D21',
        headerBg: '#FEECE8',
        headerDivider: '#FBCFC5',
        headerText: '#B5381D',
        minimapNode: '#F06445',
        blockFill: '#F06445',
        blockLipFill: '#C5462A',
        blockBorder: '#CE4A2D',
        blockText: '#FFFFFF',
        blockSubText: 'rgba(255, 255, 255, 0.90)',
        blockPortLabel: 'rgba(255, 255, 255, 0.96)',
        blockDivider: 'rgba(255, 255, 255, 0.24)',
        blockBadgeBg: 'rgba(110, 26, 9, 0.24)',
        blockBadgeText: '#FFFFFF',
        blockIconStroke: '#FFFFFF',
        blockWindowFill: '#FFFFFF',
        blockWindowStroke: 'rgba(197, 70, 42, 0.28)',
        blockSymbolIdle: '#C23D21',
      },
      processing: {
        accent: '#3976D8',
        capFill: '#3976D8',
        tintBg: 'rgba(57, 118, 216, 0.11)',
        tintBorder: 'rgba(57, 118, 216, 0.35)',
        text: '#2455A6',
        headerBg: '#EAF1FC',
        headerDivider: '#C8DBF8',
        headerText: '#1F4B94',
        minimapNode: '#3976D8',
        blockFill: '#3976D8',
        blockLipFill: '#2756A6',
        blockBorder: '#2A5BB0',
        blockText: '#FFFFFF',
        blockSubText: 'rgba(255, 255, 255, 0.90)',
        blockPortLabel: 'rgba(255, 255, 255, 0.96)',
        blockDivider: 'rgba(255, 255, 255, 0.22)',
        blockBadgeBg: 'rgba(16, 42, 92, 0.26)',
        blockBadgeText: '#FFFFFF',
        blockIconStroke: '#FFFFFF',
        blockWindowFill: '#FFFFFF',
        blockWindowStroke: 'rgba(39, 86, 166, 0.28)',
        blockSymbolIdle: '#2455A6',
      },
      memory: {
        accent: '#9871E8',
        capFill: '#9871E8',
        tintBg: 'rgba(152, 113, 232, 0.12)',
        tintBorder: 'rgba(152, 113, 232, 0.38)',
        text: '#6A44BA',
        headerBg: '#F2ECFD',
        headerDivider: '#DDD0F9',
        headerText: '#5F3BA8',
        minimapNode: '#9871E8',
        blockFill: '#9871E8',
        blockLipFill: '#744EC4',
        blockBorder: '#7C55CE',
        blockText: '#FFFFFF',
        blockSubText: 'rgba(255, 255, 255, 0.90)',
        blockPortLabel: 'rgba(255, 255, 255, 0.96)',
        blockDivider: 'rgba(255, 255, 255, 0.24)',
        blockBadgeBg: 'rgba(54, 24, 117, 0.26)',
        blockBadgeText: '#FFFFFF',
        blockIconStroke: '#FFFFFF',
        blockWindowFill: '#FFFFFF',
        blockWindowStroke: 'rgba(116, 78, 196, 0.28)',
        blockSymbolIdle: '#6A44BA',
      },
      control: {
        accent: '#536DDB',
        capFill: '#536DDB',
        tintBg: 'rgba(83, 109, 219, 0.11)',
        tintBorder: 'rgba(83, 109, 219, 0.36)',
        text: '#394FB3',
        headerBg: '#ECEFFD',
        headerDivider: '#CFD8FA',
        headerText: '#3246A1',
        minimapNode: '#536DDB',
        blockFill: '#536DDB',
        blockLipFill: '#3B52B5',
        blockBorder: '#4057BD',
        blockText: '#FFFFFF',
        blockSubText: 'rgba(255, 255, 255, 0.90)',
        blockPortLabel: 'rgba(255, 255, 255, 0.96)',
        blockDivider: 'rgba(255, 255, 255, 0.24)',
        blockBadgeBg: 'rgba(28, 42, 107, 0.28)',
        blockBadgeText: '#FFFFFF',
        blockIconStroke: '#FFFFFF',
        blockWindowFill: '#FFFFFF',
        blockWindowStroke: 'rgba(59, 82, 181, 0.28)',
        blockSymbolIdle: '#394FB3',
      },
      custom: {
        accent: '#E45D91',
        capFill: '#E45D91',
        tintBg: 'rgba(228, 93, 145, 0.12)',
        tintBorder: 'rgba(228, 93, 145, 0.38)',
        text: '#B33266',
        headerBg: '#FDEBF2',
        headerDivider: '#F8CEE0',
        headerText: '#A32B5B',
        minimapNode: '#E45D91',
        blockFill: '#E45D91',
        blockLipFill: '#BA3D6F',
        blockBorder: '#C44276',
        blockText: '#FFFFFF',
        blockSubText: 'rgba(255, 255, 255, 0.90)',
        blockPortLabel: 'rgba(255, 255, 255, 0.96)',
        blockDivider: 'rgba(255, 255, 255, 0.24)',
        blockBadgeBg: 'rgba(112, 22, 59, 0.26)',
        blockBadgeText: '#FFFFFF',
        blockIconStroke: '#FFFFFF',
        blockWindowFill: '#FFFFFF',
        blockWindowStroke: 'rgba(186, 61, 111, 0.28)',
        blockSymbolIdle: '#B33266',
      },
      wiring: {
        accent: '#64748B',
        capFill: '#64748B',
        tintBg: 'rgba(100, 116, 139, 0.11)',
        tintBorder: 'rgba(100, 116, 139, 0.32)',
        text: '#475569',
        headerBg: '#F1F4F9',
        headerDivider: '#DCE2EC',
        headerText: '#475569',
        minimapNode: '#64748B',
        blockFill: '#64748B',
        blockLipFill: '#475569',
        blockBorder: '#475569',
        blockText: '#FFFFFF',
        blockSubText: 'rgba(255, 255, 255, 0.88)',
        blockPortLabel: 'rgba(255, 255, 255, 0.95)',
        blockDivider: 'rgba(255, 255, 255, 0.22)',
        blockBadgeBg: 'rgba(30, 41, 59, 0.26)',
        blockBadgeText: '#FFFFFF',
        blockIconStroke: '#FFFFFF',
        blockWindowFill: '#FFFFFF',
        blockWindowStroke: 'rgba(71, 85, 105, 0.28)',
        blockSymbolIdle: '#475569',
      },
    },
    groupTokens: {
      sky: {
        fill: 'rgba(57, 118, 216, 0.045)',
        headerFill: 'rgba(57, 118, 216, 0.11)',
        stroke: 'rgba(57, 118, 216, 0.32)',
        activeStroke: '#3976D8',
        text: '#2455A6',
      },
      emerald: {
        fill: 'rgba(53, 184, 120, 0.05)',
        headerFill: 'rgba(53, 184, 120, 0.12)',
        stroke: 'rgba(53, 184, 120, 0.34)',
        activeStroke: '#35B878',
        text: '#1D7A4D',
      },
      amber: {
        fill: 'rgba(242, 201, 76, 0.08)',
        headerFill: 'rgba(242, 201, 76, 0.18)',
        stroke: 'rgba(201, 159, 34, 0.42)',
        activeStroke: '#C99F22',
        text: '#8A6400',
      },
      violet: {
        fill: 'rgba(152, 113, 232, 0.055)',
        headerFill: 'rgba(152, 113, 232, 0.12)',
        stroke: 'rgba(152, 113, 232, 0.34)',
        activeStroke: '#9871E8',
        text: '#6A44BA',
      },
    },
    minimap: {
      bgClass: 'bg-[#FFFFFF] hover:bg-[#FFFFFF] border border-[#DCE2EC]',
      wireLow: '#94A3B8',
      wireHigh: '#F97316',
      nodeIdle: '#F06445',
      nodeIo: '#F2C94C',
      nodeHigh: '#F97316',
      nodeSelected: '#2563EB',
      viewfinderFill: 'rgba(37, 99, 235, 0.08)',
      viewfinderStroke: 'rgba(37, 99, 235, 0.50)',
      viewfinderCorners: '#2563EB',
      offscreenScrim: 'bg-white/65',
      groupTints: {
        sky: { fill: 'rgba(57, 118, 216, 0.10)', stroke: 'rgba(57, 118, 216, 0.38)' },
        emerald: { fill: 'rgba(53, 184, 120, 0.10)', stroke: 'rgba(53, 184, 120, 0.38)' },
        amber: { fill: 'rgba(242, 201, 76, 0.14)', stroke: 'rgba(201, 159, 34, 0.42)' },
        violet: { fill: 'rgba(152, 113, 232, 0.10)', stroke: 'rgba(152, 113, 232, 0.38)' },
      },
    },
    inputSwitch: {
      trackOff: 'rgba(37, 48, 71, 0.22)',
      trackOffStroke: 'rgba(37, 48, 71, 0.52)',
      trackOn: '#253047',
      trackOnStroke: '#1B2336',
      knobOff: '#FFFFFF',
      knobOn: '#F2C94C',
    },
    tooltip: {
      surfaceColor: '#253047',
      inkColor: '#F3F5FA',
    },
  },
  dark: {
    canvasBg: '#202A3B',
    gridDot: 'rgba(243, 245, 250, 0.16)',
    gridMajor: 'rgba(243, 245, 250, 0.045)',
    cardFill: '#283448',
    cardFillIoHigh: '#342C1E',
    cardFillIc: '#283448',
    cardLipFill: '#171D2B',
    cardLipHighFill: '#C2410C',
    cardHeaderFill: '#303E55',
    cardHeaderDivider: '#39465A',
    cardRecessedFill: '#171D2B',
    cardBorder: '#39465A',
    cardBorderIc: '#475770',
    cardBorderHigh: '#FB923C',
    cardBorderSelected: '#60A5FA',
    cardBorderOscillating: '#F87171',
    selectionRingFill: 'rgba(96, 165, 250, 0.11)',
    selectionRingStroke: '#60A5FA',
    textPrimary: '#F3F5FA',
    textSecondary: '#A6B2C5',
    textMuted: '#8391A7',
    // Wire & Signal HIGH: Vivid luminous orange clearly separated from slate dark canvas
    signalHigh: '#FB923C',
    signalHighText: '#FDBA74',
    signalOnBlock: '#FEF08A',
    signalHighGlow: 'rgba(251, 146, 60, 0.25)',
    signalHighPulse: '#FFF7ED',
    signalHighStroke: '#FDBA74',
    wireLow: '#73829B',
    wireSelected: '#60A5FA',
    wirePreview: '#60A5FA',
    wirePeel: '#F87171',
    wirePeelText: '#FCA5A5',
    wireHandleFill: '#283448',
    portInFill: '#202A3B',
    portOutFill: '#3D4C64',
    portStrokeIdle: '#A6B2C5',
    portStrokeHigh: '#FED7AA',
    portProximityStroke: '#93C5FD',
    portProximityFill: 'rgba(147, 197, 253, 0.16)',
    portSnapStroke: '#60A5FA',
    portSnapFill: 'rgba(96, 165, 250, 0.28)',
    portLabelText: '#A6B2C5',
    ledOffFill: 'rgba(15, 36, 26, 0.42)',
    ledOffStroke: 'rgba(255, 255, 255, 0.65)',
    segBgFill: '#131A26',
    segBgStroke: 'rgba(255, 255, 255, 0.30)',
    segOffFill: '#273347',
    gateSymbolIdle: '#F3F5FA',
    marqueeFill: 'rgba(96, 165, 250, 0.12)',
    marqueeStroke: '#60A5FA',
    groupMemoText: 'rgba(243, 245, 250, 0.85)',
    categoryColors: {
      input: {
        accent: '#F2C94C',
        capFill: '#F2C94C',
        tintBg: 'rgba(242, 201, 76, 0.16)',
        tintBorder: 'rgba(242, 201, 76, 0.42)',
        text: '#F7DA78',
        headerBg: '#3A3422',
        headerDivider: '#4F462A',
        headerText: '#F7DA78',
        minimapNode: '#F2C94C',
        blockFill: '#E6BD42',
        blockLipFill: '#B38E1F',
        blockBorder: '#F2C94C',
        blockText: '#1D2536',
        blockSubText: 'rgba(29, 37, 54, 0.78)',
        blockPortLabel: '#1D2536',
        blockDivider: 'rgba(29, 37, 54, 0.18)',
        blockBadgeBg: 'rgba(29, 37, 54, 0.15)',
        blockBadgeText: '#1D2536',
        blockIconStroke: '#1D2536',
        blockWindowFill: '#2A261B',
        blockWindowStroke: 'rgba(242, 201, 76, 0.36)',
        blockSymbolIdle: '#F7DA78',
      },
      output: {
        accent: '#35B878',
        capFill: '#35B878',
        tintBg: 'rgba(53, 184, 120, 0.16)',
        tintBorder: 'rgba(53, 184, 120, 0.42)',
        text: '#6EE0A8',
        headerBg: '#1C382E',
        headerDivider: '#264E40',
        headerText: '#6EE0A8',
        minimapNode: '#35B878',
        blockFill: '#2DA66B',
        blockLipFill: '#1D7449',
        blockBorder: '#45C989',
        blockText: '#FFFFFF',
        blockSubText: 'rgba(255, 255, 255, 0.88)',
        blockPortLabel: '#F3F5FA',
        blockDivider: 'rgba(255, 255, 255, 0.22)',
        blockBadgeBg: 'rgba(13, 46, 30, 0.34)',
        blockBadgeText: '#FFFFFF',
        blockIconStroke: '#FFFFFF',
        blockWindowFill: '#152922',
        blockWindowStroke: 'rgba(53, 184, 120, 0.36)',
        blockSymbolIdle: '#6EE0A8',
      },
      logic: {
        accent: '#F06445',
        capFill: '#F06445',
        tintBg: 'rgba(240, 100, 69, 0.16)',
        tintBorder: 'rgba(240, 100, 69, 0.42)',
        text: '#FA9780',
        headerBg: '#3D2424',
        headerDivider: '#57312E',
        headerText: '#FBB09F',
        minimapNode: '#F06445',
        blockFill: '#DF593B',
        blockLipFill: '#A33720',
        blockBorder: '#F57A5E',
        blockText: '#FFFFFF',
        blockSubText: 'rgba(255, 255, 255, 0.88)',
        blockPortLabel: '#F3F5FA',
        blockDivider: 'rgba(255, 255, 255, 0.22)',
        blockBadgeBg: 'rgba(92, 22, 10, 0.34)',
        blockBadgeText: '#FFFFFF',
        blockIconStroke: '#FFFFFF',
        blockWindowFill: '#291918',
        blockWindowStroke: 'rgba(240, 100, 69, 0.38)',
        blockSymbolIdle: '#FA9780',
      },
      processing: {
        accent: '#3976D8',
        capFill: '#3976D8',
        tintBg: 'rgba(57, 118, 216, 0.16)',
        tintBorder: 'rgba(57, 118, 216, 0.42)',
        text: '#88B4FA',
        headerBg: '#1E2F4D',
        headerDivider: '#2B426B',
        headerText: '#A8C9FC',
        minimapNode: '#3976D8',
        blockFill: '#336CC9',
        blockLipFill: '#20498F',
        blockBorder: '#5790EA',
        blockText: '#FFFFFF',
        blockSubText: 'rgba(255, 255, 255, 0.88)',
        blockPortLabel: '#F3F5FA',
        blockDivider: 'rgba(255, 255, 255, 0.22)',
        blockBadgeBg: 'rgba(16, 36, 77, 0.36)',
        blockBadgeText: '#FFFFFF',
        blockIconStroke: '#FFFFFF',
        blockWindowFill: '#172338',
        blockWindowStroke: 'rgba(57, 118, 216, 0.38)',
        blockSymbolIdle: '#88B4FA',
      },
      memory: {
        accent: '#9871E8',
        capFill: '#9871E8',
        tintBg: 'rgba(152, 113, 232, 0.16)',
        tintBorder: 'rgba(152, 113, 232, 0.42)',
        text: '#C6B0F8',
        headerBg: '#2F264A',
        headerDivider: '#433569',
        headerText: '#D6C5FA',
        minimapNode: '#9871E8',
        blockFill: '#8861DA',
        blockLipFill: '#5F3EA6',
        blockBorder: '#AE8DF2',
        blockText: '#FFFFFF',
        blockSubText: 'rgba(255, 255, 255, 0.88)',
        blockPortLabel: '#F3F5FA',
        blockDivider: 'rgba(255, 255, 255, 0.22)',
        blockBadgeBg: 'rgba(46, 22, 97, 0.36)',
        blockBadgeText: '#FFFFFF',
        blockIconStroke: '#FFFFFF',
        blockWindowFill: '#201A33',
        blockWindowStroke: 'rgba(152, 113, 232, 0.38)',
        blockSymbolIdle: '#C6B0F8',
      },
      control: {
        accent: '#536DDB',
        capFill: '#536DDB',
        tintBg: 'rgba(83, 109, 219, 0.16)',
        tintBorder: 'rgba(83, 109, 219, 0.42)',
        text: '#9BAFF7',
        headerBg: '#222B4F',
        headerDivider: '#313E70',
        headerText: '#B7C6FA',
        minimapNode: '#536DDB',
        blockFill: '#4A63CE',
        blockLipFill: '#304396',
        blockBorder: '#7087EB',
        blockText: '#FFFFFF',
        blockSubText: 'rgba(255, 255, 255, 0.88)',
        blockPortLabel: '#F3F5FA',
        blockDivider: 'rgba(255, 255, 255, 0.22)',
        blockBadgeBg: 'rgba(22, 33, 84, 0.36)',
        blockBadgeText: '#FFFFFF',
        blockIconStroke: '#FFFFFF',
        blockWindowFill: '#181F3A',
        blockWindowStroke: 'rgba(83, 109, 219, 0.38)',
        blockSymbolIdle: '#9BAFF7',
      },
      custom: {
        accent: '#E45D91',
        capFill: '#E45D91',
        tintBg: 'rgba(228, 93, 145, 0.17)',
        tintBorder: 'rgba(228, 93, 145, 0.44)',
        text: '#F59BBD',
        headerBg: '#3E2334',
        headerDivider: '#59314A',
        headerText: '#F8B5CE',
        minimapNode: '#E45D91',
        blockFill: '#D45084',
        blockLipFill: '#9B2E5A',
        blockBorder: '#EE7AA7',
        blockText: '#FFFFFF',
        blockSubText: 'rgba(255, 255, 255, 0.88)',
        blockPortLabel: '#F3F5FA',
        blockDivider: 'rgba(255, 255, 255, 0.22)',
        blockBadgeBg: 'rgba(94, 18, 49, 0.36)',
        blockBadgeText: '#FFFFFF',
        blockIconStroke: '#FFFFFF',
        blockWindowFill: '#2B1825',
        blockWindowStroke: 'rgba(228, 93, 145, 0.38)',
        blockSymbolIdle: '#F59BBD',
      },
      wiring: {
        accent: '#94A3B8',
        capFill: '#64748B',
        tintBg: 'rgba(148, 163, 184, 0.15)',
        tintBorder: 'rgba(148, 163, 184, 0.34)',
        text: '#CBD5E1',
        headerBg: '#2B3648',
        headerDivider: '#39465A',
        headerText: '#CBD5E1',
        minimapNode: '#94A3B8',
        blockFill: '#4B5B73',
        blockLipFill: '#303C4E',
        blockBorder: '#73859F',
        blockText: '#F3F5FA',
        blockSubText: 'rgba(243, 245, 250, 0.84)',
        blockPortLabel: '#F3F5FA',
        blockDivider: 'rgba(255, 255, 255, 0.20)',
        blockBadgeBg: 'rgba(23, 29, 43, 0.36)',
        blockBadgeText: '#F3F5FA',
        blockIconStroke: '#F3F5FA',
        blockWindowFill: '#1B2331',
        blockWindowStroke: 'rgba(148, 163, 184, 0.34)',
        blockSymbolIdle: '#CBD5E1',
      },
    },
    groupTokens: {
      sky: {
        fill: 'rgba(57, 118, 216, 0.07)',
        headerFill: 'rgba(57, 118, 216, 0.16)',
        stroke: 'rgba(112, 160, 240, 0.36)',
        activeStroke: '#60A5FA',
        text: '#BFDBFE',
      },
      emerald: {
        fill: 'rgba(53, 184, 120, 0.06)',
        headerFill: 'rgba(53, 184, 120, 0.15)',
        stroke: 'rgba(53, 184, 120, 0.34)',
        activeStroke: '#45C989',
        text: '#A7F3D0',
      },
      amber: {
        fill: 'rgba(242, 201, 76, 0.07)',
        headerFill: 'rgba(242, 201, 76, 0.16)',
        stroke: 'rgba(242, 201, 76, 0.38)',
        activeStroke: '#F2C94C',
        text: '#FDE68A',
      },
      violet: {
        fill: 'rgba(152, 113, 232, 0.07)',
        headerFill: 'rgba(152, 113, 232, 0.16)',
        stroke: 'rgba(152, 113, 232, 0.36)',
        activeStroke: '#AE8DF2',
        text: '#DDD6FE',
      },
    },
    minimap: {
      bgClass: 'bg-[#283448] hover:bg-[#2F3D54] border border-[#39465A]',
      wireLow: '#73829B',
      wireHigh: '#FB923C',
      nodeIdle: '#F06445',
      nodeIo: '#F2C94C',
      nodeHigh: '#FB923C',
      nodeSelected: '#60A5FA',
      viewfinderFill: 'rgba(96, 165, 250, 0.12)',
      viewfinderStroke: 'rgba(147, 197, 253, 0.56)',
      viewfinderCorners: '#93C5FD',
      offscreenScrim: 'bg-[#171D2B]/55',
      groupTints: {
        sky: { fill: 'rgba(57, 118, 216, 0.12)', stroke: 'rgba(96, 165, 250, 0.38)' },
        emerald: { fill: 'rgba(53, 184, 120, 0.12)', stroke: 'rgba(53, 184, 120, 0.38)' },
        amber: { fill: 'rgba(242, 201, 76, 0.14)', stroke: 'rgba(242, 201, 76, 0.42)' },
        violet: { fill: 'rgba(152, 113, 232, 0.12)', stroke: 'rgba(152, 113, 232, 0.38)' },
      },
    },
    inputSwitch: {
      trackOff: 'rgba(23, 29, 43, 0.26)',
      trackOffStroke: 'rgba(23, 29, 43, 0.54)',
      trackOn: '#1D2536',
      trackOnStroke: '#141A26',
      knobOff: '#FFFFFF',
      knobOn: '#F2C94C',
    },
    tooltip: {
      surfaceColor: '#F3F5FA',
      inkColor: '#171D2B',
    },
  },
};
