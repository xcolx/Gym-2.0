"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import { Check, CircleMinus, Info, Plus } from "lucide-react";

import { CreateExercise } from "@/components/workout/CreateExercise";
import { ExerciseCatalog, ExerciseRowSeparator, type PersonalExerciseData } from "@/components/workout/ExerciseCatalog";
import { ExerciseDetail } from "@/components/workout/ExerciseDetail";
import { BottomActionBar, PrimaryButton } from "@/components/ui/PrimaryButton";
import { Sheet, SheetButton, useBackToClose } from "@/components/ui/overlay";
import { pickedPositions, withoutLastPick } from "@/lib/domain/workout-setup";
import { useEquipment, useExercisePerformedCounts, useExercises, useMuscleGroups, useMuscles, useReferenceData } from "@/lib/repo/hooks";
import type { Exercise, LocalId } from "@/types/models";
import { t } from "@/lib/i18n";

/**
 * Port of ExercisesView.swift, presented as a sheet: all exercises to pick from, filtered and searched. Tapping an
 * exercise picks it, again with every tap, since an exercise can be in a workout more than once. "Add" passes them in
 * the picked order to `onAdd` and closes the sheet. Opening it again starts empty, like on iOS.
 */
export function ExercisesSheet({
  open,
  onClose,
  onAdd,
}: {
  open: boolean;
  onClose: () => void;
  onAdd: (exercises: Exercise[]) => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} label={t`Exercises`} grouped>
      <ExercisesNavigation onClose={onClose} onAdd={onAdd} />
    </Sheet>
  );
}

/** The NavigationStack of the sheet: the list and the detail of an exercise */
function ExercisesNavigation({ onClose, onAdd }: { onClose: () => void; onAdd: (exercises: Exercise[]) => void }) {
  const [detailId, setDetailId] = useState<LocalId | null>(null);
  /** In the order they were picked, the same exercise more than once if it was picked again */
  const [picked, setPicked] = useState<LocalId[]>([]);
  const exercises = useExercises();
  const back = useCallback(() => setDetailId(null), []);
  // the back button of Android goes back to the list, like the back of the NavigationStack
  useBackToClose(detailId !== null, back);

  const add = () => {
    const byId = new Map((exercises ?? []).map((exercise) => [exercise.id, exercise]));
    onAdd(picked.flatMap((id) => byId.get(id) ?? []));
    onClose();
  };

  return (
    <>
      {/* The list stays mounted under the detail, so the search and the scroll position are kept */}
      <div className={detailId ? "hidden" : "flex min-h-0 flex-1 flex-col"}>
        <ExerciseList
          exercises={exercises}
          picked={picked}
          onPick={(id) => setPicked((current) => [...current, id])}
          onUnpick={(id) => setPicked((current) => withoutLastPick(current, id))}
          onClear={() => setPicked([])}
          onAdd={add}
          onClose={onClose}
          onShow={setDetailId}
        />
      </div>
      {detailId && (
        <ExerciseDetail
          exerciseId={detailId}
          backLabel={t`Exercises`}
          onBack={back}
          pickedCount={picked.filter((id) => id === detailId).length}
          onAdd={(exercise) => {
            setPicked((current) => [...current, exercise.id]);
            back();
          }}
        />
      )}
    </>
  );
}

function ExerciseList({
  exercises,
  picked,
  onPick,
  onUnpick,
  onClear,
  onAdd,
  onClose,
  onShow,
}: {
  exercises: Exercise[] | undefined;
  picked: LocalId[];
  onPick: (id: LocalId) => void;
  onUnpick: (id: LocalId) => void;
  onClear: () => void;
  onAdd: () => void;
  onClose: () => void;
  onShow: (id: LocalId) => void;
}) {
  return (
    <ExerciseBrowser
      exercises={exercises}
      header={(create) => (
        <div className="relative flex h-11 shrink-0 items-center justify-between px-4">
          <SheetButton onClick={onClose}>{t`Cancel`}</SheetButton>
          <h2 className="absolute inset-x-24 text-center text-headline font-semibold">{t`Exercises`}</h2>
          <CreateExerciseButton onClick={create} />
        </div>
      )}
      row={(exercise, label) => (
        <ExerciseRow
          key={exercise.id}
          exercise={exercise}
          label={label}
          positions={pickedPositions(picked, exercise.id)}
          onPick={() => onPick(exercise.id)}
          onUnpick={() => onUnpick(exercise.id)}
          onShow={() => onShow(exercise.id)}
        />
      )}
      bottomBar={
        <BottomActionBar inSheet>
          {picked.length > 0 && (
            <button
              type="button"
              onClick={onClear}
              className="h-[52px] shrink-0 rounded-2xl bg-field/40 px-4 text-headline font-semibold transition-[scale,opacity] active:scale-[0.98] active:opacity-70"
            >
              {t`Clear`}
            </button>
          )}
          <PrimaryButton disabled={picked.length === 0} onClick={onAdd}>
            {picked.length === 0 ? t`Tap exercises to add them` : t`Add ${picked.length} exercises`}
          </PrimaryButton>
        </BottomActionBar>
      }
    />
  );
}

/** The "+" of the bar above the exercise list, which creates an exercise */
export function CreateExerciseButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" aria-label={t`Create exercise`} className="z-10 flex h-11 items-center text-app active:opacity-50" onClick={onClick}>
      <Plus size={26} aria-hidden />
    </button>
  );
}

/**
 * ExerciseBrowser of ExercisesView.swift: the list of all exercises of the exercise picker and the exercise library
 * (ExerciseCatalog) with the reference data of the local database, the sorts by the workouts and likes of the user and
 * "Create exercise". `header` is the bar above it
 * with the "+" that calls `create`, `row` makes the row of an exercise from its label (the picker one picks it, the
 * library one opens its details), `bottomBar` is below it.
 */
export function ExerciseBrowser({
  exercises,
  header,
  row,
  bottomBar,
}: {
  exercises: Exercise[] | undefined;
  header: (create: () => void) => ReactNode;
  row: (exercise: Exercise, label: ReactNode) => ReactNode;
  bottomBar?: ReactNode;
}) {
  const [creating, setCreating] = useState(false);
  const muscleGroups = useMuscleGroups();
  const muscles = useMuscles();
  const equipment = useEquipment();
  const reference = useReferenceData();
  const counts = useExercisePerformedCounts();
  const personal = useMemo<PersonalExerciseData<Exercise>>(
    () => ({ performedCount: (exercise) => counts?.get(exercise.id) ?? 0, like: (exercise) => exercise.like }),
    [counts],
  );

  return (
    <>
      <ExerciseCatalog
        exercises={exercises}
        muscleGroups={muscleGroups ?? []}
        muscles={muscles ?? []}
        equipment={equipment ?? []}
        reference={reference}
        header={header(() => setCreating(true))}
        row={row}
        bottomBar={bottomBar}
        personal={personal}
        emptyAction={
          <button type="button" className="font-medium text-app active:opacity-50" onClick={() => setCreating(true)}>
            {t`Create exercise`}
          </button>
        }
      />
      <CreateExercise open={creating} exercise={null} onClose={() => setCreating(false)} />
    </>
  );
}

/** exerciseRow of ExercisesView: a tap picks it, the minus removes the last pick, the info button opens the detail */
function ExerciseRow({
  exercise,
  label,
  positions,
  onPick,
  onUnpick,
  onShow,
}: {
  exercise: Exercise;
  label: ReactNode;
  positions: number[];
  onPick: () => void;
  onUnpick: () => void;
  onShow: () => void;
}) {
  const isPicked = positions.length > 0;
  return (
    <li
      className={`group/row relative flex items-center gap-1 ps-4 pe-2 transition-colors ${
        isPicked ? "bg-[color-mix(in_srgb,var(--app-color)_10%,var(--cell-bg))]" : ""
      }`}
    >
      <button
        type="button"
        onClick={onPick}
        aria-label={exercise.verified ? t`Add ${exercise.name}, verified` : t`Add ${exercise.name}`}
        className="flex min-w-0 flex-1 items-center gap-3 py-2 text-start active:opacity-60"
      >
        {label}
        {isPicked && (
          <span
            className="flex shrink-0 items-center gap-[3px] rounded-full bg-app px-2 py-1 text-caption1 font-bold tabular-nums text-app-foreground"
            aria-label={positions.length === 1 ? t`Added at position ${positions[0]}` : t`Added at positions ${positions.join(", ")}`}
          >
            <Check size={11} strokeWidth={4} aria-hidden />
            {positions.join(", ")}
          </span>
        )}
      </button>
      {isPicked && (
        <button
          type="button"
          aria-label={t`Remove ${exercise.name} once`}
          onClick={onUnpick}
          className="flex size-9 shrink-0 items-center justify-center text-secondary-label active:opacity-50"
        >
          <CircleMinus size={22} className="fill-current [&>path]:stroke-[var(--cell-bg)]" aria-hidden />
        </button>
      )}
      <button
        type="button"
        aria-label={t`Details of ${exercise.name}`}
        onClick={onShow}
        className="flex size-9 shrink-0 items-center justify-center text-app active:opacity-50"
      >
        <Info size={22} aria-hidden />
      </button>
      <ExerciseRowSeparator />
    </li>
  );
}
