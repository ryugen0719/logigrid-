import type { JSX, ReactNode } from 'react';

export type SwipeToastFusePosition = 'bottom' | 'top' | 'none';

export interface SwipeToastProps {
  title?: string;
  description?: string;
  icon?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  open?: boolean;
  onClose?: (reason: string) => void;
  background?: string;
  color?: string;
  fuseColor?: string;
  width?: number;
  radius?: number;
  slideMs?: number;
  settleBounce?: number;
  swipeDistance?: number;
  duration?: number;
  fuse?: SwipeToastFusePosition;
  pauseOnHover?: boolean;
  closeButton?: boolean;
  inline?: boolean;
  dismissible?: boolean;
  className?: string;
}

export default function SwipeToast(props: SwipeToastProps): JSX.Element;
