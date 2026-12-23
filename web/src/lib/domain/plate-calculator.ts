// Port of ios/Gym 2.0/Core/Domain/PlateCalculator.swift and the list helpers of PlateSet+Helpers.swift.
//
// Which plates to load onto each side of a barbell for a weight. Each side gets at most half of every plate of the
// set. If the weight can't be loaded exactly, it's the closest weight that can (the lower one of two equally close),
// with the fewest plates, the heaviest ones preferred.
//
// Calculated in the unit the user picked, in hundredths of it: a set entered in pounds is stored in kilograms, and its
// 45 lbs plates should still add up to exactly 135 lbs.

import type { LocalId, Plate, PlateSet, UnitSystem } from "@/types/models";
import { DEFAULT_PLATE_COUNT, MAX_PLATE_COUNT, MIN_PLATE_COUNT } from "@/lib/api/mapping";
import { t } from "@/lib/i18n";
import { formatNumber, kilogramsFromWeight, weightFromKilograms, weightSymbol } from "./units";
import { withLatinDigits } from "./format";

export interface PlateLoading {
  /** The plates for one side of the bar, heaviest first (innermost first) */
  platesPerSide: Plate[];
  /** The bar with the plates on both sides, in the unit of the calculation */
  total: number;
  /** Whether `total` is the requested weight */
  isExact: boolean;
}

/** Until the plate sets were loaded: the public "Olympic Men's Barbell" (V10__add_plate_sets.sql), in kilograms */
export const DEFAULT_PLATE_SET_NAME = "Olympic Men's Barbell";
export const DEFAULT_DEADWEIGHT = 20;
export const DEFAULT_PLATES: readonly Plate[] = [
  { color: "#E31B23", weight: 25, count: 2 },
  { color: "#0066CC", weight: 20, count: 2 },
  { color: "#FFD700", weight: 15, count: 2 },
  { color: "#009E49", weight: 10, count: 2 },
  { color: "#FFFFFF", weight: 5, count: 2 },
  { color: "#E31B23", weight: 2.5, count: 2 },
  { color: "#0066CC", weight: 2, count: 2 },
  { color: "#FFD700", weight: 1.5, count: 2 },
  { color: "#009E49", weight: 1, count: 2 },
  { color: "#FFFFFF", weight: 0.5, count: 2 },
];

/** The limits of the server (backend/app/schemas/plate_sets.py) */
export const MAX_PLATES = 20;
export const MAX_OWN_PLATE_SETS = 20;
export const MAX_DEADWEIGHT = 200;
export const MAX_PLATE_WEIGHT = 100;
export const MAX_PLATE_SET_NAME_LENGTH = 25;

/** The weights are calculated in these steps of the unit */
const STEPS_PER_UNIT = 100;
/** Per side, so that a typo like 10000 doesn't calculate for long */
const MAX_UNITS_PER_SIDE = 100_000;

const steps = (weight: number) => Math.round(weight * STEPS_PER_UNIT);
const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/** `target` and the result (also the weights of its plates) in `unit`, the deadweight and the plates in kilograms */
export function loadPlateSet(
  target: number,
  plateSet: { deadweight: number; plates: readonly Plate[] },
  unit: UnitSystem,
): PlateLoading {
  const plates = plateSet.plates.map((plate) => ({ ...plate, weight: weightFromKilograms(plate.weight, unit) }));
  return loadPlates(target, weightFromKilograms(plateSet.deadweight, unit), plates);
}

/** How many of the plate can go on each side of the bar */
export function platesPerSide(plate: Plate): number {
  return Math.floor((plate.count ?? DEFAULT_PLATE_COUNT) / 2);
}

/** Everything in the same unit */
export function loadPlates(target: number, bar: number, plates: readonly Plate[]): PlateLoading {
  const barSteps = steps(bar);
  // Each weight once, the first color wins
  const seen = new Set<number>();
  const usable = plates
    // The weights of the result in the steps of the calculation, e.g. 45 instead of 45.0008 lbs
    .map((plate) => ({ plate: { ...plate, weight: steps(plate.weight) / STEPS_PER_UNIT }, steps: steps(plate.weight) }))
    .filter((entry) => {
      if (entry.steps <= 0 || seen.has(entry.steps)) return false;
      seen.add(entry.steps);
      return platesPerSide(entry.plate) > 0;
    })
    .sort((a, b) => b.steps - a.steps);

  // Twice the weight per side, so that an odd number of steps stays exact
  const wantedTwice = steps(target) - barSteps;
  if (wantedTwice <= 0 || usable.length === 0) {
    return { platesPerSide: [], total: bar, isExact: wantedTwice === 0 };
  }

  // Every sum of plates is a multiple of the greatest common divisor of their weights
  const unitSteps = usable.map((entry) => entry.steps).reduce(gcd, 0);
  const plateUnits = usable.map((entry) => entry.steps / unitSteps);
  const available = usable.reduce((sum, entry, index) => sum + plateUnits[index] * platesPerSide(entry.plate), 0);
  // Up to a plate more than half the weight, the closest sum can be above it, and at most all plates
  const limit = Math.min(
    Math.floor((Math.floor(wantedTwice / 2) + usable[0].steps) / unitSteps),
    available,
    MAX_UNITS_PER_SIDE,
  );

  // The plates of a side in bundles of 1, 2, 4, ... of the same plate, which add up to any number of it up to its
  // count per side. The lightest first, so that the heaviest are decided last and win a tie.
  const bundles: { index: number; copies: number }[] = [];
  for (let index = usable.length - 1; index >= 0; index--) {
    let left = platesPerSide(usable[index].plate);
    for (let copies = 1; left > 0; copies *= 2) {
      const taken = Math.min(copies, left);
      bundles.push({ index, copies: taken });
      left -= taken;
    }
  }

  // fewest[n]: the fewest plates that add up to n units, -1 if no plates do. takes[b][n]: whether the fewest plates
  // for n with the bundles up to b use bundle b.
  const fewest = new Int32Array(limit + 1).fill(-1);
  fewest[0] = 0;
  const takes = bundles.map((bundle) => {
    const take = new Uint8Array(limit + 1);
    const units = plateUnits[bundle.index] * bundle.copies;
    for (let sum = limit; sum >= units; sum--) {
      const before = fewest[sum - units];
      if (before < 0) continue;
      const count = before + bundle.copies;
      if (fewest[sum] < 0 || count <= fewest[sum]) {
        fewest[sum] = count;
        take[sum] = 1;
      }
    }
    return take;
  });

  // The closest sum, the lower one of two equally close
  let best = 0;
  for (let sum = 0; sum <= limit; sum++) {
    if (fewest[sum] < 0) continue;
    if (Math.abs(2 * sum * unitSteps - wantedTwice) < Math.abs(2 * best * unitSteps - wantedTwice)) best = sum;
  }

  // The bundles of that sum, the last one first
  const counts = new Array<number>(usable.length).fill(0);
  let remaining = best;
  for (let b = bundles.length - 1; b >= 0 && remaining > 0; b--) {
    if (!takes[b][remaining]) continue;
    counts[bundles[b].index] += bundles[b].copies;
    remaining -= plateUnits[bundles[b].index] * bundles[b].copies;
  }
  // Heaviest first (innermost first)
  const platesPerSideResult = usable.flatMap((entry, index) => Array<Plate>(counts[index]).fill(entry.plate));

  const loadedSteps = barSteps + 2 * best * unitSteps;
  return { platesPerSide: platesPerSideResult, total: loadedSteps / STEPS_PER_UNIT, isExact: loadedSteps === steps(target) };
}

// MARK: - Lists

/** The order of the lists: the public sets first, then the own ones in the order they were created */
export function sortPlateSets(sets: readonly PlateSet[]): PlateSet[] {
  return [...sets].sort((a, b) => {
    if (a.isPublic !== b.isPublic) return a.isPublic ? -1 : 1;
    if (a.serverId !== null && b.serverId !== null) return a.serverId - b.serverId;
    if (a.serverId !== null) return -1;
    if (b.serverId !== null) return 1;
    return a.createdAt.getTime() - b.createdAt.getTime();
  });
}

/** The selected set, or the default if none is selected (or it was deleted): the first public set */
export function currentPlateSet(sets: readonly PlateSet[], selected: LocalId | null | undefined): PlateSet | null {
  const sorted = sortPlateSets(sets);
  return sorted.find((plateSet) => plateSet.id === selected) ?? sorted[0] ?? null;
}

// MARK: - The editor

/** A plate as it is edited: the weight as typed, in the user's unit */
export interface PlateDraft {
  key: string;
  /** Hex code like "#E31B23" */
  color: string;
  weight: string;
  /** For both sides together, MIN_PLATE_COUNT to MAX_PLATE_COUNT */
  count: number;
}

/** What the editor saves, weights in kilograms */
export interface PlateSetValues {
  name: string;
  deadweight: number;
  plates: Plate[];
}

export interface PlateSetDraftCheck {
  /** null while something is invalid */
  values: PlateSetValues | null;
  /** The message below the name and the bar */
  barProblem: string | null;
  /** The message below the plates */
  platesProblem: string | null;
  /** Whether the weight of the bar or of the plate at an index is invalid, shown in red */
  invalidDeadweight: boolean;
  invalidPlates: boolean[];
}

/** A weight in the user's unit as kilograms like the server stores them (grams), null if it isn't a number */
function enteredKilograms(text: string, unit: UnitSystem): number | null {
  const trimmed = withLatinDigits(text).trim().replace(",", ".");
  if (trimmed === "" || !/^\d*\.?\d*$/.test(trimmed)) return null;
  const value = Number(trimmed);
  if (!Number.isFinite(value)) return null;
  return Math.round(kilogramsFromWeight(value, unit) * 1000) / 1000;
}

const formatLimit = (kilograms: number, unit: UnitSystem) => formatNumber(weightFromKilograms(kilograms, unit), 2);

/** The rules of the server (backend/app/schemas/plate_sets.py), like `PlateSetEditor.isValid` */
export function checkPlateSetDraft(
  draft: { name: string; deadweight: string; plates: readonly PlateDraft[] },
  unit: UnitSystem,
): PlateSetDraftCheck {
  const name = draft.name.trim();
  const deadweight = enteredKilograms(draft.deadweight, unit);
  const invalidDeadweight = deadweight === null || deadweight < 0 || deadweight > MAX_DEADWEIGHT;
  const plates = draft.plates.map((plate) => enteredKilograms(plate.weight, unit));
  const invalidPlates = plates.map((weight) => weight === null || weight <= 0 || weight > MAX_PLATE_WEIGHT);

  let barProblem: string | null = null;
  if (name.length > MAX_PLATE_SET_NAME_LENGTH) {
    barProblem = t`The name can have at most ${MAX_PLATE_SET_NAME_LENGTH} characters.`;
  } else if (invalidDeadweight) {
    barProblem = t`Enter the weight of the empty bar, at most ${formatLimit(MAX_DEADWEIGHT, unit)} ${weightSymbol(unit)}.`;
  }

  let platesProblem: string | null = null;
  if (plates.length === 0) {
    platesProblem = t`Add at least one plate.`;
  } else if (invalidPlates.some(Boolean)) {
    platesProblem = t`Enter a weight above 0 and up to ${formatLimit(MAX_PLATE_WEIGHT, unit)} ${weightSymbol(unit)} for every plate.`;
  } else if (new Set(plates).size !== plates.length) {
    platesProblem = t`Every weight can only be in the set once.`;
  }

  const valid = name !== "" && barProblem === null && platesProblem === null;
  return {
    values: valid
      ? {
          name,
          deadweight: deadweight!,
          plates: draft.plates.map((plate, index) => ({
            color: plate.color.toUpperCase(),
            weight: plates[index]!,
            count: Math.min(Math.max(Math.round(plate.count), MIN_PLATE_COUNT), MAX_PLATE_COUNT),
          })),
        }
      : null,
    barProblem,
    platesProblem,
    invalidDeadweight,
    invalidPlates,
  };
}

/**
 * The name of a duplicate, like a duplicated workout scheme: "Olympic Men's Barbell 2", shortened to the length the
 * server takes (`PlateSet.duplicateName(of:)`)
 */
export function duplicatePlateSetName(name: string): string {
  const suffix = " 2";
  return [...name.trim()].slice(0, MAX_PLATE_SET_NAME_LENGTH - suffix.length).join("").trimEnd() + suffix;
}

/** The weights of a set in the user's unit for the editor, e.g. "45" for a 45 lbs plate stored as 20.412 kg */
export function draftWeight(kilograms: number, unit: UnitSystem): string {
  return formatNumber(weightFromKilograms(kilograms, unit), 2).replace(/'/g, "");
}
