import type { GateType } from '../types/circuit';

interface GateSymbolProps {
  type: GateType;
  className?: string;
  strokeColor?: string;
  width?: number | string;
  height?: number | string;
}

/**
 * Clean IEEE/ANSI logic gate vector symbols for both canvas nodes and palette buttons.
 */
export function GateSymbol({
  type,
  className = 'w-10 h-6',
  strokeColor = 'currentColor',
  width,
  height,
}: GateSymbolProps) {
  switch (type) {
    case 'INPUT':
      return (
        <svg viewBox="0 0 40 28" className={className} width={width} height={height} fill="none" aria-hidden="true">
          <rect
            x="4"
            y="4"
            width="24"
            height="20"
            rx="4"
            stroke={strokeColor}
            strokeWidth="2"
          />
          <line x1="28" y1="14" x2="38" y2="14" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
          <circle cx="16" cy="14" r="4" fill={strokeColor} />
        </svg>
      );
    case 'OUTPUT':
      return (
        <svg viewBox="0 0 40 28" className={className} width={width} height={height} fill="none" aria-hidden="true">
          <line x1="2" y1="14" x2="12" y2="14" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
          <circle cx="24" cy="14" r="10" stroke={strokeColor} strokeWidth="2" />
          <circle cx="24" cy="14" r="4.5" stroke={strokeColor} strokeWidth="1.75" />
        </svg>
      );
    case 'HEX7SEG':
      return (
        <svg viewBox="0 0 40 28" className={className} width={width} height={height} fill="none" aria-hidden="true">
          <rect x="11" y="3" width="18" height="22" rx="3" stroke={strokeColor} strokeWidth="1.8" />
          <line x1="3" y1="8" x2="11" y2="8" stroke={strokeColor} strokeWidth="1.6" strokeLinecap="round" />
          <line x1="3" y1="14" x2="11" y2="14" stroke={strokeColor} strokeWidth="1.6" strokeLinecap="round" />
          <line x1="3" y1="20" x2="11" y2="20" stroke={strokeColor} strokeWidth="1.6" strokeLinecap="round" />
          <path
            d="M17 7.5 H23 M16.5 8.5 V13 M23.5 8.5 V13 M17 14 H23 M16.5 15 V19.5 M23.5 15 V19.5 M17 20.5 H23"
            stroke={strokeColor}
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'AND':
      return (
        <svg viewBox="0 0 56 36" className={className} width={width} height={height} fill="none" aria-hidden="true">
          <path
            d="M12 5 H28 C38 5 44 10.5 44 18 C44 25.5 38 31 28 31 H12 Z"
            stroke={strokeColor}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <line x1="2" y1="12" x2="12" y2="12" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
          <line x1="2" y1="24" x2="12" y2="24" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
          <line x1="44" y1="18" x2="54" y2="18" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'NAND':
      return (
        <svg viewBox="0 0 56 36" className={className} width={width} height={height} fill="none" aria-hidden="true">
          <path
            d="M10 5 H25 C34 5 40 10.5 40 18 C40 25.5 34 31 25 31 H10 Z"
            stroke={strokeColor}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle cx="44" cy="18" r="3.4" stroke={strokeColor} strokeWidth="2" />
          <line x1="2" y1="12" x2="10" y2="12" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
          <line x1="2" y1="24" x2="10" y2="24" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
          <line x1="47.5" y1="18" x2="54" y2="18" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'OR':
      return (
        <svg viewBox="0 0 56 36" className={className} width={width} height={height} fill="none" aria-hidden="true">
          <path
            d="M11 5 H24 C34 5 42 10.5 45 18 C42 25.5 34 31 24 31 H11 C15 24 15 12 11 5 Z"
            stroke={strokeColor}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <line x1="2" y1="12" x2="13" y2="12" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
          <line x1="2" y1="24" x2="13" y2="24" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
          <line x1="45" y1="18" x2="54" y2="18" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'NOR':
      return (
        <svg viewBox="0 0 56 36" className={className} width={width} height={height} fill="none" aria-hidden="true">
          <path
            d="M9 5 H21 C31 5 38 10.5 41 18 C38 25.5 31 31 21 31 H9 C13 24 13 12 9 5 Z"
            stroke={strokeColor}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle cx="45" cy="18" r="3.4" stroke={strokeColor} strokeWidth="2" />
          <line x1="2" y1="12" x2="11" y2="12" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
          <line x1="2" y1="24" x2="11" y2="24" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
          <line x1="48.5" y1="18" x2="54" y2="18" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'XOR':
      return (
        <svg viewBox="0 0 56 36" className={className} width={width} height={height} fill="none" aria-hidden="true">
          <path
            d="M8 5 C12 12 12 24 8 31"
            stroke={strokeColor}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M14 5 H25 C34 5 42 10.5 45 18 C42 25.5 34 31 25 31 H14 C18 24 18 12 14 5 Z"
            stroke={strokeColor}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <line x1="2" y1="12" x2="9" y2="12" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
          <line x1="2" y1="24" x2="9" y2="24" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
          <line x1="45" y1="18" x2="54" y2="18" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'XNOR':
      return (
        <svg viewBox="0 0 56 36" className={className} width={width} height={height} fill="none" aria-hidden="true">
          <path
            d="M7 5 C11 12 11 24 7 31"
            stroke={strokeColor}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M13 5 H22 C31 5 38 10.5 41 18 C38 25.5 31 31 22 31 H13 C17 24 17 12 13 5 Z"
            stroke={strokeColor}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle cx="45" cy="18" r="3.4" stroke={strokeColor} strokeWidth="2" />
          <line x1="2" y1="12" x2="8" y2="12" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
          <line x1="2" y1="24" x2="8" y2="24" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
          <line x1="48.5" y1="18" x2="54" y2="18" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'NOT':
      return (
        <svg viewBox="0 0 56 36" className={className} width={width} height={height} fill="none" aria-hidden="true">
          <path
            d="M13 6 L39 18 L13 30 Z"
            stroke={strokeColor}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle cx="43.5" cy="18" r="3.4" stroke={strokeColor} strokeWidth="2" />
          <line x1="2" y1="18" x2="13" y2="18" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
          <line x1="47" y1="18" x2="54" y2="18" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'CLOCK':
      return (
        <svg viewBox="0 0 40 28" className={className} width={width} height={height} fill="none" aria-hidden="true">
          <rect x="4" y="4" width="24" height="20" rx="4" stroke={strokeColor} strokeWidth="2" />
          <path
            d="M8.5 18 H12 V10 H16.5 V18 H21 V10 H24"
            stroke={strokeColor}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line x1="28" y1="14" x2="38" y2="14" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'DFF':
      return (
        <svg viewBox="0 0 56 36" className={className} width={width} height={height} fill="none" aria-hidden="true">
          <rect x="13" y="4" width="30" height="28" rx="4" stroke={strokeColor} strokeWidth="2.1" />
          <path d="M13 15 L19 18 L13 21" stroke={strokeColor} strokeWidth="1.8" strokeLinejoin="round" />
          <line x1="3" y1="10" x2="13" y2="10" stroke={strokeColor} strokeWidth="1.9" strokeLinecap="round" />
          <line x1="3" y1="18" x2="13" y2="18" stroke={strokeColor} strokeWidth="1.9" strokeLinecap="round" />
          <line x1="3" y1="26" x2="13" y2="26" stroke={strokeColor} strokeWidth="1.9" strokeLinecap="round" />
          <line x1="43" y1="12" x2="53" y2="12" stroke={strokeColor} strokeWidth="1.9" strokeLinecap="round" />
          <line x1="43" y1="24" x2="53" y2="24" stroke={strokeColor} strokeWidth="1.9" strokeLinecap="round" />
          <text x="31" y="21" textAnchor="middle" fill={strokeColor} fontSize="10" fontWeight="700">
            FF
          </text>
        </svg>
      );
    case 'MUX2':
      return (
        <svg viewBox="0 0 56 36" className={className} width={width} height={height} fill="none" aria-hidden="true">
          <path
            d="M14 4 L42 10 V26 L14 32 Z"
            stroke={strokeColor}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <line x1="3" y1="11" x2="14" y2="11" stroke={strokeColor} strokeWidth="1.9" strokeLinecap="round" />
          <line x1="3" y1="18" x2="14" y2="18" stroke={strokeColor} strokeWidth="1.9" strokeLinecap="round" />
          <line x1="3" y1="26" x2="14" y2="26" stroke={strokeColor} strokeWidth="1.9" strokeLinecap="round" />
          <line x1="42" y1="18" x2="53" y2="18" stroke={strokeColor} strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'ADDER':
      return (
        <svg viewBox="0 0 56 36" className={className} width={width} height={height} fill="none" aria-hidden="true">
          <rect x="13" y="4" width="30" height="28" rx="4" stroke={strokeColor} strokeWidth="2.1" />
          <path d="M28 12 V24 M22 18 H34" stroke={strokeColor} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="3" y1="10" x2="13" y2="10" stroke={strokeColor} strokeWidth="1.9" strokeLinecap="round" />
          <line x1="3" y1="18" x2="13" y2="18" stroke={strokeColor} strokeWidth="1.9" strokeLinecap="round" />
          <line x1="3" y1="26" x2="13" y2="26" stroke={strokeColor} strokeWidth="1.9" strokeLinecap="round" />
          <line x1="43" y1="12" x2="53" y2="12" stroke={strokeColor} strokeWidth="1.9" strokeLinecap="round" />
          <line x1="43" y1="24" x2="53" y2="24" stroke={strokeColor} strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'CUSTOM':
      return (
        <svg viewBox="0 0 56 36" className={className} width={width} height={height} fill="none" aria-hidden="true">
          <rect
            x="14"
            y="5"
            width="28"
            height="26"
            rx="4"
            stroke={strokeColor}
            strokeWidth="2.2"
          />
          <rect
            x="21"
            y="12"
            width="14"
            height="12"
            rx="2"
            stroke={strokeColor}
            strokeWidth="1.6"
          />
          <line x1="4" y1="12" x2="14" y2="12" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
          <line x1="4" y1="24" x2="14" y2="24" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
          <line x1="42" y1="12" x2="52" y2="12" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
          <line x1="42" y1="24" x2="52" y2="24" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'LEDMATRIX':
      return (
        <svg viewBox="0 0 40 28" className={className} width={width} height={height} fill="none" aria-hidden="true">
          <rect x="9" y="3" width="22" height="22" rx="3" stroke={strokeColor} strokeWidth="1.9" />
          <circle cx="14.5" cy="8.5" r="1.5" fill={strokeColor} />
          <circle cx="20" cy="8.5" r="1.5" fill={strokeColor} opacity="0.4" />
          <circle cx="25.5" cy="8.5" r="1.5" fill={strokeColor} />
          <circle cx="14.5" cy="14" r="1.5" fill={strokeColor} opacity="0.4" />
          <circle cx="20" cy="14" r="1.5" fill={strokeColor} />
          <circle cx="25.5" cy="14" r="1.5" fill={strokeColor} />
          <circle cx="14.5" cy="19.5" r="1.5" fill={strokeColor} />
          <circle cx="20" cy="19.5" r="1.5" fill={strokeColor} />
          <circle cx="25.5" cy="19.5" r="1.5" fill={strokeColor} opacity="0.4" />
        </svg>
      );
    case 'REG4':
      return (
        <svg viewBox="0 0 56 36" className={className} width={width} height={height} fill="none" aria-hidden="true">
          <rect x="12" y="4" width="32" height="28" rx="4" stroke={strokeColor} strokeWidth="2.1" />
          <path d="M12 22 L18 25 L12 28" stroke={strokeColor} strokeWidth="1.7" strokeLinejoin="round" />
          <line x1="3" y1="10" x2="12" y2="10" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
          <line x1="3" y1="17" x2="12" y2="17" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
          <line x1="3" y1="25" x2="12" y2="25" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
          <line x1="44" y1="11" x2="53" y2="11" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
          <line x1="44" y1="23" x2="53" y2="23" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
          <text x="29" y="20" textAnchor="middle" fill={strokeColor} fontSize="9.5" fontWeight="700">
            R4
          </text>
        </svg>
      );
    case 'ROM16':
      return (
        <svg viewBox="0 0 56 36" className={className} width={width} height={height} fill="none" aria-hidden="true">
          <rect x="12" y="4" width="32" height="28" rx="4" stroke={strokeColor} strokeWidth="2.1" />
          <line x1="3" y1="12" x2="12" y2="12" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
          <line x1="3" y1="24" x2="12" y2="24" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
          <line x1="44" y1="9" x2="53" y2="9" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
          <line x1="44" y1="18" x2="53" y2="18" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
          <line x1="44" y1="27" x2="53" y2="27" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
          <text x="28" y="21" textAnchor="middle" fill={strokeColor} fontSize="8.5" fontWeight="700">
            ROM
          </text>
        </svg>
      );
    case 'ALU4':
      return (
        <svg viewBox="0 0 56 36" className={className} width={width} height={height} fill="none" aria-hidden="true">
          <path
            d="M12 4 L44 10 V26 L12 32 V21 L18 18 L12 15 Z"
            stroke={strokeColor}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <line x1="3" y1="10" x2="12" y2="10" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
          <line x1="3" y1="26" x2="12" y2="26" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
          <line x1="44" y1="18" x2="53" y2="18" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
          <text x="31" y="20.5" textAnchor="middle" fill={strokeColor} fontSize="8" fontWeight="700">
            ALU
          </text>
        </svg>
      );
    case 'DEC24':
      return (
        <svg viewBox="0 0 56 36" className={className} width={width} height={height} fill="none" aria-hidden="true">
          <path
            d="M14 9 L42 4 V32 L14 27 Z"
            stroke={strokeColor}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <line x1="3" y1="14" x2="14" y2="14" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
          <line x1="3" y1="22" x2="14" y2="22" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
          <line x1="42" y1="9" x2="53" y2="9" stroke={strokeColor} strokeWidth="1.7" strokeLinecap="round" />
          <line x1="42" y1="15" x2="53" y2="15" stroke={strokeColor} strokeWidth="1.7" strokeLinecap="round" />
          <line x1="42" y1="21" x2="53" y2="21" stroke={strokeColor} strokeWidth="1.7" strokeLinecap="round" />
          <line x1="42" y1="27" x2="53" y2="27" stroke={strokeColor} strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      );
    case 'REROUTE':
      return (
        <svg viewBox="0 0 56 36" className={className} width={width} height={height} fill="none" aria-hidden="true">
          <line x1="4" y1="18" x2="21" y2="18" stroke={strokeColor} strokeWidth="2.2" strokeLinecap="round" />
          <path
            d="M 29 18 C 36 18, 39 10, 52 10"
            stroke={strokeColor}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <path
            d="M 29 18 C 36 18, 39 26, 52 26"
            stroke={strokeColor}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <circle cx="25" cy="18" r="5.2" fill={strokeColor} opacity="0.2" />
          <circle cx="25" cy="18" r="4.6" stroke={strokeColor} strokeWidth="2.2" />
          <circle cx="25" cy="18" r="1.8" fill={strokeColor} />
        </svg>
      );
  }
}
