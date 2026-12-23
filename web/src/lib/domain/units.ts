// Port of ios/Gym 2.0/Core/Domain/Units.swift

import { UnitSystem } from "@/types/models";
import { appLocale, leftToRight, roundHalfAwayFromZero } from "./format";
import { printfFixed } from "./printf";

const KILOGRAMS_PER_POUND = 0.45359237;
const METERS_PER_FOOT = 0.3048;
const FEET_PER_MILE = 5280;

/** The unit of a user setting, metric if it was never set (like UserSettings.swift). */
export function unitOrMetric(unit: UnitSystem | null | undefined): UnitSystem {
  return unit === UnitSystem.imperial ? UnitSystem.imperial : UnitSystem.metric;
}

export function weightSymbol(unit: UnitSystem): string {
  return unit === UnitSystem.metric ? "kg" : "lbs";
}

export function distanceSymbol(unit: UnitSystem): string {
  return unit === UnitSystem.metric ? "m" : "ft";
}

export function weightFromKilograms(kilograms: number, unit: UnitSystem): number {
  return unit === UnitSystem.metric ? kilograms : kilograms / KILOGRAMS_PER_POUND;
}

export function kilogramsFromWeight(weight: number, unit: UnitSystem): number {
  return unit === UnitSystem.metric ? weight : weight * KILOGRAMS_PER_POUND;
}

/** For a weight the user typed: rounded to a tenth of the unit, which is what the fields show afterwards */
export function kilogramsFromEnteredWeight(weight: number, unit: UnitSystem): number {
  return kilogramsFromWeight(roundHalfAwayFromZero(weight * 10) / 10, unit);
}

/**
 * Rounded to two decimals, as the server stores weights, which keeps every tenth of a pound. Stored like this from the
 * start, so that the same weight in pounds is equal before and after a sync, e.g. for the personal records.
 */
export function storedKilograms(kilograms: number): number {
  return roundHalfAwayFromZero(kilograms * 100) / 100;
}

export function distanceFromMeters(meters: number, unit: UnitSystem): number {
  return unit === UnitSystem.metric ? meters : meters / METERS_PER_FOOT;
}

export function metersFromDistance(distance: number, unit: UnitSystem): number {
  return unit === UnitSystem.metric ? distance : distance * METERS_PER_FOOT;
}

// MARK: - Formatting

const separators = new Map<string, string>();

/** The decimal separator of a locale: a comma in German (Germany), a point in German (Switzerland) */
function decimalSeparator(locale: string): string {
  let separator = separators.get(locale);
  if (separator === undefined) {
    separator = new Intl.NumberFormat(locale).formatToParts(1.5).find((part) => part.type === "decimal")?.value ?? ".";
    separators.set(locale, separator);
  }
  return separator;
}

/** Always `decimals` decimals with the separator of the locale, e.g. "50.0" (UnitSystem.fixed) */
export function formatFixed(value: number, decimals: number, locale: string = appLocale()): string {
  return printfFixed(value, decimals).replace(".", decimalSeparator(locale));
}

/** e.g. "50.0 kg" */
export function formatWeight(kilograms: number, unit: UnitSystem, locale?: string): string {
  return leftToRight(`${formatFixed(weightFromKilograms(kilograms, unit), 1, locale)} ${weightSymbol(unit)}`);
}

/** e.g. "400 m" or "1312.3 ft", from 1 km or 1 mile upwards "42.2 km" or "26.2 mi" */
export function formatDistance(meters: number, unit: UnitSystem, locale?: string): string {
  const value = distanceFromMeters(meters, unit);
  if (unit === UnitSystem.metric && value >= 1000) {
    return leftToRight(`${formatNumber(value / 1000, 2, locale)} km`);
  }
  if (unit === UnitSystem.imperial && value >= FEET_PER_MILE) {
    return leftToRight(`${formatNumber(value / FEET_PER_MILE, 2, locale)} mi`);
  }
  return leftToRight(`${formatNumber(value, 1, locale)} ${distanceSymbol(unit)}`);
}

/** A sum of reps x weight, shortened with k and M, e.g. "12.5k kg" */
export function formatVolume(kilograms: number, unit: UnitSystem, locale?: string): string {
  const volume = weightFromKilograms(kilograms, unit);
  let text: string;
  if (volume < 1000) {
    text = formatFixed(volume, 0, locale);
  } else if (volume < 1_000_000) {
    text = `${formatFixed(volume / 1000, 1, locale)}k`;
  } else {
    text = `${formatFixed(volume / 1_000_000, 2, locale)}M`;
  }
  return leftToRight(`${text} ${weightSymbol(unit)}`);
}

/**
 * Also for input fields: at most `maxDecimals` decimals without trailing zeros, with the separator of the locale, e.g.
 * "80" or "80.5" (UnitSystem.number). Files use swiftNumber (workout-file.ts), always with a point.
 */
export function formatNumber(value: number, maxDecimals: number, locale: string = appLocale()): string {
  // printf rounds an exact tie to the even digit (6.25 → "6.2"), toFixed away from zero
  let text = printfFixed(value, maxDecimals);
  if (text.includes(".")) {
    text = text.replace(/0+$/, "").replace(/\.$/, "");
  }
  // Deliberately differs from Swift, which shows "-0" for small negative values (e.g. -0.04)
  return text === "-0" ? "0" : text.replace(".", decimalSeparator(locale));
}
