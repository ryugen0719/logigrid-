import type { JSX, ReactElement, ReactNode, RefAttributes } from 'react';

export interface WarmTooltipGroupHandle {
  reset: () => void;
}

export interface WarmTooltipGroupProps {
  delay?: number;
  warmWindow?: number;
  travel?: number;
  lean?: number;
  onWarmChange?: (warm: boolean) => void;
  children?: ReactNode;
}

export interface WarmTooltipProps {
  content: ReactNode;
  shortcut?: string;
  children: ReactElement;
  side?: 'top' | 'bottom' | 'left' | 'right';
  delay?: number;
  warmWindow?: number;
  surfaceColor?: string;
  inkColor?: string;
  size?: 'sm' | 'md' | 'lg';
  radius?: number;
  gap?: number;
  arrow?: boolean;
  popDuration?: number;
  popScale?: number;
  popBlur?: number;
  showFuse?: boolean;
  longPress?: number;
  disabled?: boolean;
  className?: string;
}

export declare const WarmTooltipGroup: (
  props: WarmTooltipGroupProps & RefAttributes<WarmTooltipGroupHandle>,
) => JSX.Element;

export default function WarmTooltip(props: WarmTooltipProps): JSX.Element;
