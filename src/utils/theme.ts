import type { GroupColor, ThemeMode } from '../types/circuit';

export interface CanvasThemePalette {
  canvasBg: string;
  gridDot: string;
  gridMajor: string;
  cardFill: string;
  cardFillIoHigh: string;
  cardFillIc: string;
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
  dark: {
    canvasBg: '#111113',
    gridDot: 'rgba(255, 255, 255, 0.13)',
    gridMajor: 'rgba(255, 255, 255, 0.032)',
    cardFill: '#1A1A1E',
    cardFillIoHigh: '#201A12',
    cardFillIc: '#18181C',
    cardHeaderFill: '#222227',
    cardHeaderDivider: '#2E2E34',
    cardRecessedFill: '#121215',
    cardBorder: '#2E2E34',
    cardBorderIc: '#38383E',
    cardBorderHigh: '#D97706',
    cardBorderSelected: '#60A5FA',
    cardBorderOscillating: '#EF4444',
    selectionRingFill: 'rgba(59, 130, 246, 0.06)',
    selectionRingStroke: '#60A5FA',
    textPrimary: '#F4F4F5',
    textSecondary: '#A1A1AA',
    textMuted: '#71717A',
    signalHigh: '#F59E0B',
    signalHighText: '#FBBF24',
    signalHighGlow: 'rgba(245, 158, 11, 0.16)',
    signalHighPulse: '#FDE68A',
    signalHighStroke: '#FDE68A',
    wireLow: '#52525B',
    wireSelected: '#60A5FA',
    wirePreview: '#60A5FA',
    wirePeel: '#EF4444',
    wirePeelText: '#FCA5A5',
    wireHandleFill: '#18181B',
    portInFill: '#111113',
    portOutFill: '#3F3F46',
    portStrokeIdle: '#A1A1AA',
    portStrokeHigh: '#FDE68A',
    portProximityStroke: '#93C5FD',
    portProximityFill: 'rgba(147, 197, 253, 0.12)',
    portSnapStroke: '#60A5FA',
    portSnapFill: 'rgba(96, 165, 250, 0.22)',
    portLabelText: '#71717A',
    ledOffFill: '#121215',
    ledOffStroke: '#323238',
    segBgFill: '#111113',
    segBgStroke: '#27272A',
    segOffFill: '#222227',
    gateSymbolIdle: '#D4D4D8',
    marqueeFill: 'rgba(59, 130, 246, 0.10)',
    marqueeStroke: '#60A5FA',
    groupMemoText: 'rgba(212, 212, 216, 0.78)',
    groupTokens: {
      sky: {
        fill: 'rgba(96, 165, 250, 0.04)',
        headerFill: 'rgba(96, 165, 250, 0.10)',
        stroke: 'rgba(96, 165, 250, 0.28)',
        activeStroke: '#60A5FA',
        text: '#BFDBFE',
      },
      emerald: {
        fill: 'rgba(134, 239, 172, 0.035)',
        headerFill: 'rgba(134, 239, 172, 0.09)',
        stroke: 'rgba(134, 239, 172, 0.26)',
        activeStroke: '#86EFAC',
        text: '#BBF7D0',
      },
      amber: {
        fill: 'rgba(245, 158, 11, 0.045)',
        headerFill: 'rgba(245, 158, 11, 0.11)',
        stroke: 'rgba(245, 158, 11, 0.30)',
        activeStroke: '#F59E0B',
        text: '#FDE68A',
      },
      violet: {
        fill: 'rgba(244, 244, 245, 0.035)',
        headerFill: 'rgba(244, 244, 245, 0.08)',
        stroke: 'rgba(244, 244, 245, 0.24)',
        activeStroke: '#D4D4D8',
        text: '#E4E4E7',
      },
    },
    minimap: {
      bgClass: 'bg-[#151519]/82 hover:bg-[#18181D]/92 shadow-[0_8px_28px_rgba(0,0,0,0.34)]',
      wireLow: '#52525B',
      wireHigh: '#F59E0B',
      nodeIdle: '#5C5C68',
      nodeIo: '#A1A1AA',
      nodeHigh: '#F59E0B',
      nodeSelected: '#60A5FA',
      viewfinderFill: 'rgba(244, 244, 245, 0.08)',
      viewfinderStroke: 'rgba(244, 244, 245, 0.48)',
      viewfinderCorners: 'rgba(255, 255, 255, 0.92)',
      offscreenScrim: 'bg-[#111113]/50',
      groupTints: {
        sky: { fill: 'rgba(56, 189, 248, 0.10)', stroke: 'rgba(56, 189, 248, 0.34)' },
        emerald: { fill: 'rgba(52, 211, 153, 0.10)', stroke: 'rgba(52, 211, 153, 0.34)' },
        amber: { fill: 'rgba(245, 158, 11, 0.11)', stroke: 'rgba(245, 158, 11, 0.38)' },
        violet: { fill: 'rgba(161, 161, 170, 0.10)', stroke: 'rgba(161, 161, 170, 0.30)' },
      },
    },
    inputSwitch: {
      trackOff: '#121215',
      trackOffStroke: '#2E2E36',
      trackOn: '#F59E0B',
      knobOff: '#71717A',
      knobOn: '#FFFBEB',
    },
    tooltip: {
      surfaceColor: '#F4F4F5',
      inkColor: '#18181B',
    },
  },
  light: {
    canvasBg: '#F5F5F3',
    gridDot: 'rgba(24, 24, 27, 0.15)',
    gridMajor: 'rgba(24, 24, 27, 0.045)',
    cardFill: '#FFFFFF',
    cardFillIoHigh: '#FFFBF0',
    cardFillIc: '#FCFCFD',
    cardHeaderFill: '#F4F4F6',
    cardHeaderDivider: '#E4E4E7',
    cardRecessedFill: '#F4F4F6',
    cardBorder: '#D4D4D8',
    cardBorderIc: '#C7C7CE',
    cardBorderHigh: '#D97706',
    cardBorderSelected: '#2563EB',
    cardBorderOscillating: '#DC2626',
    selectionRingFill: 'rgba(37, 99, 235, 0.06)',
    selectionRingStroke: '#2563EB',
    textPrimary: '#18181B',
    textSecondary: '#52525B',
    textMuted: '#71717A',
    signalHigh: '#D97706',
    signalHighText: '#B45309',
    signalHighGlow: 'rgba(217, 119, 6, 0.16)',
    signalHighPulse: '#FEF3C7',
    signalHighStroke: '#F59E0B',
    wireLow: '#94A3B8',
    wireSelected: '#2563EB',
    wirePreview: '#2563EB',
    wirePeel: '#DC2626',
    wirePeelText: '#DC2626',
    wireHandleFill: '#FFFFFF',
    portInFill: '#FFFFFF',
    portOutFill: '#E4E4E7',
    portStrokeIdle: '#52525B',
    portStrokeHigh: '#B45309',
    portProximityStroke: '#3B82F6',
    portProximityFill: 'rgba(59, 130, 246, 0.12)',
    portSnapStroke: '#2563EB',
    portSnapFill: 'rgba(37, 99, 235, 0.20)',
    portLabelText: '#71717A',
    ledOffFill: '#EFEFF2',
    ledOffStroke: '#D4D4D8',
    segBgFill: '#1F1F24',
    segBgStroke: '#D4D4D8',
    segOffFill: '#32323A',
    gateSymbolIdle: '#27272A',
    marqueeFill: 'rgba(37, 99, 235, 0.08)',
    marqueeStroke: '#2563EB',
    groupMemoText: 'rgba(63, 63, 70, 0.85)',
    groupTokens: {
      sky: {
        fill: 'rgba(37, 99, 235, 0.04)',
        headerFill: 'rgba(37, 99, 235, 0.09)',
        stroke: 'rgba(37, 99, 235, 0.30)',
        activeStroke: '#2563EB',
        text: '#1D4ED8',
      },
      emerald: {
        fill: 'rgba(5, 150, 105, 0.04)',
        headerFill: 'rgba(5, 150, 105, 0.09)',
        stroke: 'rgba(5, 150, 105, 0.30)',
        activeStroke: '#059669',
        text: '#047857',
      },
      amber: {
        fill: 'rgba(217, 119, 6, 0.045)',
        headerFill: 'rgba(217, 119, 6, 0.10)',
        stroke: 'rgba(217, 119, 6, 0.32)',
        activeStroke: '#D97706',
        text: '#B45309',
      },
      violet: {
        fill: 'rgba(82, 82, 91, 0.04)',
        headerFill: 'rgba(82, 82, 91, 0.08)',
        stroke: 'rgba(82, 82, 91, 0.28)',
        activeStroke: '#3F3F46',
        text: '#27272A',
      },
    },
    minimap: {
      bgClass: 'bg-white/88 hover:bg-white/96 shadow-[0_6px_24px_rgba(24,24,27,0.12)]',
      wireLow: '#94A3B8',
      wireHigh: '#D97706',
      nodeIdle: '#94A3B8',
      nodeIo: '#52525B',
      nodeHigh: '#D97706',
      nodeSelected: '#2563EB',
      viewfinderFill: 'rgba(24, 24, 27, 0.06)',
      viewfinderStroke: 'rgba(24, 24, 27, 0.38)',
      viewfinderCorners: 'rgba(24, 24, 27, 0.85)',
      offscreenScrim: 'bg-white/60',
      groupTints: {
        sky: { fill: 'rgba(37, 99, 235, 0.09)', stroke: 'rgba(37, 99, 235, 0.34)' },
        emerald: { fill: 'rgba(5, 150, 105, 0.09)', stroke: 'rgba(5, 150, 105, 0.34)' },
        amber: { fill: 'rgba(217, 119, 6, 0.10)', stroke: 'rgba(217, 119, 6, 0.38)' },
        violet: { fill: 'rgba(82, 82, 91, 0.09)', stroke: 'rgba(82, 82, 91, 0.30)' },
      },
    },
    inputSwitch: {
      trackOff: '#E2E2E7',
      trackOffStroke: '#D4D4DC',
      trackOn: '#D97706',
      knobOff: '#FFFFFF',
      knobOn: '#FFFFFF',
    },
    tooltip: {
      surfaceColor: '#18181B',
      inkColor: '#FAFAFA',
    },
  },
};
