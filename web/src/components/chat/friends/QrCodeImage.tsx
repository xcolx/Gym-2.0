"use client";

import { useId, useMemo } from "react";

import { encodeQrCode, isDarkEnoughForQrCode, isFinderModule } from "@/lib/domain/qr-code";

/** The modules of light around the code, so that scanners find its edge */
const QUIET_ZONE = 3;
/** The diameter of the logo in the middle, relative to the side of the code */
const LOGO_DIAMETER = 0.24;
const DARK = "#111111";

/**
 * Port of QRCodeImage.swift: the QR code of the text with round dots, rounded finder patterns in the app color and the
 * app icon in a circle in the middle. The highest error correction (H, 30 %) makes up for the covered modules. Always
 * dark on white, also in the dark appearance, since not every scanner reads inverted codes.
 */
export function QrCodeImage({
  text,
  color,
  label,
  className = "block h-auto w-full",
}: {
  text: string;
  color: string;
  label: string;
  /** The size, the code is the largest square that fits */
  className?: string;
}) {
  const clipId = useId();
  const qr = useMemo(() => encodeQrCode(text, "H"), [text]);
  if (!qr) return null;

  const { size, modules } = qr;
  const side = size + QUIET_ZONE * 2;
  const center = side / 2;
  const logoRadius = (size * LOGO_DIAMETER) / 2;
  const eyeColor = isDarkEnoughForQrCode(color) ? color : DARK;

  const dots: string[] = [];
  modules.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (!dark || isFinderModule(size, x, y)) return;
      const cx = x + QUIET_ZONE + 0.5;
      const cy = y + QUIET_ZONE + 0.5;
      // The modules below the logo are left out, so it doesn't sit on cut dots
      if (Math.hypot(cx - center, cy - center) < logoRadius + 0.7) return;
      // A circle as two arcs, all dots in one path
      dots.push(`M${cx - 0.45} ${cy}a0.45 0.45 0 1 0 0.9 0a0.45 0.45 0 1 0 -0.9 0`);
    }),
  );

  const eyes = [
    [0, 0],
    [size - 7, 0],
    [0, size - 7],
  ].map(([x, y]) => [x + QUIET_ZONE, y + QUIET_ZONE]);

  return (
    <svg viewBox={`0 0 ${side} ${side}`} role="img" aria-label={label} className={className}>
      <rect width={side} height={side} rx={side * 0.06} fill="#ffffff" />
      <path d={dots.join("")} fill={DARK} />
      {eyes.map(([x, y]) => (
        <g key={`${x},${y}`} fill={eyeColor}>
          <rect x={x + 0.5} y={y + 0.5} width={6} height={6} rx={2} fill="none" stroke={eyeColor} strokeWidth={1} />
          <rect x={x + 2} y={y + 2} width={3} height={3} rx={1} />
        </g>
      ))}
      <clipPath id={clipId}>
        <circle cx={center} cy={center} r={logoRadius - 0.6} />
      </clipPath>
      {/* The round logo with a white ring and a thin ring in the app color around it */}
      <circle cx={center} cy={center} r={logoRadius} fill="#ffffff" />
      <circle cx={center} cy={center} r={logoRadius - 0.6} fill="#000000" />
      <image
        href="/icons/icon-512.png"
        x={center - (logoRadius - 0.6) * 0.92}
        y={center - (logoRadius - 0.6) * 0.92}
        width={(logoRadius - 0.6) * 1.84}
        height={(logoRadius - 0.6) * 1.84}
        clipPath={`url(#${clipId})`}
      />
      <circle cx={center} cy={center} r={logoRadius - 0.6} fill="none" stroke={eyeColor} strokeWidth={0.25} />
    </svg>
  );
}
