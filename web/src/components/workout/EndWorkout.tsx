"use client";

// Port of ios/Gym 2.0/Features/Workout/ActiveWorkout/EndWorkoutView.swift

import { useState } from "react";
import { Check, Circle, Flag, Plus } from "lucide-react";

import { HighlightedBody } from "@/components/ui/HighlightedBody";
import { MuscleLegend, PRIMARY_MUSCLE_COLOR, SECONDARY_MUSCLE_COLOR } from "@/components/ui/MuscleLegend";
import { BottomActionBar, PrimaryButton } from "@/components/ui/PrimaryButton";
import { SquareActionButton } from "@/components/workout/EditWorkout";
import { ExercisesSheet } from "@/components/workout/ExercisesSheet";
import { WorkoutNotesField } from "@/components/workout/WorkoutNotes";
import { doneSetsText, exercisesWithSetsText } from "@/lib/domain/active-workout";
import { formatDuration } from "@/lib/domain/stats";
import { formatVolume } from "@/lib/domain/units";
import { volume } from "@/lib/domain/workout-exercise";
import { musclesWorked } from "@/lib/domain/workout-setup";
import { notesInput } from "@/lib/domain/workout";
import { addExercisesToWorkout, setWorkoutNotes } from "@/lib/repo";
import { useMuscles, useUserSettings } from "@/lib/repo/hooks";
import { useBoundText } from "@/lib/use-bound-text";
import { useNow } from "@/lib/use-now";
import { UnitSystem, type Exercise, type WorkoutWithExercises } from "@/types/models";
import { t } from "@/lib/i18n";
import { useDoneSetCounts } from "./active/use-active-workout";

/** The last page of the workout in progress: what was done, the muscles trained, more exercises and finishing it */
export function EndWorkout({ workout, onEnd }: { workout: WorkoutWithExercises; onEnd: () => void }) {
  const [showsExercises, setShowsExercises] = useState(false);
  // Bound to the stored notes, not a change for the suggested end of the workout: notes are often written after it
  const notes = useBoundText(workout.notes ?? "");
  const settings = useUserSettings();
  const muscles = useMuscles();
  const now = useNow(60_000);

  const exercises = workout.workoutExercises;
  const doneCounts = useDoneSetCounts(workout);
  const doneExercises = doneCounts.filter((count) => count > 0).length;
  // only the exercises with sets: a muscle is trained if any of them trains it as primary muscle
  const trained = musclesWorked(
    exercises.flatMap(({ exercise }, index): Exercise[] => (exercise && doneCounts[index] > 0 ? [exercise] : [])),
    muscles ?? [],
  );
  const minutes = now > 0 ? Math.max(0, Math.trunc((now - workout.date.getTime()) / 60_000)) : 0;
  const totalVolume = exercises.reduce((sum, workoutExercise) => sum + volume(workoutExercise), 0);

  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-y-contain px-4 pb-10 *:shrink-0">
        <div className="flex flex-col items-center gap-1 pt-2 text-center">
          <h2 className="text-title font-bold">{doneExercises === 0 ? t`Ready to finish?` : t`Nice work`}</h2>
          <p className="text-subheadline text-secondary-label">{exercisesWithSetsText(doneExercises, exercises.length)}</p>
        </div>

        <div className="flex gap-2.5">
          <SummaryTile value={formatDuration(minutes)} label={t`Time`} />
          <SummaryTile value={String(doneCounts.reduce((sum, count) => sum + count, 0))} label={t`Sets`} />
          <SummaryTile value={formatVolume(totalVolume, settings?.weightUnit ?? UnitSystem.metric)} label={t`Volume`} />
        </div>

        <div className="card flex items-center gap-4 p-4">
          <HighlightedBody className="h-[170px] shrink-0" primaryMuscles={trained.primary} secondaryMuscles={trained.secondary} />
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <MuscleLegend color={PRIMARY_MUSCLE_COLOR} title={t`Trained`} muscles={trained.primary} />
            {trained.secondary.length > 0 && <MuscleLegend color={SECONDARY_MUSCLE_COLOR} title={t`A bit`} muscles={trained.secondary} />}
          </div>
        </div>

        <div className="card p-4">
          <WorkoutNotesField
            value={notes.text}
            onChange={(text) => {
              const stored = notesInput(text);
              notes.change(stored ?? "", stored ?? "");
              void setWorkoutNotes(workout.id, stored);
            }}
            onBlur={notes.end}
          />
        </div>

        <ul className="card overflow-hidden">
          {exercises.map((workoutExercise, index) => {
            const done = doneCounts[index];
            return (
              <li key={workoutExercise.id} className="flex items-center gap-2.5 pl-4">
                {done > 0 ? (
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-app text-app-foreground" aria-label={t`Done`}>
                    <Check size={13} strokeWidth={3.5} />
                  </span>
                ) : (
                  <Circle size={20} className="shrink-0 text-tab-inactive/60" aria-label={t`Not done`} />
                )}
                <span className={`flex min-w-0 flex-1 items-center gap-2.5 py-[11px] pr-4 ${index > 0 ? "border-t border-separator" : ""}`}>
                  <span className={`min-w-0 flex-1 truncate ${done > 0 ? "" : "text-secondary-label"}`}>{workoutExercise.exercise?.name ?? ""}</span>
                  <span className="shrink-0 text-subheadline text-secondary-label">{doneSetsText(done)}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      <BottomActionBar inPane>
        <SquareActionButton label={t`Add exercise`} tinted onClick={() => setShowsExercises(true)}>
          <Plus size={22} strokeWidth={2.5} aria-hidden />
        </SquareActionButton>
        <PrimaryButton onClick={onEnd}>
          <Flag size={18} strokeWidth={2.5} className="mr-1.5" aria-hidden />
          {t`Finish workout`}
        </PrimaryButton>
      </BottomActionBar>

      <ExercisesSheet
        open={showsExercises}
        onClose={() => setShowsExercises(false)}
        onAdd={(added) => void addExercisesToWorkout(workout.id, added.map((exercise) => exercise.id))}
      />
    </div>
  );
}

/** One of the totals of the finish page */
function SummaryTile({ value, label }: { value: string; label: string }) {
  return (
    <div className="card flex min-w-0 flex-1 flex-col items-center gap-0.5 px-2 py-3">
      <span className="max-w-full truncate font-rounded text-headline font-semibold tabular-nums">{value}</span>
      <span className="text-caption1 text-secondary-label">{label}</span>
    </div>
  );
}
