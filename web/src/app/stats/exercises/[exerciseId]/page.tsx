"use client";

import { Dumbbell, Trophy } from "lucide-react";
import { notFound, useParams } from "next/navigation";
import { useState } from "react";

import { ExerciseHistoryCard } from "@/components/stats/ExerciseHistoryCard";
import { ProgressChart } from "@/components/stats/ProgressChart";
import { StatsSectionHeader, ValueTiles } from "@/components/stats/StatTiles";
import { AppColorSegmentedPicker } from "@/components/ui/AppColorSegmentedPicker";
import { ContentUnavailable } from "@/components/ui/ContentUnavailable";
import { Page, PageHeader } from "@/components/ui/Page";
import { formatDate } from "@/lib/domain/format";
import { formatRecord, personalRecords, type RecordSet } from "@/lib/domain/personal-record";
import {
  CHART_METRIC_TITLES,
  CHART_MODE_TITLES,
  CHART_MODES,
  CHART_RANGES,
  chartRangeTitle,
  chartMetrics,
  chartMetricsFor,
  chartPoints,
  chartRangeStart,
  chartUnit,
  cumulativeChartMetrics,
  type ExerciseChartMetric,
  type ExerciseChartMode,
  type ExerciseChartRange,
} from "@/lib/domain/stats-overview";
import { exerciseStatsLines, type HistoryEntry } from "@/lib/domain/stats-screens";
import { distanceSymbol, formatWeight, weightSymbol } from "@/lib/domain/units";
import { useExerciseHistory } from "@/lib/repo";
import { useExercise, useUserSettings, type UserSettingsValues } from "@/lib/repo/hooks";
import type { Exercise } from "@/types/models";
import { t } from "@/lib/i18n";

/**
 * Port of ExercisesStatsDetailView.swift: the totals of an exercise, its progress over time, the personal record and
 * every time it was done
 */
export default function ExerciseStatsDetailPage() {
  const { exerciseId } = useParams<{ exerciseId: string }>();
  const exercise = useExercise(exerciseId);
  const history = useExerciseHistory(exerciseId);
  const settings = useUserSettings();

  if (exercise === undefined || history === undefined || settings === undefined) return null;
  if (exercise === null) notFound();

  const records = personalRecords(exercise, history);
  const entryOf = (set: RecordSet | null) => set && history.find((entry) => entry.id === set.workoutExerciseId);

  return (
    <Page className="bg-grouped">
      <PageHeader title={exercise.name} back={{ href: "/stats/exercises", label: t`Exercises` }} />
      {history.length === 0 ? (
        <ContentUnavailable
          icon={Dumbbell}
          title={t`Not done yet`}
          description={t`You have never done this exercise. You will see your past workouts with this exercise here.`}
          className="pt-[16dvh]"
        />
      ) : (
        <div className="flex flex-col gap-6 px-4 pb-6">
          <ValueTiles lines={exerciseStatsLines(exercise, history, settings)} />

          {chartMetrics(exercise).length > 0 && <ProgressCard exercise={exercise} history={history} settings={settings} />}

          {records.best && (
            <div className="flex flex-col gap-3">
            <RecordCard
              title={t`Personal record`}
              value={records.best && formatRecord(records.best.values, settings)}
              entry={entryOf(records.best)}
            />
            <RecordCard
              title={t`Estimated one-rep max`}
              value={records.oneRepMax && formatWeight(records.oneRepMax.oneRepMax, settings.weightUnit)}
              detail={records.oneRepMax && formatRecord(records.oneRepMax.values, settings)}
              entry={entryOf(records.oneRepMax)}
              silver
            />
            </div>
          )}

          <section className="flex flex-col gap-2.5">
            <StatsSectionHeader title={t`History`} />
            <ExerciseHistoryCard history={history} records={records} units={settings} />
          </section>
        </div>
      )}
    </Page>
  );
}

/** A record with the set it was done in (recordCard), nothing if there is none */
function RecordCard({
  title,
  value,
  detail,
  entry,
  silver = false,
}: {
  title: string;
  value: string | null;
  /** The set, if the value isn't the set itself */
  detail?: string | null;
  entry: HistoryEntry | null | undefined;
  /** The silver trophy of the estimated one-rep max, else the app color */
  silver?: boolean;
}) {
  if (!value || !entry) return null;
  return (
    <div className="card flex items-center gap-3.5 p-4">
      <span
        className={`flex size-11 shrink-0 items-center justify-center rounded-full ${silver ? "bg-silver/12 text-silver" : "bg-app/12 text-app"}`}
        aria-hidden
      >
        <Trophy size={22} className="fill-current" />
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-footnote text-secondary-label">{title}</span>
        <span className="font-rounded text-title3 font-bold">{value}</span>
        <span className="truncate text-subheadline text-secondary-label">
          {detail ? `${detail} · ` : ""}
          {entry.workout.name} · {formatDate(entry.workout.date)}
        </span>
      </div>
    </div>
  );
}

/** The progress chart with the metric and the period to show (chartCard) */
function ProgressCard({
  exercise,
  history,
  settings,
}: {
  exercise: Exercise;
  history: readonly HistoryEntry[];
  settings: UserSettingsValues;
}) {
  // without a metric that adds up, there is only the single mode
  const canAccumulate = cumulativeChartMetrics(exercise).length > 0;
  const [chosenMode, setMode] = useState<ExerciseChartMode>("cumulative");
  const mode = canAccumulate ? chosenMode : "single";
  const metrics = chartMetricsFor(exercise, mode);
  // the first metric of the single mode, like on iOS: switching to it shows the heaviest weight
  const [chosenMetric, setMetric] = useState<ExerciseChartMetric>(chartMetrics(exercise)[0]);
  // heaviest or intensity stay chosen for the single mode, the cumulative one shows its first metric meanwhile
  const metric = metrics.includes(chosenMetric) ? chosenMetric : metrics[0];
  const [range, setRange] = useState<ExerciseChartRange>("6M");

  const points = chartPoints(history, metric, mode, chartRangeStart(range, new Date()), settings);

  return (
    <section className="card flex flex-col gap-3 p-4" aria-label={t`Progress`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-headline font-semibold">{t`Progress`}</h2>
        <span className="text-footnote text-secondary-label">
          {chartUnit(metric, weightSymbol(settings.weightUnit), distanceSymbol(settings.distanceUnit))}
        </span>
      </div>
      {canAccumulate && (
        <AppColorSegmentedPicker
          label={t`Mode`}
          options={CHART_MODES}
          selection={mode}
          title={(option) => CHART_MODE_TITLES[option]}
          onChange={setMode}
        />
      )}
      {metrics.length > 1 && (
        <AppColorSegmentedPicker
          label={t`Value`}
          options={metrics}
          selection={metric}
          title={(option) => CHART_METRIC_TITLES[option]}
          onChange={setMetric}
        />
      )}
      <ProgressChart
        points={points}
        label={mode === "cumulative" ? t`${CHART_METRIC_TITLES[metric]} in total over time` : t`${CHART_METRIC_TITLES[metric]} per workout`}
      />
      <AppColorSegmentedPicker label={t`Period`} options={CHART_RANGES} selection={range} title={chartRangeTitle} onChange={setRange} />
    </section>
  );
}
