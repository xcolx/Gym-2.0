// Port of the text handling of ios/Gym 2.0/Features/Workout/Sets/NumberInsertView.swift

import type { SetMetric, UnitSystem } from "@/types/models";
import { t } from "@/lib/i18n";
import { SET_METRIC_RANGES, isInRange } from "./set-metric";
import { formatSetTime } from "./stats";
import { distanceFromMeters, distanceSymbol, formatNumber, kilogramsFromEnteredWeight, metersFromDistance, weightFromKilograms, weightSymbol } from "./units";
import { withLatinDigits } from "./format";

export interface SetInputUnits {
  weightUnit: UnitSystem;
  distanceUnit: UnitSystem;
}

/** The column header of a metric, e.g. "Reps" or "kg" */
export function setInputHeader(metric: SetMetric, units: SetInputUnits): string {
  switch (metric) {
    case "reps":
      return t`Reps`;
    case "weights":
      return weightSymbol(units.weightUnit);
    case "time":
      return t`Time`;
    case "intensity":
      return t`Level`;
    case "distance":
      return distanceSymbol(units.distanceUnit);
  }
}

export function setInputPlaceholder(metric: SetMetric): string {
  return metric === "time" ? "m.ss" : "";
}

/** The keyboard of the field: digits only for reps, digits with a decimal separator otherwise */
export function setInputMode(metric: SetMetric): "numeric" | "decimal" {
  return metric === "reps" ? "numeric" : "decimal";
}

const INTEGER = /^[+-]?\d+$/;
const DECIMAL = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;

function parseDecimal(text: string): number | null {
  return DECIMAL.test(text) ? Number(text) : null;
}

/**
 * Seconds of a typed time. Without a point the number are seconds, "90" is 1:30. With a point it are minutes and
 * seconds, "5.59" is 5:59, "0.1" is 0:10 and seconds from 60 carry over, "8.79" is 9:19. A formatted time like "1:30"
 * or "1:00:00" is read too. Null if the text is no time.
 */
export function secondsFromText(text: string): number | null {
  const separator = text.includes(":") ? ":" : ".";
  const parts = text.split(separator);
  if (!parts.every((part) => /^[0-9]*$/.test(part))) return null;
  const int = (part: string) => (part === "" ? 0 : Number(part));

  if (separator === ":") {
    if (parts.length > 3) return null;
    return parts.reduce((total, part) => total * 60 + int(part), 0);
  }
  if (parts.length > 2) return null;
  const first = int(parts[0]);
  if (parts.length < 2) return first;
  // the digits after the point are the seconds like decimals, so one digit are tens of seconds
  const secondsText = parts[1];
  if (secondsText.length > 2) return null;
  const seconds = int(secondsText) * (secondsText.length === 1 ? 10 : 1);
  return first * 60 + seconds;
}

/**
 * Whether the text is empty, or only the first character of a value: the sign of an intensity or the point of a time.
 * Then no value is entered, which is not the same as 0.
 */
export function isWithoutValue(text: string, metric: SetMetric): boolean {
  const trimmed = withLatinDigits(text).trim();
  if (trimmed === "") return true;
  if (metric === "intensity") return trimmed === "-";
  return metric === "time" && [".", ",", ":"].includes(trimmed);
}

/**
 * The value of a typed text in the stored unit, null if the text is invalid (see `isWithoutValue` for an empty one). A
 * comma (e.g. of a German keyboard) is read as point, "'" are ignored. Weights are rounded to a tenth of the unit.
 */
export function parseSetInput(text: string, metric: SetMetric, units: SetInputUnits): number | null {
  const cleaned = withLatinDigits(text).trim().replaceAll(",", ".").replaceAll("'", "");
  switch (metric) {
    case "reps":
      return INTEGER.test(cleaned) ? Number(cleaned) : null;
    case "weights": {
      const weight = parseDecimal(cleaned);
      return weight === null ? null : kilogramsFromEnteredWeight(weight, units.weightUnit);
    }
    case "time":
      return secondsFromText(cleaned);
    case "intensity":
      return parseDecimal(cleaned);
    case "distance": {
      const distance = parseDecimal(cleaned);
      return distance === null ? null : metersFromDistance(distance, units.distanceUnit);
    }
  }
}

/** e.g. "10000.5" as "10'000.5", numbers below 1000 stay the same */
export function groupThousands(number: string): string {
  // a comma in German
  const separator = number.search(/[.,]/);
  const integer = separator < 0 ? number : number.slice(0, separator);
  const negative = integer.startsWith("-");
  let digits = negative ? integer.slice(1) : integer;
  const groups: string[] = [];
  while (digits.length > 3) {
    groups.unshift(digits.slice(-3));
    digits = digits.slice(0, -3);
  }
  groups.unshift(digits);
  const grouped = (negative ? "-" : "") + groups.join("'");
  return separator < 0 ? grouped : grouped + number.slice(separator);
}

/** The text of a stored value in the unit the user picked, e.g. "80.5" or "1:30" */
export function formatSetInput(value: number, metric: SetMetric, units: SetInputUnits): string {
  switch (metric) {
    case "reps":
      return String(Math.trunc(value));
    case "weights":
      return formatNumber(weightFromKilograms(value, units.weightUnit), 1);
    case "time":
      return formatSetTime(Math.trunc(value));
    case "intensity":
      return formatNumber(value, 2);
    case "distance":
      return groupThousands(formatNumber(distanceFromMeters(value, units.distanceUnit), 1));
  }
}

/** What a field shows when it isn't edited: the formatted value (also 0), nothing if no value was entered */
export function displaySetInput(value: number | null, metric: SetMetric, units: SetInputUnits): string {
  return value === null ? "" : formatSetInput(value, metric, units);
}

type SetInputChange =
  /** Store the value (stored unit, null to remove it), the field keeps the typed text */
  | { kind: "set"; value: number | null }
  /** Nothing to store, e.g. "80." while 80 is stored, or a partial input like "-" */
  | { kind: "keep" }
  /** Invalid or out of range: the field shows the stored value again */
  | { kind: "revert" };

/**
 * What a typed text does (NumberInsertView.textChanged): a valid value in range is stored unless it is the value
 * already shown, an empty text removes the value, anything else shows the stored value again. `stored` is null if no
 * value was entered.
 */
export function setInputChange(text: string, metric: SetMetric, stored: number | null, units: SetInputUnits): SetInputChange {
  if (isWithoutValue(text, metric)) return stored === null ? { kind: "keep" } : { kind: "set", value: null };
  const value = parseSetInput(text, metric, units);
  if (value === null || !Number.isFinite(value) || !isInRange(value, SET_METRIC_RANGES[metric])) return { kind: "revert" };
  // Not set again for the value that is shown, e.g. right after it was formatted
  if (stored !== null && parseSetInput(formatSetInput(stored, metric, units), metric, units) === value) return { kind: "keep" };
  // "-0" on the way to "-0.5" is 0
  return { kind: "set", value: value === 0 ? 0 : value };
}

/** "-" added to or removed from the start of the text (the "±" key of the intensity) */
export function toggleSign(text: string): string {
  return text.startsWith("-") ? text.slice(1) : `-${text}`;
}
