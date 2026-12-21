"use client";

import { notFound, useParams } from "next/navigation";
import { useState } from "react";

import { ProgressChart } from "@/components/stats/ProgressChart";
import { AppColorSegmentedPicker } from "@/components/ui/AppColorSegmentedPicker";
import { Page, PageHeader } from "@/components/ui/Page";
import { formatDate } from "@/lib/domain/format";
import { CHART_RANGES, chartRangeStart, chartRangeTitle, type ExerciseChartRange } from "@/lib/domain/stats-overview";
import {
  addedSince,
  formatAdded,
  formatTotal,
  isTotalMetric,
  periodText,
  TOTAL_METRIC_TITLES,
  totalChartUnit,
  totalPoints,
  workoutAmount,
} from "@/lib/domain/stats-totals";
import { useFinishedWorkouts, useUserSettings } from "@/lib/repo/hooks";
import { t } from "@/lib/i18n";

/**
 * Port of TotalsView.swift: how one of the totals at the top of the stats overview grew, as a running total over the
 * workouts, with what the chosen period added
 */
export default function TotalsPage() {
  const { metric } = useParams<{ metric: string }>();
  const workouts = useFinishedWorkouts();
  const settings = useUserSettings();
  const [range, setRange] = useState<ExerciseChartRange>("6M");

  if (!isTotalMetric(metric)) notFound();
  const title = TOTAL_METRIC_TITLES[metric];
  const header = <PageHeader title={title} back={{ href: "/stats", label: t`Statistics` }} />;
  if (!workouts || !settings) {
    return <Page className="bg-grouped">{header}</Page>;
  }

  const total = workouts.reduce((sum, workout) => sum + workoutAmount(workout, metric), 0);
  const start = chartRangeStart(range, new Date());
  const points = totalPoints(workouts, metric, start, settings);
  // the workouts come newest first
  const first = workouts.at(-1);
  const growth = start
    ? `${formatAdded(addedSince(workouts, metric, start), metric, settings)} ${periodText(range)}`
    : first && t`Since ${formatDate(first.date)}`;

  return (
    <Page className="bg-grouped">
      {header}
      <div className="flex flex-col gap-6 px-4 pb-6">
        <section className="card flex flex-col gap-3 p-4" aria-label={t`Total`}>
          <div className="flex items-end justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-footnote text-secondary-label">{t`Total`}</span>
              <span className="truncate font-rounded text-title font-bold tabular-nums">
                {formatTotal(total, metric, settings)}
              </span>
              {growth && <span className="text-subheadline font-semibold text-app">{growth}</span>}
            </div>
            <span className="shrink-0 text-footnote text-secondary-label">{totalChartUnit(metric, settings)}</span>
          </div>
          <ProgressChart points={points} label={t`${title} in total over time`} />
          <AppColorSegmentedPicker label={t`Period`} options={CHART_RANGES} selection={range} title={chartRangeTitle} onChange={setRange} />
        </section>
      </div>
    </Page>
  );
}
