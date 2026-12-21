"use client";

// Port of ios/Gym 2.0/Features/Workout/ActiveWorkout/PastWorkoutRecapView.swift

import { ListOrdered } from "lucide-react";

import { ExerciseName } from "@/components/ui/ExerciseName";
import { WorkoutNotesCard } from "@/components/workout/WorkoutNotes";
import { workoutRecapContent, type WorkoutRecapContent } from "@/lib/domain/workout-recap";
import { useReferenceData, useUserSettings, useWorkout } from "@/lib/repo/hooks";
import type { LocalId } from "@/types/models";
import { t } from "@/lib/i18n";

/**
 * The recap of a past workout seen from one of its exercises, undefined while it loads and null if the workout or the
 * exercise is gone (e.g. deleted on another device)
 */
export function usePastWorkoutRecap(workoutId: LocalId, workoutExerciseId: LocalId): WorkoutRecapContent | null | undefined {
  const workout = useWorkout(workoutId);
  const reference = useReferenceData();
  const settings = useUserSettings();
  if (workout === undefined || reference === undefined || settings === undefined) return undefined;
  if (workout === null || !workout.workoutExercises.some((workoutExercise) => workoutExercise.id === workoutExerciseId)) return null;
  return workoutRecapContent(workout, workoutExerciseId, reference, settings);
}

/**
 * The recap of a past workout, seen from one of its exercises (`workoutRecapContent`): the name, date and duration, the
 * notes, where the exercise was in the workout and every exercise with its sets. The preview of a long press on a row
 * of the history while doing the exercise, and the sheet a tap on that preview opens. The preview can't scroll, so what
 * explains the most comes first.
 */
export function PastWorkoutRecap({ content }: { content: WorkoutRecapContent }) {
  return (
    <div className="flex flex-col gap-3.5 p-4">
      <div className="flex flex-col gap-0.5 px-1">
        <h2 className="text-title3 font-bold">{content.name}</h2>
        <p className="text-subheadline text-secondary-label">
          {content.date} · {content.duration}
        </p>
      </div>

      <WorkoutNotesCard notes={content.notes} />

      <div className="card flex items-start gap-3 p-4">
        <ListOrdered size={20} className="mt-px w-6 shrink-0 text-app" aria-hidden />
        <div className="flex flex-col gap-0.5">
          <p className="text-headline font-semibold">{content.position}</p>
          {content.earlierExercises && <p className="text-subheadline text-secondary-label">{content.earlierExercises}</p>}
        </div>
      </div>

      <ol className="card overflow-hidden">
        {content.exercises.map((line) => (
          <li
            key={line.number}
            className={`flex items-baseline gap-2.5 border-b border-separator px-4 py-2.5 last:border-b-0 ${line.isFocused ? "bg-app/12" : ""}`}
          >
            <span
              className={`min-w-5 shrink-0 text-right text-subheadline tabular-nums ${line.isFocused ? "font-bold text-app" : "text-secondary-label"}`}
            >
              {line.number}
            </span>
            <div className="flex min-w-0 flex-col items-start gap-[3px]">
              <ExerciseName
                name={line.name}
                verified={line.verified}
                className={`text-subheadline ${line.isFocused ? "font-semibold" : ""}`}
              />
              <span className="text-caption1 text-secondary-label">{line.sets.join(" · ")}</span>
              {line.sharedMuscles.length > 0 && (
                <span
                  className="rounded-full bg-app/15 px-1.5 py-0.5 text-caption1 font-semibold text-app"
                  aria-label={t`Same muscles: ${line.sharedMuscles.join(", ")}`}
                >
                  {line.sharedMuscles.join(", ")}
                </span>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
