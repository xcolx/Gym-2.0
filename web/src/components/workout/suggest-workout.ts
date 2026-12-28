"use client";

import { useMemo } from "react";

import { suggestExercises, suggestionHistory, type SuggestionHistory, type SuggestionSettings } from "@/lib/domain/suggest";
import { useEquipment, useExercises, useFinishedWorkouts, useUserSettings } from "@/lib/repo/hooks";
import type { Exercise, LocalId } from "@/types/models";

/**
 * The route of a suggested workout: the local ids of its exercises and of the locked ones and its settings in the query,
 * so that it survives a reload and can be shuffled again. Only the query changes with a shuffle, which keeps the page
 * and the typed name.
 */
export function suggestionRoute(exercises: readonly Exercise[], settings: SuggestionSettings, locked: ReadonlySet<LocalId> = new Set()): string {
  const query = new URLSearchParams({
    exercises: exercises.map((exercise) => exercise.id).join(","),
    minutes: String(settings.minutes),
    equipment: settings.equipmentIds.join(","),
    muscles: settings.muscleIds.join(","),
    locked: [...locked].join(","),
  });
  return `/workout/suggested?${query}`;
}

const list = (query: URLSearchParams, name: string) => (query.get(name) ?? "").split(",").filter(Boolean);

/** The local ids of the exercises in the query of a suggestion route */
export function suggestionExerciseIds(query: URLSearchParams): LocalId[] {
  return list(query, "exercises");
}

/** The local ids of the locked exercises in the query of a suggestion route */
export function suggestionLockedIds(query: URLSearchParams): LocalId[] {
  return list(query, "locked");
}

/** The settings in the query of a suggestion route, null if they are missing */
export function suggestionSettings(query: URLSearchParams): SuggestionSettings | null {
  const minutes = Number(query.get("minutes"));
  if (!Number.isFinite(minutes) || minutes <= 0 || !query.has("equipment")) return null;
  return { minutes, equipmentIds: list(query, "equipment").map(Number), muscleIds: list(query, "muscles").map(Number) };
}

/** What the suggestion needs to know about the past workouts (WorkoutSuggestion.History), null while they are loading */
export function useSuggestionHistory(): SuggestionHistory | null {
  const workouts = useFinishedWorkouts();
  const trainingCycleDays = useUserSettings()?.trainingCycleDays;
  return useMemo(
    () => (workouts && trainingCycleDays !== undefined ? suggestionHistory(workouts, trainingCycleDays) : null),
    [workouts, trainingCycleDays],
  );
}

/**
 * Picks the exercises of a suggested workout (WorkoutSuggestion.exercises), with the list shown before and its locked
 * exercises for a shuffle. Null while the data is loading.
 */
export function useSuggestWorkout(
  history: SuggestionHistory | null,
): ((settings: SuggestionSettings, shown?: { current: readonly Exercise[]; locked: ReadonlySet<LocalId> }) => Exercise[]) | null {
  const equipment = useEquipment();
  const exercises = useExercises();
  if (!equipment || !exercises || !history) return null;
  return (settings, shown) => suggestExercises(settings, { exercises, equipment, history }, shown);
}
