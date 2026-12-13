"use client";

// The list of ExercisesView.swift without the local database: searched, filtered by the chips above it and split by
// first letter. Used by the exercise picker and the exercise library of the app (ExerciseBrowser in ExercisesSheet.tsx)
// and by the public exercise library (/exercises), which gets its exercises from the server.

import { useMemo, useState, type ReactNode } from "react";
import { ChevronDown, Search, X } from "lucide-react";

import { ContentUnavailable } from "@/components/ui/ContentUnavailable";
import { ExerciseName } from "@/components/ui/ExerciseName";
import { HighlightedBody } from "@/components/ui/HighlightedBody";
import { Menu } from "@/components/ui/Menu";
import { SearchField } from "@/components/ui/SearchField";
import { exerciseSearchNames } from "@/lib/domain/exercise";
import { exercisesByLetter } from "@/lib/domain/exercise-form";
import { fuzzyFilter } from "@/lib/domain/fuzzy-search";
import { exerciseCountText, exerciseDetailsText, musclesWorked } from "@/lib/domain/workout-setup";
import type { Equipment, Exercise, Muscle, MuscleGroup, ReferenceData } from "@/types/models";

/** The fields of an exercise that the list shows, filters and searches */
export type CatalogExercise = Pick<
  Exercise,
  "name" | "aliases" | "verified" | "muscleGroupId" | "equipmentId" | "primaryMuscleIds" | "secondaryMuscleIds"
>;

/**
 * `header` is the bar above the list, `row` makes the row of an exercise from its label, `bottomBar` is below it and
 * `emptyAction` is offered when nothing matches (e.g. "Create exercise").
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
}) {
  const [query, setQuery] = useState("");
  const [muscleGroup, setMuscleGroup] = useState<number | null>(null);
  const [primaryMuscle, setPrimaryMuscle] = useState<number | null>(null);
  const [equipmentId, setEquipmentId] = useState<number | null>(null);
  const hasFilter = muscleGroup !== null || primaryMuscle !== null || equipmentId !== null;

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

  const rows = (list: E[]) => (
    <ul className="overflow-hidden rounded-[20px] bg-cell">
      {list.map((exercise) => row(exercise, <ExerciseRowLabel exercise={exercise} muscles={muscles} reference={reference} />))}
    </ul>
  );
  const sectionHeader = (text: string) => <h3 className="px-4 pb-1.5 text-footnote font-semibold text-secondary-label">{text}</h3>;

  return (
    <>
      {header}

      <SearchField value={query} onChange={setQuery} label="Search exercises" className="mx-4 mt-1" />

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
            Clear
            <X size={13} strokeWidth={3} aria-hidden />
          </button>
        )}
        <FilterChip title="Muscle group" value={muscleGroup} options={muscleGroups} onChange={setMuscleGroup} />
        <FilterChip title="Muscle" value={primaryMuscle} options={muscles} onChange={setPrimaryMuscle} />
        <FilterChip title="Equipment" value={equipmentId} options={equipment} onChange={setEquipmentId} />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">
        {exercises && filtered.length === 0 ? (
          <ContentUnavailable
            icon={Search}
            title="No exercises found"
            description={
              hasFilter ? "Try other filters or another search." : emptyAction ? "Try another search, or create the exercise." : "Try another search."
            }
          >
            {emptyAction}
          </ContentUnavailable>
        ) : query === "" ? (
          <div className="flex flex-col gap-4">
            {exercisesByLetter(filtered).map((group, index) => (
              <section key={group.letter}>
                {sectionHeader(index === 0 ? `${exerciseCountText(filtered.length)} · ${group.letter}` : group.letter)}
                {rows(group.exercises)}
              </section>
            ))}
          </div>
        ) : (
          // Ranked by how well they match, so not split by letter
          <section>
            {sectionHeader(exerciseCountText(filtered.length))}
            {rows(filtered)}
          </section>
        )}
      </div>

      {bottomBar}
    </>
  );
}

/** ExerciseRowLabel of ExercisesView.swift: the muscles worked on a body, the name and "Chest · Barbell" */
function ExerciseRowLabel({
  exercise,
  muscles,
  reference,
}: {
  exercise: CatalogExercise;
  muscles: readonly Muscle[];
  reference: Pick<ReferenceData, "muscleGroups" | "equipment"> | undefined;
}) {
  const worked = musclesWorked([exercise], muscles);
  return (
    <>
      <HighlightedBody className="h-12 w-10 shrink-0" primaryMuscles={worked.primary} secondaryMuscles={worked.secondary} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <ExerciseName name={exercise.name} verified={exercise.verified} className="break-words font-medium" />
        {reference && <span className="truncate text-caption1 text-secondary-label">{exerciseDetailsText(exercise, reference)}</span>}
      </span>
    </>
  );
}

/** The separator below a row of the exercise list, from the name on */
export function ExerciseRowSeparator() {
  return <span className="absolute bottom-0 left-[68px] right-0 h-px bg-separator group-last/row:hidden" aria-hidden />;
}

function chipClass(active: boolean) {
  return `flex shrink-0 items-center gap-1 rounded-full px-3 py-[7px] text-subheadline font-medium transition-colors ${
    active ? "bg-app text-app-foreground" : "bg-cell text-foreground"
  }`;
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
  const selected = options.find((option) => option.serverId === value);
  return (
    <Menu
      label={title}
      items={[
        { label: "All", checked: value === null, onSelect: () => onChange(null) },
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
