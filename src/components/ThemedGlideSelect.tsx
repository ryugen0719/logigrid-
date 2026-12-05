import GlideSelect from '@/components/GlideSelect';
import type { GlideSelectProps } from '@/components/GlideSelect';
import type { ThemeMode } from '../types/circuit';

export interface ThemedGlideSelectProps<T extends string = string>
  extends Omit<
    GlideSelectProps<T>,
    'surfaceColor' | 'highlightColor' | 'textColor' | 'accentColor' | 'borderColor'
  > {
  theme: ThemeMode;
}

/**
 * LogiGrid-themed wrapper around React Bits GlideSelect.
 * Automatically binds Light/Dark Studio surface, highlight, border, and accent tokens.
 */
export function ThemedGlideSelect<T extends string = string>({
  theme,
  radius = 9,
  popDuration = 165,
  glideDuration = 190,
  ...rest
}: ThemedGlideSelectProps<T>) {
  const isDark = theme === 'dark';

  return (
    <GlideSelect<T>
      {...rest}
      radius={radius}
      popDuration={popDuration}
      glideDuration={glideDuration}
      surfaceColor={isDark ? '#283448' : '#FFFFFF'}
      highlightColor={isDark ? '#384862' : '#EBF0F7'}
      textColor={isDark ? '#F3F5FA' : '#253047'}
      accentColor={isDark ? '#6DA2F5' : '#3976D8'}
      borderColor={isDark ? '#39465A' : '#DCE2EC'}
    />
  );
}
