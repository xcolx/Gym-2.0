"use client";

import { Copy, ListCollapse, Trophy } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { ContextPreview, type ContextPreviewAction } from "@/components/ui/ContextPreview";
import { Sheet, SheetButton, afterOverlayClose } from "@/components/ui/overlay";
import { useLongPressMenu } from "@/components/ui/use-long-press-menu";
import { PastWorkoutRecap, usePastWorkoutRecap } from "@/components/workout/PastWorkoutRecap";

import { formatDate } from "@/lib/domain/format";
import type { PersonalRecords, RecordSet } from "@/lib/domain/personal-record";
import { entryDescriptions, type HistoryEntry } from "@/lib/domain/stats-screens";
import type { LocalId, UnitSystem } from "@/types/models";
import { t } from "@/lib/i18n";

/** Whether the entry at `index` of the workout exercise belongs to the set (both sides of a unilateral set do) */
function isInSet(set: RecordSet | null, workoutExerciseId: string, index: number): boolean {
  return set?.workoutExerciseId === workoutExerciseId && index >= set.index && index < set.index + set.entries;
}

/**
 * Port of ExerciseHistoryCard.swift: the past times an exercise was done as a card, the newest first: the date, the
 * workout and every set. The set of the personal record has a trophy in the app color, the set of the highest
 * estimated one-rep max a silver one, unless it's the same set. With `scrolls` (while the exercise is done in a
 * workout) the card takes at most the space it gets and its rows scroll inside it. With `previewsWorkouts` (also there)
 * a long press or a right click on a row shows the recap of its workout above "Show workout" and, with `onUseSets`,
 * "Use these sets" (the context menu of the row on iOS); a tap on the recap opens it as a sheet.
 */
export function ExerciseHistoryCard({
  history,
  records,
  units,
  scrolls = false,
  previewsWorkouts = false,
  onUseSets,
}: {
  /** The newest first */
  history: readonly HistoryEntry[];
  records: PersonalRecords | null;
  units: { weightUnit: UnitSystem; distanceUnit: UnitSystem };
  scrolls?: boolean;
  previewsWorkouts?: boolean;
  /** In the workout in progress: takes the sets of the row over */
  onUseSets?: (entry: HistoryEntry) => void;
}) {
  const best = records?.best ?? null;
  const oneRepMax = records?.oneRepMax ?? null;
  const oneRepMaxIsBest = best !== null && oneRepMax?.workoutExerciseId === best.workoutExerciseId && oneRepMax.index === best.index;
  const [recap, setRecap] = useState<{ entry: HistoryEntry; shown: "preview" | "sheet" } | null>(null);
  const close = () => setRecap(null);

  const actions = (entry: HistoryEntry): ContextPreviewAction[] => [
    {
      label: t`Show workout`,
      icon: ListCollapse,
      // once the preview removed its entry of the history, which the sheet would add again
      onSelect: () => afterOverlayClose(() => setRecap({ entry, shown: "sheet" })),
    },
    ...(onUseSets ? [{ label: t`Use these sets`, icon: Copy, onSelect: () => onUseSets(entry) }] : []),
  ];

  return (
    <div className={`card ${scrolls ? "min-h-0 overflow-y-auto overscroll-y-contain" : "overflow-hidden"}`}>
      <ul>
        {history.map((entry) => (
          <Row key={entry.id} onPreview={previewsWorkouts ? () => setRecap({ entry, shown: "preview" }) : undefined}>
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
                    {trophy === "record" && <Trophy size={12} className="fill-current" aria-label={t`Personal record`} />}
                    {trophy === "oneRepMax" && (
                      <Trophy size={12} className="fill-current text-silver" aria-label={t`Highest estimated one-rep max`} />
                    )}
                    {description}
                  </span>
                );
              })}
            </span>
          </Row>
        ))}
      </ul>

      {recap && (
        <>
          <ContextPreview open={recap.shown === "preview"} onClose={close} label={t`Workout`} actions={actions(recap.entry)}>
            <Recap workoutId={recap.entry.workout.id} workoutExerciseId={recap.entry.id} onGone={close} />
          </ContextPreview>
          <Sheet
            open={recap.shown === "sheet"}
            onClose={close}
            label={t`Workout`}
            grouped
            trailing={
              <SheetButton bold onClick={close}>
                {t`Done`}
              </SheetButton>
            }
          >
            <Recap workoutId={recap.entry.workout.id} workoutExerciseId={recap.entry.id} onGone={close} />
          </Sheet>
        </>
      )}
    </div>
  );
}

function Recap({ workoutId, workoutExerciseId, onGone }: { workoutId: LocalId; workoutExerciseId: LocalId; onGone: () => void }) {
  const content = usePastWorkoutRecap(workoutId, workoutExerciseId);
  // deleted, e.g. on another device, while it was shown
  useEffect(() => {
    if (content === null) onGone();
  }, [content, onGone]);
  return content ? <PastWorkoutRecap content={content} /> : null;
}

const ROW = "mx-4 flex items-start gap-2 border-b border-separator py-3 text-subheadline last:border-b-0";

function Row({ onPreview, children }: { onPreview?: () => void; children: ReactNode }) {
  if (!onPreview) return <li className={ROW}>{children}</li>;
  return <PreviewingRow onPreview={onPreview}>{children}</PreviewingRow>;
}

/** No text selection and no callout of Safari on the long press, the row is highlighted while pressed */
function PreviewingRow({ onPreview, children }: { onPreview: () => void; children: ReactNode }) {
  const longPress = useLongPressMenu(onPreview);
  return (
    <li className={`${ROW} select-none [-webkit-touch-callout:none] active:opacity-60`} {...longPress}>
      {/* keyboards and screen readers, which don't do the long press */}
      <div
        role="button"
        tabIndex={0}
        aria-haspopup="dialog"
        className="-m-1 flex min-w-0 flex-1 items-start gap-2 rounded-md p-1 focus-visible:outline-2 focus-visible:outline-app"
        onKeyDown={(event) => {
          if (event.key !== "Enter" && event.key !== " ") return;
          event.preventDefault();
          onPreview();
        }}
      >
        {children}
      </div>
    </li>
  );
}
