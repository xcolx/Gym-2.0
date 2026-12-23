"use client";

// The list of ExercisesView.swift without the local database: searched, filtered and sorted by the chips above it and
// split into sections (by first letter for the sort by name). Used by the exercise picker and the exercise library of the app (ExerciseBrowser in ExercisesSheet.tsx)
// and by the public exercise library (/exercises), which gets its exercises from the server.

import { useMemo, useState, type ReactNode } from "react";
import { ArrowUpDown, ChevronDown, Search, X } from "lucide-react";

import { ContentUnavailable } from "@/components/ui/ContentUnavailable";
import { ExerciseName } from "@/components/ui/ExerciseName";
import { HighlightedBody } from "@/components/ui/HighlightedBody";
import { Menu } from "@/components/ui/Menu";
import { SearchField } from "@/components/ui/SearchField";
import { exerciseSearchNames } from "@/lib/domain/exercise";
import {
  exerciseSortLabels,
  EXERCISE_SORTS,
  exerciseSections,
  isExerciseSort,
  PERSONAL_EXERCISE_SORTS,
  performedCountText,
  type ExerciseSort,
} from "@/lib/domain/exercise-sort";
import { fuzzyFilter } from "@/lib/domain/fuzzy-search";
import { exerciseCountText, exerciseDetailsText, musclesWorked } from "@/lib/domain/workout-setup";
import { useLocalStorage } from "@/lib/use-local-storage";
import type { Equipment, Exercise, Muscle, MuscleGroup, ReferenceData } from "@/types/models";
import { useT } from "@/lib/i18n/page-language";

/** The fields of an exercise that the list shows, filters and searches */
export type CatalogExercise = Pick<
  Exercise,
  "name" | "aliases" | "verified" | "muscleGroupId" | "equipmentId" | "primaryMuscleIds" | "secondaryMuscleIds"
>;

/** The data of the user for the sorts by how often an exercise was performed and by its like */
export interface PersonalExerciseData<E> {
  performedCount: (exercise: E) => number;
  like: (exercise: E) => boolean | null | undefined;
}

/** The sort of the list, kept per device like @AppStorage("exerciseSort") on iOS */
const SORT_KEY = "exerciseSort";

/**
 * `header` is the bar above the list, `row` makes the row of an exercise from its label, `bottomBar` is below it and
 * `emptyAction` is offered when nothing matches (e.g. "Create exercise"). Without `personal` (the public library) it
 * can only be sorted by name and equipment. With `pageScroll` (the public library too, which has a footer below the
 * list) the list scrolls with the page and the search and the chips stick to its top, otherwise it scrolls on its own.
 */
export function ExerciseCatalog<E extends CatalogExercise>({
  exercises,
  muscleGroups,
  muscles,
  equipment,
  reference,
  header,
  row,
  bottomBar,
  emptyAction,
  personal,
  pageScroll = false,
}: {
  exercises: E[] | undefined;
  muscleGroups: readonly MuscleGroup[];
  muscles: readonly Muscle[];
  equipment: readonly Equipment[];
  reference: Pick<ReferenceData, "muscleGroups" | "equipment"> | undefined;
  header: ReactNode;
  row: (exercise: E, label: ReactNode) => ReactNode;
  bottomBar?: ReactNode;
  emptyAction?: ReactNode;
  personal?: PersonalExerciseData<E>;
  pageScroll?: boolean;
}) {
  const t = useT();
  const [query, setQuery] = useState("");
  const [muscleGroup, setMuscleGroup] = useState<number | null>(null);
  const [primaryMuscle, setPrimaryMuscle] = useState<number | null>(null);
  const [equipmentId, setEquipmentId] = useState<number | null>(null);
  const hasFilter = muscleGroup !== null || primaryMuscle !== null || equipmentId !== null;
  const [storedSort, setSort] = useLocalStorage(SORT_KEY, "name");
  const sorts = EXERCISE_SORTS.filter((option) => personal || !PERSONAL_EXERCISE_SORTS.has(option));
  const sort: ExerciseSort = isExerciseSort(storedSort) && sorts.includes(storedSort) ? storedSort : "name";

  // Sorted by name, or by how well they match the search (incl. the other names)
  const filtered = useMemo(() => {
    const matching = (exercises ?? []).filter(
      (e) =>
        (muscleGroup === null || e.muscleGroupId === muscleGroup) &&
        (equipmentId === null || e.equipmentId === equipmentId) &&
        (primaryMuscle === null || e.primaryMuscleIds.includes(primaryMuscle)),
    );
    return query ? fuzzyFilter(matching, query, exerciseSearchNames) : matching;
  }, [exercises, query, muscleGroup, primaryMuscle, equipmentId]);

  const sections = useMemo(
    () =>
      exerciseSections(filtered, sort, {
        searching: query !== "",
        equipmentName: (id) => reference?.equipment.get(id)?.name,
        performedCount: (exercise) => personal?.performedCount(exercise) ?? 0,
        like: (exercise) => personal?.like(exercise),
        t,
      }),
    [filtered, sort, query, reference, personal, t],
  );

  const rows = (list: E[]) => (
    <ul className="overflow-hidden rounded-[20px] bg-cell">
      {list.map((exercise) =>
        row(
          exercise,
          <ExerciseRowLabel
            exercise={exercise}
            muscles={muscles}
            reference={reference}
            extra={sort === "performed" ? performedCountText(personal?.performedCount(exercise) ?? 0) : ""}
          />,
        ),
      )}
    </ul>
  );
  const sectionHeader = (text: string) => <h3 className="px-4 pb-1.5 text-footnote font-semibold text-secondary-label">{text}</h3>;

  return (
    <>
      {header}

      <div className={pageScroll ? "sticky top-0 z-10 bg-grouped pt-[env(safe-area-inset-top)]" : "contents"}>
        <SearchField value={query} onChange={setQuery} label={t`Search exercises`} className="mx-4 mt-1" />

        {/* the filters as chips with a menu of their options, filled in the app color while one is set */}
        <div className="flex shrink-0 gap-2 overflow-x-auto px-4 py-2.5 [scrollbar-width:none]">
          {hasFilter && (
            <button
              type="button"
              className={chipClass(false)}
              onClick={() => {
                setMuscleGroup(null);
                setPrimaryMuscle(null);
                setEquipmentId(null);
              }}
            >
              {t`Clear`}
              <X size={13} strokeWidth={3} aria-hidden />
            </button>
          )}
          <SortChip value={sort} options={sorts} onChange={setSort} />
          <FilterChip title={t`Muscle group`} value={muscleGroup} options={muscleGroups} onChange={setMuscleGroup} />
          <FilterChip title={t`Muscle`} value={primaryMuscle} options={muscles} onChange={setPrimaryMuscle} />
          <FilterChip title={t`Equipment`} value={equipmentId} options={equipment} onChange={setEquipmentId} />
        </div>
      </div>

      <div className={pageScroll ? "px-4" : "min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4"}>
        {exercises && filtered.length === 0 ? (
          <ContentUnavailable
            icon={Search}
            title={t`No exercises found`}
            description={
              hasFilter ? t`Try other filters or another search.` : emptyAction ? t`Try another search, or create the exercise.` : t`Try another search.`
            }
          >
            {emptyAction}
          </ContentUnavailable>
        ) : (
          // Searched and sorted by name, they're ranked by how well they match in one section without a title
          <div className="flex flex-col gap-4">
            {sections.map((section, index) => (
              <section key={section.title}>
                {sectionHeader(
                  index === 0
                    ? [exerciseCountText(filtered.length, t), section.title].filter(Boolean).join(" · ")
                    : section.title,
                )}
                {rows(section.exercises)}
              </section>
            ))}
          </div>
        )}
      </div>

      {bottomBar}
    </>
  );
}

/**
 * ExerciseRowLabel of ExercisesView.swift: the muscles worked on a body, the name and "Chest · Barbell", followed by
 * `extra` (how often it was performed) if it isn't empty
 */
function ExerciseRowLabel({
  exercise,
  muscles,
  reference,
  extra,
}: {
  exercise: CatalogExercise;
  muscles: readonly Muscle[];
  reference: Pick<ReferenceData, "muscleGroups" | "equipment"> | undefined;
  extra: string;
}) {
  const worked = musclesWorked([exercise], muscles);
  const details = reference ? [exerciseDetailsText(exercise, reference), extra].filter(Boolean).join(" · ") : extra;
  return (
    <>
      <HighlightedBody className="h-12 w-10 shrink-0" primaryMuscles={worked.primary} secondaryMuscles={worked.secondary} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <ExerciseName name={exercise.name} verified={exercise.verified} className="break-words font-medium" />
        {details && <span className="truncate text-caption1 text-secondary-label">{details}</span>}
      </span>
    </>
  );
}

/** The separator below a row of the exercise list, from the name on */
export function ExerciseRowSeparator() {
  return <span className="absolute bottom-0 inset-s-[68px] inset-e-0 h-px bg-separator group-last/row:hidden" aria-hidden />;
}

function chipClass(active: boolean) {
  return `flex shrink-0 items-center gap-1 rounded-full px-3 py-[7px] text-subheadline font-medium transition-colors ${
    active ? "bg-app text-app-foreground" : "bg-cell text-foreground"
  }`;
}

/** SortChip of ExercisesView: the sort of the list with a menu of the options, filled while it isn't by name */
function SortChip({
  value,
  options,
  onChange,
}: {
  value: ExerciseSort;
  options: readonly ExerciseSort[];
  onChange: (value: ExerciseSort) => void;
}) {
  const t = useT();
  const labels = exerciseSortLabels(t);
  return (
    <Menu
      label={t`Sort by, ${labels[value]}`}
      items={options.map((option) => ({ label: labels[option], checked: option === value, onSelect: () => onChange(option) }))}
    >
      <span className={chipClass(value !== "name")}>
        <ArrowUpDown size={13} strokeWidth={3} aria-hidden />
        {labels[value]}
      </span>
    </Menu>
  );
}

/** FilterChip of ExercisesView: a filter by the server id of reference data with a menu of its options, null for all */
function FilterChip({
  title,
  value,
  options,
  onChange,
}: {
  title: string;
  value: number | null;
  options: readonly { serverId: number; name: string }[];
  onChange: (value: number | null) => void;
}) {
  const t = useT();
  const selected = options.find((option) => option.serverId === value);
  return (
    <Menu
      label={title}
      items={[
        { label: t`All`, checked: value === null, onSelect: () => onChange(null) },
        ...options.map((option) => ({ label: option.name, checked: option.serverId === value, onSelect: () => onChange(option.serverId) })),
      ]}
    >
      <span className={chipClass(selected !== undefined)}>
        <span className="max-w-[160px] truncate">{selected?.name ?? title}</span>
        <ChevronDown size={13} strokeWidth={3} aria-hidden />
      </span>
    </Menu>
  );
}
