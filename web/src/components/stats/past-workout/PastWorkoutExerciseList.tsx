import { ExerciseName } from "@/components/ui/ExerciseName";
import { RecordEntry } from "@/components/stats/RecordEntry";
import { entryDescriptions } from "@/lib/domain/stats-screens";
import type { PersonalRecords } from "@/lib/domain/personal-record";
import type { UserSettingsValues } from "@/lib/repo/hooks";
import type { LocalId, WorkoutWithExercises } from "@/types/models";

/**
 * The exercises of a past workout as cards, with the description of every set (PastWorkoutExerciseList in
 * PastWorkoutDetailView.swift). The sets that were a record when the workout was done have a trophy, also if they were
 * beaten since.
 */
export function PastWorkoutExerciseList({
  workout,
  records,
  settings,
}: {
  workout: WorkoutWithExercises;
  /** The records back then, by the local id of the exercise */
  records: ReadonlyMap<LocalId, PersonalRecords>;
  settings: UserSettingsValues;
}) {
  return (
    <ul className="flex flex-col gap-4">
      {[...workout.workoutExercises]
        .sort((a, b) => a.index - b.index)
        .map((workoutExercise) => (
          <li key={workoutExercise.id} className="card flex flex-col gap-2 p-4">
            <ExerciseName
              name={workoutExercise.exercise?.name ?? ""}
              verified={workoutExercise.exercise?.verified === true}
              className="text-headline font-semibold"
            />
            <ol className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-subheadline">
              {entryDescriptions(workoutExercise, settings).map((description, index) => (
                <li key={index} className="col-span-2 grid grid-cols-subgrid">
                  <span className="text-end text-secondary-label tabular-nums">{index + 1}</span>
                  <RecordEntry
                    description={description}
                    records={workoutExercise.exerciseId === null ? null : records.get(workoutExercise.exerciseId)}
                    workoutExerciseId={workoutExercise.id}
                    index={index}
                    trophyAfter
                  />
                </li>
              ))}
            </ol>
          </li>
        ))}
    </ul>
  );
}
