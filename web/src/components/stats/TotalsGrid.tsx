"use client";

import { Clock, Dumbbell, Footprints, Layers, Repeat, Weight, type LucideIcon } from "lucide-react";

import { TotalTile } from "@/components/stats/StatTiles";
import { formatTotal, TOTAL_METRIC_TITLES, TOTAL_METRICS, type TotalMetric } from "@/lib/domain/stats-totals";
import { useUserSettings } from "@/lib/repo/hooks";

const ICONS: Record<TotalMetric, LucideIcon> = {
  workouts: Dumbbell,
  trained: Clock,
  sets: Layers,
  reps: Repeat,
  volume: Weight,
  distance: Footprints,
};

/**
 * TotalsGrid of TotalTile.swift: the totals at the top of the stats overview and of the profile of another user.
 * `total` is in the units it is stored in, null while loading.
 */
export function TotalsGrid({
  total,
  href,
}: {
  total: ((metric: TotalMetric) => number) | null;
  href?: (metric: TotalMetric) => string;
}) {
  const settings = useUserSettings();
  const isLoading = total === null || !settings;
  return (
    <div className={`grid grid-cols-3 gap-2.5 ${isLoading ? "animate-pulse" : ""}`} aria-busy={isLoading || undefined}>
      {TOTAL_METRICS.map((metric) => (
        <TotalTile
          key={metric}
          icon={ICONS[metric]}
          value={isLoading ? "–" : formatTotal(total(metric), metric, settings)}
          label={TOTAL_METRIC_TITLES[metric]}
          href={isLoading ? undefined : href?.(metric)}
        />
      ))}
    </div>
  );
}
