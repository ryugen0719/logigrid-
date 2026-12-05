import {
  CircuitBoard,
  Cpu,
  GitMerge,
  KeyRound,
  SlidersHorizontal,
  ToggleRight,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ChallengeLevel } from '../types/challenge';

export interface WorldTheme {
  icon: LucideIcon;
  iconColor: string;
  barBg: string;
  coreFill: string;
  coreFillDark: string;
  worldCode: string;
}

/**
 * Unified flat Linear-style icon & solid color metadata for Worlds 1–6.
 * Shared across the Home stage selector, TopBar breadcrumb, and ChallengePanel.
 */
export const WORLD_THEMES: Record<ChallengeLevel, WorldTheme> = {
  1: {
    icon: ToggleRight,
    iconColor: 'text-[#3976D8] dark:text-[#6DA2F5]',
    barBg: 'bg-[#3976D8] dark:bg-[#5790EA]',
    coreFill: '#3976D8',
    coreFillDark: '#4D88E6',
    worldCode: 'W1',
  },
  2: {
    icon: GitMerge,
    iconColor: 'text-[#6D5BD0] dark:text-[#9C8DF0]',
    barBg: 'bg-[#6D5BD0] dark:bg-[#8B7CE8]',
    coreFill: '#6D5BD0',
    coreFillDark: '#8676E2',
    worldCode: 'W2',
  },
  3: {
    icon: SlidersHorizontal,
    iconColor: 'text-[#C86B2D] dark:text-[#E5935A]',
    barBg: 'bg-[#C86B2D] dark:bg-[#E08A4F]',
    coreFill: '#D46E33',
    coreFillDark: '#DF8048',
    worldCode: 'W3',
  },
  4: {
    icon: Cpu,
    iconColor: 'text-[#B8476E] dark:text-[#E2799D]',
    barBg: 'bg-[#B8476E] dark:bg-[#D96B91]',
    coreFill: '#C44B75',
    coreFillDark: '#D6638B',
    worldCode: 'W4',
  },
  5: {
    icon: CircuitBoard,
    iconColor: 'text-[#0E7C7B] dark:text-[#3EC2C0]',
    barBg: 'bg-[#0E7C7B] dark:bg-[#2DB0AE]',
    coreFill: '#0F8482',
    coreFillDark: '#2AA3A1',
    worldCode: 'W5',
  },
  6: {
    icon: KeyRound,
    iconColor: 'text-[#475569] dark:text-[#94A3B8]',
    barBg: 'bg-[#475569] dark:bg-[#7A8DA8]',
    coreFill: '#475569',
    coreFillDark: '#687C98',
    worldCode: 'W6',
  },
};
