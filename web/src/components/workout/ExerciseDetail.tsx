"use client";

// Port of ios/Gym 2.0/Features/Workout/Exercises/ExerciseDetailView.swift

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, NotebookPen, Plus, ThumbsDown, ThumbsUp } from "lucide-react";

import { BottomActionBar, PrimaryButton } from "@/components/ui/PrimaryButton";
import { EXERCISE_LIMITS, exerciseCanEdit, exerciseNote, toggledLike } from "@/lib/domain/exercise";
import { characterCount, prefixUnicodeScalars } from "@/lib/domain/format";
import { setExerciseLike, setExerciseNote } from "@/lib/repo";
import { useExercise, useMuscles, useReferenceData } from "@/lib/repo/hooks";
import type { Exercise, LocalId } from "@/types/models";
import { t } from "@/lib/i18n";
import { CreateExercise } from "./CreateExercise";
import { ExerciseDetailContent } from "./ExerciseDetailContent";
import { exerciseImageItems } from "./exercise-image";

/**
 * The images, the muscles, the description and the tracked values of an exercise. In the exercise picker the bottom
 * bar adds it (once more) to the picked ones; without `onAdd` (e.g. in the performing workout, where it's already part
 * of it) there is none.
 */
export function ExerciseDetail({
  exerciseId,
  backLabel,
  onBack,
  onAdd,
  pickedCount = 0,
}: {
  exerciseId: LocalId;
  backLabel: string;
  onBack: () => void;
  onAdd?: (exercise: Exercise) => void;
  /** How often it's already picked */
  pickedCount?: number;
}) {
  const exercise = useExercise(exerciseId);
  const reference = useReferenceData();
  const muscles = useMuscles();
  const [editing, setEditing] = useState(false);

  // deleted, also on another device: back to the list
  useEffect(() => {
    if (exercise === null) onBack();
  }, [exercise, onBack]);

  if (!exercise) return null;

  const images = exerciseImageItems(exercise.imageUrls, exercise.pendingImages);
  const canEdit = exerciseCanEdit(exercise);

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-grouped">
      <header className="relative flex h-11 shrink-0 items-center justify-between px-2">
        <button type="button" onClick={onBack} className="z-10 flex h-11 items-center pe-2 text-body text-app active:opacity-50">
          <ChevronLeft size={30} strokeWidth={2.25} className="rtl:-scale-x-100 -me-0.5" aria-hidden />
          {backLabel}
        </button>
        <h1 className={`absolute truncate text-center text-headline font-semibold ${canEdit ? "inset-x-36" : "inset-x-28"}`}>
          {exercise.name}
        </h1>
        <div className="z-10 flex items-center">
          <LikeButtons exercise={exercise} />
          {/* verified exercises can't be changed */}
          {canEdit && (
            <button type="button" onClick={() => setEditing(true)} className="px-2 text-body text-app active:opacity-50">
              {t`Edit`}
            </button>
          )}
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-4 *:shrink-0 pb-6 pt-2">
        <ExerciseDetailContent
          exercise={exercise}
          images={images}
          muscles={muscles ?? []}
          reference={reference}
          afterName={<ExerciseNoteCard key={exercise.id} exercise={exercise} />}
        />
      </div>

      {onAdd && (
        <BottomActionBar inSheet>
          <PrimaryButton onClick={() => onAdd(exercise)}>
            <Plus size={20} strokeWidth={2.5} className="me-1.5" aria-hidden />
            {pickedCount === 0 ? t`Add to workout` : t`Add again (${pickedCount + 1}×)`}
          </PrimaryButton>
        </BottomActionBar>
      )}

      <CreateExercise open={editing} exercise={exercise} onClose={() => setEditing(false)} onDeleted={onBack} />
    </div>
  );
}

/** The thumbs up and down, the active one is filled. A tap on it takes the like or dislike back. */
function LikeButtons({ exercise }: { exercise: Exercise }) {
  return [true, false].map((value) => {
    const active = exercise.like === value;
    const Icon = value ? ThumbsUp : ThumbsDown;
    return (
      <button
        key={String(value)}
        type="button"
        aria-label={value ? t`Like` : t`Dislike`}
        aria-pressed={active}
        onClick={() => void setExerciseLike(exercise.id, toggledLike(exercise, value))}
        className="flex h-11 w-10 items-center justify-center text-app active:opacity-50"
      >
        <Icon size={21} className={active ? "fill-current" : ""} aria-hidden />
      </button>
    );
  });
}

/** How long after the last keystroke the note is saved, also when leaving the field or the view */
const NOTE_SAVE_DELAY_MS = 500;

/**
 * The note of the user on the exercise, e.g. the settings of the machine: a text field of two lines that can always be
 * changed, without the edit mode. It's saved while typing, an empty note deletes it.
 */
function ExerciseNoteCard({ exercise }: { exercise: Exercise }) {
  const stored = exercise.note ?? "";
  const [text, setText] = useState(stored);
  const focused = useRef(false);
  const pending = useRef<{ id: LocalId; text: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // A change of the sync, or the trimmed note after saving, is shown while the user isn't typing
  useEffect(() => {
    if (!focused.current && pending.current === null) setText(stored);
  }, [stored]);

  /** Returns the note that is saved, null if nothing changed since the last save */
  const save = (): string | null => {
    clearTimeout(timer.current);
    const change = pending.current;
    pending.current = null;
    if (!change) return null;
    void setExerciseNote(change.id, change.text);
    return exerciseNote(change.text) ?? "";
  };

  // Leaving the view saves what wasn't saved yet
  useEffect(
    () => () => {
      save();
    },
    [],
  );

  const length = characterCount(text.trim());
  return (
    <section className="card flex flex-col gap-2.5 p-4 [--placeholder:rgba(60,60,67,0.3)] dark:[--placeholder:rgba(235,235,245,0.3)]">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-headline font-semibold">
          <NotebookPen size={18} className="shrink-0 text-app" aria-hidden />
          {t`Notes`}
        </h2>
        {/* only close to the limit */}
        {length > EXERCISE_LIMITS.note - 50 && (
          <span className="text-caption1 tabular-nums text-secondary-label">
            {length}/{EXERCISE_LIMITS.note}
          </span>
        )}
      </div>
      <textarea
        value={text}
        onChange={(event) => {
          const limited = prefixUnicodeScalars(event.target.value, EXERCISE_LIMITS.note);
          setText(limited);
          pending.current = { id: exercise.id, text: limited };
          clearTimeout(timer.current);
          timer.current = setTimeout(save, NOTE_SAVE_DELAY_MS);
        }}
        onFocus={() => {
          focused.current = true;
        }}
        onBlur={() => {
          focused.current = false;
          // The note as it's stored (trimmed), or the one of a sync while the field was focused
          setText(save() ?? stored);
        }}
        placeholder={t`Machine settings, more weight next time, …`}
        aria-label={t`Notes`}
        rows={2}
        className="h-[2lh] w-full resize-none bg-transparent text-subheadline outline-none placeholder:text-[var(--placeholder)]"
      />
    </section>
  );
}

