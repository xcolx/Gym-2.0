import { Trophy } from "lucide-react";

import { formatDate } from "@/lib/domain/format";
import type { PersonalRecords, RecordSet } from "@/lib/domain/personal-record";
import { entryDescriptions, type HistoryEntry } from "@/lib/domain/stats-screens";
import type { UnitSystem } from "@/types/models";

/** Whether the entry at `index` of the workout exercise belongs to the set (both sides of a unilateral set do) */
function isInSet(set: RecordSet | null, workoutExerciseId: string, index: number): boolean {
  return set?.workoutExerciseId === workoutExerciseId && index >= set.index && index < set.index + set.entries;
}

/**
 * Port of ExerciseHistoryCard.swift: the past times an exercise was done as a card, the newest first: the date, the
 * workout and every set. The set of the personal record has a trophy in the app color, the set of the highest
 * estimated one-rep max a silver one, unless it's the same set. With `scrolls` (while the exercise is done in a
 * workout) the card takes at most the space it gets and its rows scroll inside it.
 */
export function ExerciseHistoryCard({
  history,
  records,
  units,
  scrolls = false,
}: {
  /** The newest first */
  history: readonly HistoryEntry[];
  records: PersonalRecords | null;
  units: { weightUnit: UnitSystem; distanceUnit: UnitSystem };
  scrolls?: boolean;
}) {
  const best = records?.best ?? null;
  const oneRepMax = records?.oneRepMax ?? null;
  const oneRepMaxIsBest = best !== null && oneRepMax?.workoutExerciseId === best.workoutExerciseId && oneRepMax.index === best.index;

  return (
    <div className={`card ${scrolls ? "min-h-0 overflow-y-auto overscroll-y-contain" : "overflow-hidden"}`}>
      <ul>
        {history.map((entry) => (
          <li
            key={entry.id}
            className="mx-4 flex items-start gap-2 border-b border-separator py-3 text-subheadline last:border-b-0"
          >
            <span className="shrink-0 text-secondary-label">{formatDate(entry.workout.date)}</span>
            <span className="min-w-0 flex-1 break-words text-center">{entry.workout.name}</span>
            <span className="flex shrink-0 flex-col items-end">
              {entryDescriptions(entry, units).map((description, index) => {
                const isRecord = isInSet(best, entry.id, index);
                const isOneRepMax = !oneRepMaxIsBest && isInSet(oneRepMax, entry.id, index);
                // The trophy on the first entry of the set, of a unilateral set the right side
                const trophy = isRecord
                  ? best?.index === index && "record"
                  : isOneRepMax && oneRepMax?.index === index && "oneRepMax";
                return (
                  <span
                    key={index}
                    className={`flex items-center gap-1 ${isRecord ? "font-semibold text-app" : isOneRepMax ? "font-semibold" : ""}`}
                  >
                    {trophy === "record" && <Trophy size={12} className="fill-current" aria-label="Personal record" />}
                    {trophy === "oneRepMax" && (
                      <Trophy size={12} className="fill-current text-silver" aria-label="Highest estimated one-rep max" />
                    )}
                    {description}
                  </span>
                );
              })}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
