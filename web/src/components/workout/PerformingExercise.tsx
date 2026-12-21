"use client";

// Port of ios/Gym 2.0/Features/Workout/ActiveWorkout/PerformingExerciseView.swift

import { Info } from "lucide-react";
import { useState } from "react";

import { ExerciseHistoryCard } from "@/components/stats/ExerciseHistoryCard";
import { ActionSheet } from "@/components/ui/ActionSheet";
import { Alert } from "@/components/ui/Alert";
import { ExerciseName } from "@/components/ui/ExerciseName";
import { EditWorkoutExercise } from "@/components/workout/EditWorkoutExercise";
import { exerciseUsesBodyweight } from "@/lib/domain/exercise";
import { formatDate } from "@/lib/domain/format";
import { personalRecords } from "@/lib/domain/personal-record";
import type { HistoryEntry } from "@/lib/domain/stats-screens";
import { hasEnteredValues } from "@/lib/domain/workout-exercise";
import { useReferenceData, useUserSettings } from "@/lib/repo/hooks";
import { copySets, useExerciseHistory } from "@/lib/repo";
import { UnitSystem, type LocalId, type WorkoutExerciseWithExercise } from "@/types/models";
import { t } from "@/lib/i18n";

/**
 * An exercise of the workout in progress: a slim title, the set table and the past times the exercise was done. Not one
 * scroll view: the sets stay in place however long the history is, it scrolls on its own.
 */
export function PerformingExercise({
  workoutExercise,
  number,
  exerciseCount,
  workoutId,
  onShowExercise,
}: {
  workoutExercise: WorkoutExerciseWithExercise;
  /** The position of the exercise in the workout, from 1 */
  number: number;
  exerciseCount: number;
  workoutId: LocalId;
  onShowExercise: (exerciseId: LocalId) => void;
}) {
  const exercise = workoutExercise.exercise;
  const history = useExerciseHistory(workoutExercise.exerciseId);
  const settings = useUserSettings();
  const units = { weightUnit: settings?.weightUnit ?? UnitSystem.metric, distanceUnit: settings?.distanceUnit ?? UnitSystem.metric };
  const records = exercise && history ? personalRecords(exercise, history) : null;
  const reference = useReferenceData();

  // The long-pressed past workout, and the one whose sets replace the values entered once the user confirmed it
  const [menuEntry, setMenuEntry] = useState<HistoryEntry | null>(null);
  const [setsToCopy, setSetsToCopy] = useState<HistoryEntry | null>(null);

  /** Takes the sets of a past workout over, asks first if values were entered already */
  const takeSetsOver = (past: HistoryEntry) => {
    const usesBodyweight = !!exercise && !!reference && exerciseUsesBodyweight(exercise, reference);
    if (hasEnteredValues(workoutExercise, usesBodyweight, settings?.bodyweight ?? 0)) {
      setSetsToCopy(past);
    } else {
      void copySets(workoutExercise.id, past);
    }
  };

  return (
    <div className="flex h-full flex-col gap-3 px-4 pb-2">
      {/* one slim line, so that the sets get the space */}
      <div className="flex min-h-9 shrink-0 items-center gap-2.5 px-1 pt-1">
        <span
          className="shrink-0 rounded-full bg-app/15 px-2 py-[3px] text-caption1 font-bold tabular-nums text-app"
          aria-label={t`Exercise ${number} of ${exerciseCount}`}
        >
          {number}/{exerciseCount}
        </span>
        <ExerciseName name={exercise?.name ?? ""} verified={exercise?.verified ?? false} className="min-w-0 flex-1 truncate text-headline font-semibold" />
        {exercise && (
          // The exercise can't be added again from the performing workout
          <button
            type="button"
            aria-label={t`Details of ${exercise.name}`}
            onClick={() => onShowExercise(exercise.id)}
            className="-mr-2 flex size-9 shrink-0 items-center justify-center text-app active:opacity-50"
          >
            <Info size={22} aria-hidden />
          </button>
        )}
      </div>

      <div className="card shrink-0 p-4">
        <EditWorkoutExercise workoutExercise={workoutExercise} stopwatchWorkoutId={workoutId} />
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-2.5 pt-2">
        <div className="flex items-baseline gap-1.5 px-1">
          <h2 className="text-title3 font-bold">{t`History`}</h2>
          {history && history.length > 0 && (
            <span
              className="text-subheadline tabular-nums text-secondary-label"
              aria-label={t`${history.length} entries`}
            >
              {history.length}
            </span>
          )}
        </div>
        {history && history.length === 0 && (
          <p className="card p-4 text-subheadline text-secondary-label">
            {t`You have never done this exercise. You will see your past workouts with this exercise here.`}
          </p>
        )}
        {history && history.length > 0 && (
          <ExerciseHistoryCard history={history} records={records} units={units} scrolls onOpenMenu={setMenuEntry} />
        )}
      </div>

      <ActionSheet
        open={menuEntry !== null}
        title={menuEntry ? `${formatDate(menuEntry.workout.date)} · ${menuEntry.workout.name}` : ""}
        buttons={menuEntry ? [{ label: t`Use these sets`, onSelect: () => takeSetsOver(menuEntry) }] : []}
        onClose={() => setMenuEntry(null)}
      />
      <Alert
        open={setsToCopy !== null}
        title={t`Replace your sets?`}
        message={setsToCopy ? t`The values you entered are replaced with the sets of ${formatDate(setsToCopy.workout.date)}.` : undefined}
        onClose={() => setSetsToCopy(null)}
        buttons={[
          { label: t`Cancel`, role: "cancel" },
          {
            label: t`Replace`,
            role: "destructive",
            onSelect: () => {
              if (setsToCopy) void copySets(workoutExercise.id, setsToCopy);
            },
          },
        ]}
      />
    </div>
  );
}
