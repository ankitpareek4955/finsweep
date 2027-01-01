import React from 'react';

interface AppLogoProps {
  size?: number;
  className?: string;
}

/**
 * Custom FinSweep tap-to-pay smartphone app icon with INR Rupee (₹) and
 * matte lime (#A3F055) checkmark badge.
 */
export const AppLogo: React.FC<AppLogoProps> = ({ size = 36, className = '' }) => (
  <svg
    viewBox="0 0 512 512"
    width={size}
    height={size}
    className={`shrink-0 ${className}`}
    role="img"
    aria-label="FinSweep"
  >
    <rect x="0" y="0" width="512" height="512" rx="112" fill="#141416" />
    <rect
      x="12"
      y="12"
      width="488"
      height="488"
      rx="102"
      fill="none"
      stroke="#2E2E35"
      strokeWidth="10"
    />

    {/* Action/tap snap marks */}
    <g stroke="#A3F055" strokeWidth="18" strokeLinecap="round">
      <line x1="122" y1="120" x2="150" y2="152" />
      <line x1="168" y1="92" x2="178" y2="132" />
      <line x1="210" y1="112" x2="196" y2="148" />
    </g>

    {/* Tapping hand */}
    <path
      d="M142 362 L120 302 C110 276 116 254 134 248 C148 243 160 254 166 268 L194 188 C200 170 218 164 232 170 C246 176 250 194 243 210 L214 276 L218 282 C228 272 246 276 248 292 L248 336 C248 366 226 392 196 398 L168 402 C154 390 146 376 142 362 Z"
      fill="#1F1F23"
      stroke="#FFFFFF"
      strokeWidth="18"
      strokeLinejoin="round"
      strokeLinecap="round"
    />

    {/* Smartphone */}
    <rect
      x="248"
      y="84"
      width="176"
      height="344"
      rx="32"
      fill="#0B0B0C"
      stroke="#FFFFFF"
      strokeWidth="18"
    />
    <path
      d="M298 84 H374 V104 C374 114 364 122 352 122 H320 C308 122 298 114 298 104 Z"
      fill="#26262A"
      stroke="#FFFFFF"
      strokeWidth="12"
      strokeLinejoin="round"
    />

    {/* INR Rupee ₹ */}
    <g
      fill="none"
      stroke="#FFFFFF"
      strokeWidth="18"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="304" y1="168" x2="368" y2="168" />
      <line x1="304" y1="198" x2="368" y2="198" />
      <path d="M322 168 H340 C356 168 360 182 356 198 C352 214 334 220 312 220 L356 264" />
    </g>

    {/* Lime checkmark circle */}
    <circle
      cx="336"
      cy="342"
      r="48"
      fill="#A3F055"
      fillOpacity="0.22"
      stroke="#A3F055"
      strokeWidth="16"
    />
    <path
      d="M314 342 L330 358 L360 325"
      fill="none"
      stroke="#A3F055"
      strokeWidth="17"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
