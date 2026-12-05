import type { JSX } from 'react';

export interface GlideSelectOption<T extends string = string> {
  value: T;
  label: string;
  tag?: string;
}

export interface GlideSelectProps<T extends string = string> {
  options: ReadonlyArray<GlideSelectOption<T> | T>;
  value?: T;
  defaultValue?: T;
  onChange?: (value: T, item: GlideSelectOption<T>) => void;
  placeholder?: string;
  showTags?: boolean;
  accentColor?: string;
  surfaceColor?: string;
  highlightColor?: string;
  textColor?: string;
  borderColor?: string;
  size?: 'sm' | 'md' | 'lg';
  radius?: number;
  menuWidth?: number;
  fullWidth?: boolean;
  placement?: 'bottom' | 'top';
  align?: 'left' | 'right';
  popDuration?: number;
  glideDuration?: number;
  rememberPosition?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  testId?: string;
  className?: string;
}

export default function GlideSelect<T extends string = string>(
  props: GlideSelectProps<T>,
): JSX.Element;
