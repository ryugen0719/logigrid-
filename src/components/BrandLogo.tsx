import type React from 'react';

interface BrandLogoProps {
  size?: number;
  className?: string;
}

/**
 * Minimal two-tone LogiGrid mark: signature brand blue rounded square
 * with a crisp geometric white logic gate silhouette.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 26,
  className = '',
}) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 64 64"
    width={size}
    height={size}
    className={`shrink-0 block ${className}`}
    aria-hidden="true"
  >
    <rect x="2" y="2" width="60" height="60" rx="15" fill="#2563EB" />
    <g
      fill="none"
      stroke="#FFFFFF"
      strokeWidth="4.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="11" y1="24" x2="21" y2="24" />
      <line x1="11" y1="40" x2="21" y2="40" />
      <path d="M 21 17 H 31 A 15 15 0 0 1 31 47 H 21 Z" />
      <line x1="46" y1="32" x2="53" y2="32" />
    </g>
  </svg>
);
