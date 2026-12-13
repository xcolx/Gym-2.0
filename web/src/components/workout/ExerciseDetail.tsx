"use client";

// Port of ios/Gym 2.0/Features/Workout/Exercises/ExerciseDetailView.swift

import { useEffect, useState } from "react";
import { ChevronLeft, Plus, ThumbsDown, ThumbsUp } from "lucide-react";

import { BottomActionBar, PrimaryButton } from "@/components/ui/PrimaryButton";
import { exerciseCanEdit, toggledLike } from "@/lib/domain/exercise";
import { setExerciseLike } from "@/lib/repo";
import { useExercise, useMuscles, useReferenceData } from "@/lib/repo/hooks";
import type { Exercise, LocalId } from "@/types/models";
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
        <button type="button" onClick={onBack} className="z-10 flex h-11 items-center pr-2 text-body text-app active:opacity-50">
          <ChevronLeft size={30} strokeWidth={2.25} className="-mr-0.5" aria-hidden />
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
              Edit
            </button>
          )}
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-4 *:shrink-0 pb-6 pt-2">
        <ExerciseDetailContent exercise={exercise} images={images} muscles={muscles ?? []} reference={reference} />
      </div>

      {onAdd && (
        <BottomActionBar inSheet>
          <PrimaryButton onClick={() => onAdd(exercise)}>
            <Plus size={20} strokeWidth={2.5} className="mr-1.5" aria-hidden />
            {pickedCount === 0 ? "Add to workout" : `Add again (${pickedCount + 1}×)`}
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
        aria-label={value ? "Like" : "Dislike"}
        aria-pressed={active}
        onClick={() => void setExerciseLike(exercise.id, toggledLike(exercise, value))}
        className="flex h-11 w-10 items-center justify-center text-app active:opacity-50"
      >
        <Icon size={21} className={active ? "fill-current" : ""} aria-hidden />
      </button>
    );
  });
}
