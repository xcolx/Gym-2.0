"use client";

import { useState } from "react";

import { LineChart } from "@/components/stats/ProgressChart";
import { AppColorSegmentedPicker } from "@/components/ui/AppColorSegmentedPicker";
import { FormSection, FormRow, ButtonRow } from "@/components/ui/Form";
import { Page, PageHeader } from "@/components/ui/Page";
import { Spinner } from "@/components/ui/controls";
import {
  addedToSeriesSince,
  chartSeries,
  comparisonColor,
  seriesOfStats,
  seriesOfWorkouts,
  totalOf,
  type TotalSeries,
} from "@/lib/domain/stats-comparison";
import { CHART_RANGES, chartRangeStart, chartRangeTitle, type ExerciseChartRange } from "@/lib/domain/stats-overview";
import {
  formatAdded,
  formatTotal,
  periodText,
  TOTAL_CHART_MODE_TITLES,
  TOTAL_CHART_MODES,
  TOTAL_METRIC_TITLES,
  totalChartUnit,
  type TotalChartMode,
  type TotalMetric,
} from "@/lib/domain/stats-totals";
import { profileHref, type ProfileOrigin } from "@/lib/domain/user-profile";
import { useFinishedWorkouts, useUserSettings } from "@/lib/repo/hooks";
import { DEFAULT_SCHEME_COLOR, isHexColor } from "@/lib/repo/user";
import { t } from "@/lib/i18n";

import { useUserStats } from "./use-user-stats";

/** Port of StatsComparisonView.swift: how a total of the current user and of another user grew, in one chart */
export function StatsComparisonScreen({ userId, metric, origin }: { userId: number; metric: TotalMetric; origin: ProfileOrigin }) {
  const workouts = useFinishedWorkouts();
  const settings = useUserSettings();
  const { user, profile, state, retry } = useUserStats(userId);
  const [range, setRange] = useState<ExerciseChartRange>("6M");
  const [mode, setMode] = useState<TotalChartMode>("absolute");

  const other = user ?? profile;
  const title = TOTAL_METRIC_TITLES[metric];
  const header = <PageHeader title={title} back={{ href: profileHref(userId, origin), label: other?.username ?? t`Profile` }} />;

  if (state.kind === "hidden" || state.kind === "failed" || user?.isBlocked) {
    return (
      <Page className="bg-grouped">
        {header}
        <div className="px-4">
          <FormSection>
            <FormRow className="text-secondary-label">
              {state.kind === "failed" ? state.message : t`This user doesn't share their stats with you.`}
            </FormRow>
            {state.kind === "failed" && state.canRetry && <ButtonRow onClick={retry}>{t`Try again`}</ButtonRow>}
          </FormSection>
        </div>
      </Page>
    );
  }
  if (!workouts || !settings || !other || state.kind === "loading") {
    return (
      <Page className="bg-grouped">
        {header}
        <span className="flex justify-center pt-16">
          <Spinner />
        </span>
      </Page>
    );
  }

  const now = new Date();
  const start = chartRangeStart(range, now);
  const otherColor = comparisonColor(settings.schemeColor, isHexColor(other.schemeColor) ? other.schemeColor : DEFAULT_SCHEME_COLOR);
  const people = [
    { name: t`You`, color: "var(--app-color)", dashed: false, series: seriesOfWorkouts(workouts, metric) },
    { name: other.username, color: otherColor, dashed: true, series: seriesOfStats(state.stats, metric) },
  ];
  const isIncrease = mode === "increase";
  const amount = (series: TotalSeries) =>
    isIncrease ? `+${formatTotal(addedToSeriesSince(series, start), metric, settings)}` : formatTotal(totalOf(series), metric, settings);
  const growth = (series: TotalSeries) =>
    isIncrease ? periodText(range) : `${formatAdded(addedToSeriesSince(series, start), metric, settings)} ${periodText(range)}`;

  return (
    <Page className="bg-grouped">
      {header}
      <div className="flex flex-col gap-6 px-4 pb-6">
        <section className="card flex flex-col gap-3 p-4" aria-label={title}>
          <div className="flex gap-3">
            {people.map(({ name, color, dashed, series }) => (
              <div key={dashed ? "other" : "own"} className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex min-w-0 items-center gap-1.5 text-footnote text-secondary-label">
                  <svg width={18} height={8} className="shrink-0" aria-hidden>
                    <line x1={1} x2={17} y1={4} y2={4} stroke={color} strokeWidth={3} strokeLinecap="round" strokeDasharray={dashed ? "4 5" : undefined} />
                  </svg>
                  <span className="truncate">{name}</span>
                </span>
                <span className="truncate font-rounded text-title2 font-bold tabular-nums">{amount(series)}</span>
                {start && <span className="text-footnote font-medium text-secondary-label">{growth(series)}</span>}
              </div>
            ))}
          </div>
          <span className="self-end text-footnote text-secondary-label">{totalChartUnit(metric, settings)}</span>
          <AppColorSegmentedPicker
            label={t`Mode`}
            options={TOTAL_CHART_MODES}
            selection={mode}
            title={(option) => TOTAL_CHART_MODE_TITLES[option]}
            onChange={setMode}
          />
          <LineChart
            label={t`Comparison with ${other.username}`}
            series={people.map(({ name, color, dashed, series }) => ({
              name,
              color,
              dashed,
              ...chartSeries(series, metric, start, now, settings, mode),
            }))}
          />
          <AppColorSegmentedPicker label={t`Period`} options={CHART_RANGES} selection={range} title={chartRangeTitle} onChange={setRange} />
        </section>
      </div>
    </Page>
  );
}
