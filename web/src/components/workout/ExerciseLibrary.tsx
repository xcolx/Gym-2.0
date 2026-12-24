"use client";

import { useCallback, useState } from "react";
import { ChevronRight } from "lucide-react";

import { PageHeader } from "@/components/ui/Page";
import { useBackToClose } from "@/components/ui/overlay";
import { ExerciseDetail } from "@/components/workout/ExerciseDetail";
import { ExerciseRowSeparator } from "@/components/workout/ExerciseCatalog";
import { CreateExerciseButton, ExerciseBrowser } from "@/components/workout/ExercisesSheet";
import { useExercises } from "@/lib/repo/hooks";
import type { LocalId } from "@/types/models";
import { t } from "@/lib/i18n";

/**
 * Port of ExerciseLibraryView.swift: all exercises to look at and create without a workout, from the workout start
 * screen. The list of the exercise picker, but a tap on an exercise opens its details.
 */
export function ExerciseLibrary() {
  const [detailId, setDetailId] = useState<LocalId | null>(null);
  const exercises = useExercises();
  const back = useCallback(() => setDetailId(null), []);
  // the back button of Android goes back to the list, like the back of the NavigationStack
  useBackToClose(detailId !== null, back);

  return (
    <main className="mx-auto flex h-[calc(100dvh-var(--tabbar-h)-env(safe-area-inset-bottom))] w-full max-w-3xl flex-col bg-grouped md:h-dvh">
      {/* The list stays mounted under the detail, so the search and the scroll position are kept */}
      <div className={detailId ? "hidden" : "flex min-h-0 flex-1 flex-col"}>
        <ExerciseBrowser
          exercises={exercises}
          header={(create) => (
            <PageHeader title={t`Exercises`} inline back={{ href: "/workout", label: t`Workout` }} trailing={<CreateExerciseButton onClick={create} />} />
          )}
          row={(exercise, label) => (
            <li key={exercise.id} className="group/row relative">
              <button
                type="button"
                onClick={() => setDetailId(exercise.id)}
                aria-label={exercise.verified ? t`${exercise.name}, verified` : exercise.name}
                className="flex w-full items-center gap-3 py-2 ps-4 pe-3 text-start active:bg-field/30"
              >
                {label}
                <ChevronRight size={18} strokeWidth={2.5} className="rtl:-scale-x-100 shrink-0 text-secondary-label/60" aria-hidden />
              </button>
              <ExerciseRowSeparator />
            </li>
          )}
        />
      </div>
      {detailId && (
        <div className="flex min-h-0 flex-1 flex-col pt-[env(safe-area-inset-top)] md:pt-4">
          <ExerciseDetail exerciseId={detailId} backLabel={t`Exercises`} onBack={back} />
        </div>
      )}
    </main>
  );
}
