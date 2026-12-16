// The sort options of the exercise list (ExerciseSort in ExercisesView.swift): the exercises split into sections by
// first letter, equipment, how often they were performed or whether they are liked.

import { exercisesByLetter } from "./exercise-form";

export type ExerciseSort = "name" | "equipment" | "performed" | "like";

export const EXERCISE_SORTS: readonly ExerciseSort[] = ["name", "equipment", "performed", "like"];

/** The sorts that need the data of the user (workouts and likes), not offered by the public exercise library */
export const PERSONAL_EXERCISE_SORTS: ReadonlySet<ExerciseSort> = new Set(["performed", "like"]);

export const EXERCISE_SORT_LABELS: Record<ExerciseSort, string> = {
  name: "Name",
  equipment: "Equipment",
  performed: "Most performed",
  like: "Liked",
};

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
export function exerciseSections<Item extends { name: string; equipmentId: number }>(
  exercises: readonly Item[],
  sort: ExerciseSort,
  {
    searching,
    equipmentName,
    performedCount,
    like,
  }: {
    searching: boolean;
    equipmentName: (equipmentId: number) => string | undefined;
    performedCount: (exercise: Item) => number;
    like: (exercise: Item) => boolean | null | undefined;
  },
): ExerciseSection<Item>[] {
  switch (sort) {
    case "name":
      if (searching) return exercises.length > 0 ? [{ title: "", exercises: [...exercises] }] : [];
      return exercisesByLetter(exercises).map((group) => ({ title: group.letter, exercises: group.exercises }));

    case "equipment": {
      const groups = groupBy(exercises, (exercise) => equipmentName(exercise.equipmentId) ?? "Other");
      return [...groups.keys()]
        .sort((a, b) => ((a === "Other") !== (b === "Other") ? (a === "Other" ? 1 : -1) : compareTitles(a, b)))
        .map((title) => ({ title, exercises: groups.get(title)! }));
    }

    case "performed": {
      const counts = new Map(exercises.map((exercise) => [exercise, performedCount(exercise)]));
      // sort is stable: equal counts keep their order
      const performed = exercises.filter((exercise) => counts.get(exercise)! > 0).sort((a, b) => counts.get(b)! - counts.get(a)!);
      const never = exercises.filter((exercise) => counts.get(exercise)! === 0);
      return nonEmpty([
        { title: "Performed", exercises: performed },
        { title: "Never performed", exercises: never },
      ]);
    }

    case "like":
      return nonEmpty([
        { title: "Liked", exercises: exercises.filter((exercise) => like(exercise) === true) },
        { title: "Neutral", exercises: exercises.filter((exercise) => like(exercise) == null) },
        { title: "Disliked", exercises: exercises.filter((exercise) => like(exercise) === false) },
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
