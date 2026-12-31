// The sort options of the exercise list (ExerciseSort in ExercisesView.swift): the exercises split into sections by
// first letter, equipment, how often they were performed, whether they are liked or whether they are verified.

import { t as appT, type Translate } from "@/lib/i18n";
import { exercisesByLetter } from "./exercise-form";

export type ExerciseSort = "name" | "equipment" | "performed" | "like" | "verified";

export const EXERCISE_SORTS: readonly ExerciseSort[] = ["name", "equipment", "performed", "like", "verified"];

/**
 * The sorts that need the data of the user (workouts, likes and custom exercises), not offered by the public exercise
 * library, which only has verified exercises
 */
export const PERSONAL_EXERCISE_SORTS: ReadonlySet<ExerciseSort> = new Set(["performed", "like", "verified"]);

/** The titles of the sorts, in the language of `t` (the app language by default) */
export function exerciseSortLabels(t: Translate = appT): Record<ExerciseSort, string> {
  return {
    name: t`Name`,
    equipment: t`Equipment`,
    performed: t`Most performed`,
    like: t`Liked`,
    verified: t`Verified`,
  };
}

export const EXERCISE_SORT_LABELS: Record<ExerciseSort, string> = exerciseSortLabels();

export function isExerciseSort(value: string): value is ExerciseSort {
  return (EXERCISE_SORTS as readonly string[]).includes(value);
}

/** A section of the list, `title` empty for one without a title (the search results sorted by name) */
export interface ExerciseSection<Item> {
  title: string;
  exercises: Item[];
}

/**
 * The exercises in sections for `sort`. The order of `exercises` (by name, or by how well they match the search) is
 * kept inside a section, apart from "performed", which puts the most performed first. With `searching` and the sort by
 * name they stay in one section in the order of the match instead of being split by letter.
 */
export function exerciseSections<Item extends { name: string; equipmentId: number; verified: boolean }>(
  exercises: readonly Item[],
  sort: ExerciseSort,
  {
    searching,
    equipmentName,
    performedCount,
    like,
    t = appT,
  }: {
    searching: boolean;
    equipmentName: (equipmentId: number) => string | undefined;
    performedCount: (exercise: Item) => number;
    like: (exercise: Item) => boolean | null | undefined;
    /** The language of the titles, the app language by default */
    t?: Translate;
  },
): ExerciseSection<Item>[] {
  switch (sort) {
    case "name":
      if (searching) return exercises.length > 0 ? [{ title: "", exercises: [...exercises] }] : [];
      return exercisesByLetter(exercises).map((group) => ({ title: group.letter, exercises: group.exercises }));

    case "equipment": {
      const other = t`Other`;
      const groups = groupBy(exercises, (exercise) => equipmentName(exercise.equipmentId) ?? other);
      return [...groups.keys()]
        .sort((a, b) => ((a === other) !== (b === other) ? (a === other ? 1 : -1) : compareTitles(a, b)))
        .map((title) => ({ title, exercises: groups.get(title)! }));
    }

    case "performed": {
      const counts = new Map(exercises.map((exercise) => [exercise, performedCount(exercise)]));
      // sort is stable: equal counts keep their order
      const performed = exercises.filter((exercise) => counts.get(exercise)! > 0).sort((a, b) => counts.get(b)! - counts.get(a)!);
      const never = exercises.filter((exercise) => counts.get(exercise)! === 0);
      return nonEmpty([
        { title: t`Performed`, exercises: performed },
        { title: t`Never performed`, exercises: never },
      ]);
    }

    case "like":
      return nonEmpty([
        { title: t`Liked`, exercises: exercises.filter((exercise) => like(exercise) === true) },
        { title: t`Neutral`, exercises: exercises.filter((exercise) => like(exercise) == null) },
        { title: t`Disliked`, exercises: exercises.filter((exercise) => like(exercise) === false) },
      ]);

    case "verified":
      return nonEmpty([
        { title: t`Custom exercises`, exercises: exercises.filter((exercise) => !exercise.verified) },
        { title: t`Verified`, exercises: exercises.filter((exercise) => exercise.verified) },
      ]);
  }
}

/** "12×" after the details of a row in the list sorted by "performed", "" for none */
export function performedCountText(count: number): string {
  return count > 0 ? `${count}×` : "";
}

/** How often each exercise is part of a workout, from the exercise ids of all workout exercises */
export function performedCounts<Id>(exerciseIds: readonly (Id | null)[]): Map<Id, number> {
  const counts = new Map<Id, number>();
  for (const id of exerciseIds) {
    if (id !== null) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

function groupBy<Item>(items: readonly Item[], key: (item: Item) => string): Map<string, Item[]> {
  const groups = new Map<string, Item[]>();
  for (const item of items) {
    const title = key(item);
    const group = groups.get(title) ?? [];
    group.push(item);
    groups.set(title, group);
  }
  return groups;
}

function nonEmpty<Item>(sections: ExerciseSection<Item>[]): ExerciseSection<Item>[] {
  return sections.filter((section) => section.exercises.length > 0);
}

function compareTitles(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}
