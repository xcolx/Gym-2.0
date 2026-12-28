"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Shuffle } from "lucide-react";
import { Suspense, useState } from "react";

import { EditWorkout, SquareActionButton, StartLabel } from "@/components/workout/EditWorkout";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { InProgressWorkoutChooser } from "@/components/workout/InProgressWorkoutChooser";
import { useStartWorkout } from "@/components/workout/start-workout";
import {
  suggestionExerciseIds,
  suggestionLockedIds,
  suggestionRoute,
  suggestionSettings,
  useSuggestionHistory,
  useSuggestWorkout,
} from "@/components/workout/suggest-workout";
import { estimatedWorkoutMinutes, suggestedSetCount } from "@/lib/domain/suggest";
import { startWorkout } from "@/lib/repo";
import { useExerciseMap } from "@/lib/repo/hooks";
import type { Exercise, LocalId } from "@/types/models";
import { t } from "@/lib/i18n";

const DEFAULT_SUGGESTED_WORKOUT_NAME = t`Suggested workout`;

/**
 * Port of SuggestedWorkoutView.swift. The query has the local ids of the exercises and the settings (suggestionRoute),
 * so the page survives reloads and can be shuffled. A shuffle keeps the locked exercises.
 */
export default function SuggestedWorkoutPage() {
  // useSearchParams needs a boundary, the page is prerendered without a query
  return (
    <Suspense>
      <SuggestedWorkoutFromQuery />
    </Suspense>
  );
}

function SuggestedWorkoutFromQuery() {
  const query = useSearchParams();
  const exercises = useExerciseMap();

  if (!exercises) return null;
  // the list of the query when the page opens, later only the state of SuggestedWorkout
  const list = suggestionExerciseIds(query).flatMap((id: LocalId) => exercises.get(id) ?? []);
  return <SuggestedWorkout initialList={list} initialLocked={suggestionLockedIds(query)} />;
}

function SuggestedWorkout({ initialList, initialLocked }: { initialList: Exercise[]; initialLocked: LocalId[] }) {
  const router = useRouter();
  const settings = suggestionSettings(useSearchParams());
  const history = useSuggestionHistory();
  const suggest = useSuggestWorkout(history);
  const [title, setTitle] = useState("");
  const [list, setList] = useState(initialList);
  const [locked, setLocked] = useState<ReadonlySet<LocalId>>(() => new Set(initialLocked));
  const { start, chooser } = useStartWorkout();

  const shuffle = () => {
    if (!settings || !suggest) return;
    const shuffled = suggest(settings, { current: list, locked });
    setList(shuffled);
    // kept for a reload, without a new history entry
    router.replace(suggestionRoute(shuffled, settings, locked), { scroll: false });
  };

  const changeList = (next: Exercise[]) => {
    setList(next);
    // an exercise that is removed and added again isn't locked
    setLocked(new Set(next.map((exercise) => exercise.id).filter((id) => locked.has(id))));
  };

  const toggleLock = (id: LocalId) => {
    const next = new Set(locked);
    if (!next.delete(id)) next.add(id);
    setLocked(next);
  };

  return (
    <EditWorkout
      navTitle={t`Suggested workout`}
      back={{ href: "/workout/suggested/settings", label: t`Back` }}
      workoutTitle={title}
      onWorkoutTitleChange={setTitle}
      exerciseList={list}
      onExerciseListChange={changeList}
      locks={{ ids: locked, onToggle: toggleLock }}
      estimatedMinutes={history && list.length > 0 ? estimatedWorkoutMinutes(list, history) : undefined}
    >
      {settings && (
        <SquareActionButton
          label={t`Shuffle`}
          disabled={list.length > 0 && list.every((exercise) => locked.has(exercise.id))}
          onClick={shuffle}
        >
          <Shuffle size={21} aria-hidden />
        </SquareActionButton>
      )}
      <PrimaryButton
        disabled={list.length === 0}
        onClick={() => void start(() => startWorkout(title.trim() || DEFAULT_SUGGESTED_WORKOUT_NAME, list.map((e) => e.id), suggestedSetCount))}
      >
        <StartLabel />
      </PrimaryButton>
      <InProgressWorkoutChooser {...chooser} />
    </EditWorkout>
  );
}
