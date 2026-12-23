"use client";

// The SwiftUI controls shared by every tab

import { LoaderCircle, Minus, Plus } from "lucide-react";
import { t } from "@/lib/i18n";

/**
 * `Toggle` with a hidden label: the iOS switch, in the app color when on (MainView tints the whole app with it).
 * `label` is for screen readers.
 */
export function Switch({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      // A 44 px touch target without making the row higher
      className="relative flex h-[31px] shrink-0 items-center after:absolute after:-inset-[7px] after:content-[''] disabled:opacity-50"
    >
      <span
        className={`relative inline-block h-[31px] w-[51px] rounded-full transition-colors duration-200 ${
          checked ? "bg-app" : "bg-[#e9e9ea] dark:bg-[#39393d]"
        }`}
      >
        <span
          className={`absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-[0_3px_8px_rgba(0,0,0,0.15),0_1px_1px_rgba(0,0,0,0.16)] transition-[left,right] duration-200 ${
            checked ? "inset-s-[22px]" : "inset-s-[2px]"
          }`}
        />
      </span>
    </button>
  );
}

/**
 * `Stepper` without its label: the minus and plus buttons of iOS in one capsule, each disabled at its end of the range.
 * `label` names the value for screen readers, e.g. "Training cycle".
 */
export function Stepper({
  value,
  onChange,
  min,
  max,
  label,
}: {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  label: string;
}) {
  const button =
    "flex h-8 w-[46px] items-center justify-center active:bg-field/60 disabled:text-secondary-label/60 disabled:active:bg-transparent";
  return (
    <span role="group" aria-label={label} className="flex shrink-0 items-center rounded-lg bg-field/40">
      <button type="button" aria-label={t`Decrease ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)} className={`${button} rounded-l-lg`}>
        <Minus size={16} strokeWidth={2.5} aria-hidden />
      </button>
      <span className="h-4 w-px bg-separator" aria-hidden />
      <button type="button" aria-label={t`Increase ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)} className={`${button} rounded-r-lg`}>
        <Plus size={16} strokeWidth={2.5} aria-hidden />
      </button>
    </span>
  );
}

/** `ProgressView()`: a small spinning indicator */
export function Spinner({ size = 20, className = "" }: { size?: number; className?: string }) {
  return <LoaderCircle size={size} className={`shrink-0 animate-spin text-secondary-label ${className}`} aria-label={t`Loading`} role="progressbar" />;
}
