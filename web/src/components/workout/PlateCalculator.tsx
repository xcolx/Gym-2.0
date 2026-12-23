"use client";

// Port of ios/Gym 2.0/Features/Workout/Sets/PlateCalculatorPanel.swift: which plates to put on each side of the bar for
// the weight of the focused field, color coded and labeled, with the closest weight if it can't be loaded exactly.

import { CircleX, TriangleAlert } from "lucide-react";

import { formatNumber, kilogramsFromEnteredWeight, weightFromKilograms, weightSymbol } from "@/lib/domain/units";
import {
  DEFAULT_DEADWEIGHT,
  DEFAULT_PLATE_SET_NAME,
  DEFAULT_PLATES,
  loadPlateSet,
} from "@/lib/domain/plate-calculator";
import { useCurrentPlateSet } from "@/lib/repo/hooks";
import type { Plate, UnitSystem } from "@/types/models";
import { t } from "@/lib/i18n";
import { setPlateCalculatorShown } from "./plate-calculator-store";

const format = (weight: number) => formatNumber(weight, 2);

/**
 * Above the keyboard, for the weight of a barbell exercise. `kilograms` is the weight of the field, null if it's empty.
 * `onUse` takes the closest weight that can be loaded, in kilograms.
 */
export function PlateCalculatorPanel({
  kilograms,
  unit,
  onUse,
}: {
  kilograms: number | null;
  unit: UnitSystem;
  onUse: (kilograms: number) => void;
}) {
  const plateSet = useCurrentPlateSet();
  const deadweight = plateSet?.deadweight ?? DEFAULT_DEADWEIGHT;
  const plates = plateSet?.plates ?? DEFAULT_PLATES;
  // The weight as the field shows it, a tenth of the unit
  const wanted = kilograms === null ? null : Math.round(weightFromKilograms(kilograms, unit) * 10) / 10;
  const loading = wanted === null ? null : loadPlateSet(wanted, { deadweight, plates }, unit);
  const heaviest = weightFromKilograms(Math.max(...plates.map((plate) => plate.weight), 0.001), unit);
  const symbol = weightSymbol(unit);

  return (
    <div className="flex w-full flex-col gap-2.5 py-2" role="region" aria-label={t`Plate calculator`}>
      <div className="flex items-baseline gap-1.5">
        <span className="truncate text-subheadline font-semibold">{plateSet?.name ?? DEFAULT_PLATE_SET_NAME}</span>
        <span className="shrink-0 text-subheadline text-secondary-label">
          {t`${format(weightFromKilograms(deadweight, unit))} ${symbol} bar`}
        </span>
        <span className="flex-1" />
        <button
          type="button"
          aria-label={t`Hide plate calculator`}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setPlateCalculatorShown(false)}
          className="-my-2 -me-1 self-center p-1 text-secondary-label active:opacity-50"
        >
          <CircleX size={22} aria-hidden />
        </button>
      </div>

      {loading && wanted !== null ? (
        <>
          <BarbellSide plates={loading.platesPerSide} heaviest={heaviest} unit={unit} />
          {!loading.isExact && (
            <div className="flex items-center gap-2" role="status">
              <TriangleAlert size={18} className="shrink-0 text-[#ff9500]" aria-hidden />
              <span className="flex-1 text-footnote">
                {t`${format(wanted)} ${symbol} can't be loaded, the closest is ${format(loading.total)} ${symbol}.`}
              </span>
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => onUse(kilogramsFromEnteredWeight(loading.total, unit))}
                className="shrink-0 whitespace-nowrap rounded-full bg-app px-2.5 py-1.5 text-footnote font-semibold text-app-foreground active:opacity-70"
              >
                {t`Use ${format(loading.total)}`}
              </button>
            </div>
          )}
        </>
      ) : (
        <p className="flex min-h-[60px] items-center text-subheadline text-secondary-label">
          {t`Enter a weight to see the plates for each side.`}
        </p>
      )}
    </div>
  );
}

const MAX_PLATE_HEIGHT = 56;

/**
 * One side of the bar: the end of the bar with the collar, then the plates from the inside out, each with its weight
 * below. Their sizes follow their weights, so that the big plates look big. `plates` and `heaviest` (drawn at the full
 * height) in `unit`.
 */
export function BarbellSide({ plates, heaviest, unit }: { plates: Plate[]; heaviest: number; unit: UnitSystem }) {
  // Between 0 and 1, the heaviest plate of the set is 1
  const share = (plate: Plate) => Math.sqrt(Math.min(Math.max(plate.weight / Math.max(heaviest, 0.001), 0), 1));
  const bar = "h-2 shrink-0 bg-[#c7c7cc] dark:bg-[#48484a]";
  const label =
    plates.length === 0
      ? t`Empty bar`
      : t`On each side: ${plates.map((plate) => `${format(plate.weight)} ${weightSymbol(unit)}`).join(", ")}`;

  // The bar, the collar and the plates are centered on the same line, the labels below
  const centered = "flex shrink-0 items-center";
  return (
    <div className="flex items-start" style={{ height: MAX_PLATE_HEIGHT + 18 }} role="img" aria-label={label}>
      <div className={centered} style={{ height: MAX_PLATE_HEIGHT }}>
        <div className={`${bar} w-[18px]`} />
        <div className="h-[26px] w-1.5 shrink-0 rounded-sm bg-[#aeaeb2] dark:bg-[#636366]" />
        {plates.length === 0 && (
          <>
            <div className={`${bar} w-10`} />
            <span className="ps-2.5 text-footnote text-secondary-label">{t`Empty bar`}</span>
          </>
        )}
      </div>
      {plates.length > 0 && (
        <div className="flex min-w-0 items-start gap-0.5 overflow-x-auto ps-0.5 [scrollbar-width:none]">
          {plates.map((plate, index) => {
            const width = 10 + 9 * share(plate);
            return (
              <div key={index} className="flex shrink-0 flex-col items-center gap-0.5" style={{ minWidth: width }}>
                <div className={centered} style={{ height: MAX_PLATE_HEIGHT }}>
                  <div
                    className="rounded border border-black/25 dark:border-white/25"
                    style={{ width, height: MAX_PLATE_HEIGHT * (0.35 + 0.65 * share(plate)), backgroundColor: plate.color }}
                  />
                </div>
                <span className="text-[11px] font-semibold leading-[13px] tabular-nums">{format(plate.weight)}</span>
              </div>
            );
          })}
          {/* the end of the sleeve */}
          <div className={centered} style={{ height: MAX_PLATE_HEIGHT }}>
            <div className={`${bar} w-[22px]`} />
          </div>
        </div>
      )}
    </div>
  );
}

/** The colors of the plates of a set, as small dots (PlateChips) */
export function PlateChips({ plates }: { plates: readonly Plate[] }) {
  return (
    <span className="flex flex-wrap gap-[3px]" aria-hidden>
      {plates.map((plate) => (
        <span
          key={plate.weight}
          className="size-2.5 rounded-full border border-black/25 dark:border-white/25"
          style={{ backgroundColor: plate.color }}
        />
      ))}
    </span>
  );
}
