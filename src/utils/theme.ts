import type { GateType, GroupColor, ThemeMode } from '../types/circuit';

export type GateVisualCategory =
  | 'ioInput'
  | 'ioOutput'
  | 'logic'
  | 'advanced'
  | 'custom'
  | 'wiring';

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
  blockWindowFill: string;
  blockWindowStroke: string;
  blockSymbolIdle: string;
}

export function getGateVisualCategory(type: GateType): GateVisualCategory {
  if (type === 'INPUT' || type === 'CLOCK') return 'ioInput';
  if (type === 'OUTPUT' || type === 'HEX7SEG') return 'ioOutput';
  if (type === 'REROUTE') return 'wiring';
  if (type === 'CUSTOM') return 'custom';
  if (type === 'DFF' || type === 'MUX2' || type === 'ADDER') return 'advanced';
  return 'logic';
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
    canvasBg: '#F6F8FB',
    gridDot: 'rgba(30, 41, 59, 0.14)',
    gridMajor: 'rgba(30, 41, 59, 0.035)',
    cardFill: '#FFFFFF',
    cardFillIoHigh: '#FFFBEB',
    cardFillIc: '#FFFFFF',
    cardLipFill: '#CBD5E1',
    cardLipHighFill: '#D97706',
    cardHeaderFill: '#F1F5FB',
    cardHeaderDivider: '#DCE5F2',
    cardRecessedFill: '#F1F5FB',
    cardBorder: '#CBD6E6',
    cardBorderIc: '#C2D0E4',
    cardBorderHigh: '#F59E0B',
    cardBorderSelected: '#3B66E0',
    cardBorderOscillating: '#DC2626',
    selectionRingFill: 'rgba(59, 102, 224, 0.07)',
    selectionRingStroke: '#3B66E0',
    textPrimary: '#1E293B',
    textSecondary: '#475569',
    textMuted: '#64748B',
    signalHigh: '#F59E0B',
    signalHighText: '#B45309',
    signalOnBlock: '#FCD34D',
    signalHighGlow: 'rgba(245, 158, 11, 0.22)',
    signalHighPulse: '#FEF3C7',
    signalHighStroke: '#D97706',
    wireLow: '#94A3B8',
    wireSelected: '#3B66E0',
    wirePreview: '#3B66E0',
    wirePeel: '#DC2626',
    wirePeelText: '#DC2626',
    wireHandleFill: '#FFFFFF',
    portInFill: '#FFFFFF',
    portOutFill: '#E2E8F0',
    portStrokeIdle: '#475569',
    portStrokeHigh: '#B45309',
    portProximityStroke: '#3B66E0',
    portProximityFill: 'rgba(59, 102, 224, 0.14)',
    portSnapStroke: '#2F57CC',
    portSnapFill: 'rgba(59, 102, 224, 0.24)',
    portLabelText: '#64748B',
    ledOffFill: '#EDF2F7',
    ledOffStroke: '#CBD5E1',
    segBgFill: '#182030',
    segBgStroke: '#CBD6E6',
    segOffFill: '#2B374F',
    gateSymbolIdle: '#1E293B',
    marqueeFill: 'rgba(59, 102, 224, 0.09)',
    marqueeStroke: '#3B66E0',
    groupMemoText: 'rgba(51, 65, 85, 0.88)',
    categoryColors: {
      ioInput: {
        accent: '#0EA5E9',
        capFill: '#0EA5E9',
        tintBg: 'rgba(14, 165, 233, 0.10)',
        tintBorder: 'rgba(14, 165, 233, 0.34)',
        text: '#0369A1',
        headerBg: '#E0F2FE',
        headerDivider: '#BAE6FD',
        headerText: '#0369A1',
        minimapNode: '#0EA5E9',
        blockFill: '#0284C7',
        blockLipFill: '#0369A1',
        blockBorder: '#0369A1',
        blockText: '#FFFFFF',
        blockSubText: 'rgba(255, 255, 255, 0.88)',
        blockPortLabel: 'rgba(255, 255, 255, 0.94)',
        blockWindowFill: '#FFFFFF',
        blockWindowStroke: 'rgba(3, 105, 161, 0.28)',
        blockSymbolIdle: '#0369A1',
      },
      ioOutput: {
        accent: '#10B981',
        capFill: '#10B981',
        tintBg: 'rgba(16, 185, 129, 0.10)',
        tintBorder: 'rgba(16, 185, 129, 0.34)',
        text: '#047857',
        headerBg: '#D1FAE5',
        headerDivider: '#A7F3D0',
        headerText: '#047857',
        minimapNode: '#10B981',
        blockFill: '#059669',
        blockLipFill: '#047857',
        blockBorder: '#047857',
        blockText: '#FFFFFF',
        blockSubText: 'rgba(255, 255, 255, 0.88)',
        blockPortLabel: 'rgba(255, 255, 255, 0.94)',
        blockWindowFill: '#FFFFFF',
        blockWindowStroke: 'rgba(4, 120, 87, 0.28)',
        blockSymbolIdle: '#047857',
      },
      logic: {
        accent: '#3B66E0',
        capFill: '#4C7BF4',
        tintBg: 'rgba(59, 102, 224, 0.09)',
        tintBorder: 'rgba(59, 102, 224, 0.30)',
        text: '#2B54C7',
        headerBg: '#E6EEFE',
        headerDivider: '#C7D9FC',
        headerText: '#2B54C7',
        minimapNode: '#4C7BF4',
        blockFill: '#3B66E0',
        blockLipFill: '#2849B0',
        blockBorder: '#2B50BC',
        blockText: '#FFFFFF',
        blockSubText: 'rgba(255, 255, 255, 0.88)',
        blockPortLabel: 'rgba(255, 255, 255, 0.94)',
        blockWindowFill: '#FFFFFF',
        blockWindowStroke: 'rgba(40, 73, 176, 0.26)',
        blockSymbolIdle: '#1E3A8A',
      },
      advanced: {
        accent: '#7C3AED',
        capFill: '#8B5CF6',
        tintBg: 'rgba(124, 58, 237, 0.10)',
        tintBorder: 'rgba(124, 58, 237, 0.32)',
        text: '#6D28D9',
        headerBg: '#EDE9FE',
        headerDivider: '#DDD6FE',
        headerText: '#5B21B6',
        minimapNode: '#8B5CF6',
        blockFill: '#7C3AED',
        blockLipFill: '#5B21B6',
        blockBorder: '#6D28D9',
        blockText: '#FFFFFF',
        blockSubText: 'rgba(255, 255, 255, 0.88)',
        blockPortLabel: 'rgba(255, 255, 255, 0.94)',
        blockWindowFill: '#FFFFFF',
        blockWindowStroke: 'rgba(91, 33, 182, 0.28)',
        blockSymbolIdle: '#5B21B6',
      },
      custom: {
        accent: '#E11D74',
        capFill: '#EC4899',
        tintBg: 'rgba(236, 72, 153, 0.10)',
        tintBorder: 'rgba(236, 72, 153, 0.32)',
        text: '#BE185D',
        headerBg: '#FCE7F3',
        headerDivider: '#FBCFE8',
        headerText: '#9D174D',
        minimapNode: '#EC4899',
        blockFill: '#DB2777',
        blockLipFill: '#9D174D',
        blockBorder: '#BE185D',
        blockText: '#FFFFFF',
        blockSubText: 'rgba(255, 255, 255, 0.88)',
        blockPortLabel: 'rgba(255, 255, 255, 0.94)',
        blockWindowFill: '#FFFFFF',
        blockWindowStroke: 'rgba(157, 23, 77, 0.28)',
        blockSymbolIdle: '#9D174D',
      },
      wiring: {
        accent: '#64748B',
        capFill: '#64748B',
        tintBg: 'rgba(100, 116, 139, 0.10)',
        tintBorder: 'rgba(100, 116, 139, 0.30)',
        text: '#475569',
        headerBg: '#F1F5F9',
        headerDivider: '#E2E8F0',
        headerText: '#475569',
        minimapNode: '#64748B',
        blockFill: '#475569',
        blockLipFill: '#334155',
        blockBorder: '#334155',
        blockText: '#FFFFFF',
        blockSubText: 'rgba(255, 255, 255, 0.86)',
        blockPortLabel: 'rgba(255, 255, 255, 0.94)',
        blockWindowFill: '#FFFFFF',
        blockWindowStroke: 'rgba(51, 65, 85, 0.28)',
        blockSymbolIdle: '#334155',
      },
    },
    groupTokens: {
      sky: {
        fill: 'rgba(59, 102, 224, 0.045)',
        headerFill: 'rgba(59, 102, 224, 0.11)',
        stroke: 'rgba(59, 102, 224, 0.32)',
        activeStroke: '#3B66E0',
        text: '#1E40AF',
      },
      emerald: {
        fill: 'rgba(16, 185, 129, 0.05)',
        headerFill: 'rgba(16, 185, 129, 0.11)',
        stroke: 'rgba(16, 185, 129, 0.32)',
        activeStroke: '#059669',
        text: '#047857',
      },
      amber: {
        fill: 'rgba(245, 158, 11, 0.055)',
        headerFill: 'rgba(245, 158, 11, 0.13)',
        stroke: 'rgba(217, 119, 6, 0.34)',
        activeStroke: '#D97706',
        text: '#B45309',
      },
      violet: {
        fill: 'rgba(124, 58, 237, 0.05)',
        headerFill: 'rgba(124, 58, 237, 0.11)',
        stroke: 'rgba(124, 58, 237, 0.30)',
        activeStroke: '#7C3AED',
        text: '#5B21B6',
      },
    },
    minimap: {
      bgClass: 'bg-white hover:bg-white border border-[#C5D3E6]',
      wireLow: '#94A3B8',
      wireHigh: '#F59E0B',
      nodeIdle: '#3B66E0',
      nodeIo: '#0284C7',
      nodeHigh: '#F59E0B',
      nodeSelected: '#2F57CC',
      viewfinderFill: 'rgba(59, 102, 224, 0.08)',
      viewfinderStroke: 'rgba(59, 102, 224, 0.48)',
      viewfinderCorners: '#2F57CC',
      offscreenScrim: 'bg-white/65',
      groupTints: {
        sky: { fill: 'rgba(59, 102, 224, 0.10)', stroke: 'rgba(59, 102, 224, 0.36)' },
        emerald: { fill: 'rgba(16, 185, 129, 0.10)', stroke: 'rgba(16, 185, 129, 0.36)' },
        amber: { fill: 'rgba(245, 158, 11, 0.11)', stroke: 'rgba(217, 119, 6, 0.38)' },
        violet: { fill: 'rgba(124, 58, 237, 0.10)', stroke: 'rgba(124, 58, 237, 0.36)' },
      },
    },
    inputSwitch: {
      trackOff: 'rgba(255, 255, 255, 0.22)',
      trackOffStroke: 'rgba(255, 255, 255, 0.65)',
      trackOn: '#FCD34D',
      knobOff: '#FFFFFF',
      knobOn: '#0369A1',
    },
    tooltip: {
      surfaceColor: '#1E293B',
      inkColor: '#F8FAFC',
    },
  },
  dark: {
    canvasBg: '#111622',
    gridDot: 'rgba(226, 232, 240, 0.15)',
    gridMajor: 'rgba(96, 165, 250, 0.055)',
    cardFill: '#1A2233',
    cardFillIoHigh: '#241F17',
    cardFillIc: '#192132',
    cardLipFill: '#0B0F19',
    cardLipHighFill: '#B45309',
    cardHeaderFill: '#222C42',
    cardHeaderDivider: '#2F3D59',
    cardRecessedFill: '#121826',
    cardBorder: '#2D3A54',
    cardBorderIc: '#344361',
    cardBorderHigh: '#F59E0B',
    cardBorderSelected: '#60A5FA',
    cardBorderOscillating: '#EF4444',
    selectionRingFill: 'rgba(96, 165, 250, 0.09)',
    selectionRingStroke: '#60A5FA',
    textPrimary: '#F1F5F9',
    textSecondary: '#A6B4C9',
    textMuted: '#7C8CA4',
    signalHigh: '#F59E0B',
    signalHighText: '#FBBF24',
    signalOnBlock: '#FCD34D',
    signalHighGlow: 'rgba(245, 158, 11, 0.20)',
    signalHighPulse: '#FDE68A',
    signalHighStroke: '#FDE68A',
    wireLow: '#53627C',
    wireSelected: '#60A5FA',
    wirePreview: '#60A5FA',
    wirePeel: '#EF4444',
    wirePeelText: '#FCA5A5',
    wireHandleFill: '#181F2E',
    portInFill: '#111622',
    portOutFill: '#334155',
    portStrokeIdle: '#94A3B8',
    portStrokeHigh: '#FDE68A',
    portProximityStroke: '#93C5FD',
    portProximityFill: 'rgba(147, 197, 253, 0.15)',
    portSnapStroke: '#60A5FA',
    portSnapFill: 'rgba(96, 165, 250, 0.26)',
    portLabelText: '#8798B3',
    ledOffFill: '#121826',
    ledOffStroke: '#334155',
    segBgFill: '#0D121D',
    segBgStroke: '#2D3A54',
    segOffFill: '#222C42',
    gateSymbolIdle: '#E2E8F0',
    marqueeFill: 'rgba(96, 165, 250, 0.11)',
    marqueeStroke: '#60A5FA',
    groupMemoText: 'rgba(203, 213, 225, 0.82)',
    categoryColors: {
      ioInput: {
        accent: '#38BDF8',
        capFill: '#0EA5E9',
        tintBg: 'rgba(56, 189, 248, 0.14)',
        tintBorder: 'rgba(56, 189, 248, 0.36)',
        text: '#7DD3FC',
        headerBg: '#162C42',
        headerDivider: '#1E3F5E',
        headerText: '#7DD3FC',
        minimapNode: '#38BDF8',
        blockFill: '#0369A1',
        blockLipFill: '#083358',
        blockBorder: '#0284C7',
        blockText: '#F8FAFC',
        blockSubText: 'rgba(224, 242, 254, 0.84)',
        blockPortLabel: '#E0F2FE',
        blockWindowFill: '#0F1B2D',
        blockWindowStroke: 'rgba(56, 189, 248, 0.32)',
        blockSymbolIdle: '#7DD3FC',
      },
      ioOutput: {
        accent: '#34D399',
        capFill: '#10B981',
        tintBg: 'rgba(52, 211, 153, 0.14)',
        tintBorder: 'rgba(52, 211, 153, 0.36)',
        text: '#6EE7B7',
        headerBg: '#13302A',
        headerDivider: '#1C473E',
        headerText: '#6EE7B7',
        minimapNode: '#34D399',
        blockFill: '#047857',
        blockLipFill: '#064030',
        blockBorder: '#10B981',
        blockText: '#F8FAFC',
        blockSubText: 'rgba(209, 250, 229, 0.84)',
        blockPortLabel: '#D1FAE5',
        blockWindowFill: '#0D1F1C',
        blockWindowStroke: 'rgba(52, 211, 153, 0.32)',
        blockSymbolIdle: '#6EE7B7',
      },
      logic: {
        accent: '#60A5FA',
        capFill: '#4C7BF4',
        tintBg: 'rgba(96, 165, 250, 0.14)',
        tintBorder: 'rgba(96, 165, 250, 0.36)',
        text: '#93C5FD',
        headerBg: '#1C294A',
        headerDivider: '#273A68',
        headerText: '#BFDBFE',
        minimapNode: '#60A5FA',
        blockFill: '#2D53C4',
        blockLipFill: '#1B3380',
        blockBorder: '#4C7BF4',
        blockText: '#F8FAFC',
        blockSubText: 'rgba(219, 234, 254, 0.84)',
        blockPortLabel: '#DBEAFE',
        blockWindowFill: '#111A30',
        blockWindowStroke: 'rgba(96, 165, 250, 0.32)',
        blockSymbolIdle: '#93C5FD',
      },
      advanced: {
        accent: '#A78BFA',
        capFill: '#8B5CF6',
        tintBg: 'rgba(167, 139, 250, 0.14)',
        tintBorder: 'rgba(167, 139, 250, 0.36)',
        text: '#C4B5FD',
        headerBg: '#261E45',
        headerDivider: '#382B64',
        headerText: '#DDD6FE',
        minimapNode: '#A78BFA',
        blockFill: '#6328C9',
        blockLipFill: '#3E1587',
        blockBorder: '#8B5CF6',
        blockText: '#F8FAFC',
        blockSubText: 'rgba(237, 233, 254, 0.84)',
        blockPortLabel: '#EDE9FE',
        blockWindowFill: '#181430',
        blockWindowStroke: 'rgba(167, 139, 250, 0.32)',
        blockSymbolIdle: '#C4B5FD',
      },
      custom: {
        accent: '#F472B6',
        capFill: '#EC4899',
        tintBg: 'rgba(244, 114, 182, 0.14)',
        tintBorder: 'rgba(244, 114, 182, 0.36)',
        text: '#F9A8D4',
        headerBg: '#371B34',
        headerDivider: '#52254C',
        headerText: '#FBCFE8',
        minimapNode: '#F472B6',
        blockFill: '#B61B61',
        blockLipFill: '#75103D',
        blockBorder: '#EC4899',
        blockText: '#F8FAFC',
        blockSubText: 'rgba(252, 231, 243, 0.84)',
        blockPortLabel: '#FCE7F3',
        blockWindowFill: '#241222',
        blockWindowStroke: 'rgba(244, 114, 182, 0.32)',
        blockSymbolIdle: '#F9A8D4',
      },
      wiring: {
        accent: '#94A3B8',
        capFill: '#64748B',
        tintBg: 'rgba(148, 163, 184, 0.14)',
        tintBorder: 'rgba(148, 163, 184, 0.32)',
        text: '#CBD5E1',
        headerBg: '#222C40',
        headerDivider: '#303D56',
        headerText: '#CBD5E1',
        minimapNode: '#94A3B8',
        blockFill: '#3B485E',
        blockLipFill: '#242D3D',
        blockBorder: '#64748B',
        blockText: '#F8FAFC',
        blockSubText: 'rgba(226, 232, 240, 0.82)',
        blockPortLabel: '#E2E8F0',
        blockWindowFill: '#141B29',
        blockWindowStroke: 'rgba(148, 163, 184, 0.32)',
        blockSymbolIdle: '#CBD5E1',
      },
    },
    groupTokens: {
      sky: {
        fill: 'rgba(96, 165, 250, 0.055)',
        headerFill: 'rgba(96, 165, 250, 0.13)',
        stroke: 'rgba(96, 165, 250, 0.32)',
        activeStroke: '#60A5FA',
        text: '#BFDBFE',
      },
      emerald: {
        fill: 'rgba(52, 211, 153, 0.05)',
        headerFill: 'rgba(52, 211, 153, 0.12)',
        stroke: 'rgba(52, 211, 153, 0.30)',
        activeStroke: '#34D399',
        text: '#A7F3D0',
      },
      amber: {
        fill: 'rgba(245, 158, 11, 0.055)',
        headerFill: 'rgba(245, 158, 11, 0.13)',
        stroke: 'rgba(245, 158, 11, 0.34)',
        activeStroke: '#F59E0B',
        text: '#FDE68A',
      },
      violet: {
        fill: 'rgba(167, 139, 250, 0.055)',
        headerFill: 'rgba(167, 139, 250, 0.13)',
        stroke: 'rgba(167, 139, 250, 0.32)',
        activeStroke: '#A78BFA',
        text: '#DDD6FE',
      },
    },
    minimap: {
      bgClass: 'bg-[#181F2E] hover:bg-[#1E273B] border border-[#374562]',
      wireLow: '#53627C',
      wireHigh: '#F59E0B',
      nodeIdle: '#60A5FA',
      nodeIo: '#38BDF8',
      nodeHigh: '#F59E0B',
      nodeSelected: '#93C5FD',
      viewfinderFill: 'rgba(96, 165, 250, 0.10)',
      viewfinderStroke: 'rgba(147, 197, 253, 0.54)',
      viewfinderCorners: '#93C5FD',
      offscreenScrim: 'bg-[#111622]/55',
      groupTints: {
        sky: { fill: 'rgba(96, 165, 250, 0.11)', stroke: 'rgba(96, 165, 250, 0.36)' },
        emerald: { fill: 'rgba(52, 211, 153, 0.11)', stroke: 'rgba(52, 211, 153, 0.36)' },
        amber: { fill: 'rgba(245, 158, 11, 0.12)', stroke: 'rgba(245, 158, 11, 0.40)' },
        violet: { fill: 'rgba(167, 139, 250, 0.11)', stroke: 'rgba(167, 139, 250, 0.36)' },
      },
    },
    inputSwitch: {
      trackOff: 'rgba(255, 255, 255, 0.18)',
      trackOffStroke: 'rgba(255, 255, 255, 0.52)',
      trackOn: '#FCD34D',
      knobOff: '#FFFFFF',
      knobOn: '#083358',
    },
    tooltip: {
      surfaceColor: '#F1F5F9',
      inkColor: '#0F172A',
    },
  },
};
