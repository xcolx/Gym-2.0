"use client";

// The public exercise library (/exercises) and the page of an exercise (/exercises/<slug>): the exercise library of the
// app (ExerciseLibrary.tsx, ExerciseDetail.tsx) with the verified exercises of the server instead of the local
// database. Rendered on the server too, so the list and the details are readable by crawlers. Every row is a link.

import Link from "next/link";
import { useMemo } from "react";
import { ChevronRight } from "lucide-react";

import { PageHeader } from "@/components/ui/Page";
import { ExerciseCatalog, ExerciseRowSeparator } from "@/components/workout/ExerciseCatalog";
import { ExerciseDetailContent } from "@/components/workout/ExerciseDetailContent";
import { exerciseImageItems } from "@/components/workout/exercise-image";
import { publicImageUrl } from "@/lib/api/services/images";
import { HOME_ROUTE, PUBLIC_EXERCISES_ROUTE } from "@/lib/auth/routes";
import type { PublicExercise, PublicLibrary } from "@/lib/domain/public-exercise";
import type { ReferenceData } from "@/types/models";

const byId = <T extends { serverId: number }>(items: readonly T[]) => new Map(items.map((item) => [item.serverId, item]));

function useReference(library: PublicLibrary): ReferenceData {
  return useMemo(
    () => ({ muscles: byId(library.muscles), muscleGroups: byId(library.muscleGroups), equipment: byId(library.equipment) }),
    [library],
  );
}

/** The way into the app, at the right of the bar: /home, which sends signed-out visitors to the login */
function OpenAppLink() {
  return (
    <Link href={HOME_ROUTE} className="text-body font-semibold text-app active:opacity-50">
      Open app
    </Link>
  );
}

export function PublicExerciseLibrary({ library }: { library: PublicLibrary }) {
  const reference = useReference(library);
  return (
    <main className="mx-auto flex h-dvh w-full max-w-3xl flex-col bg-grouped">
      <ExerciseCatalog
        exercises={library.exercises}
        muscleGroups={library.muscleGroups}
        muscles={library.muscles}
        equipment={library.equipment}
        reference={reference}
        header={<PageHeader title="Exercises" inline back={{ href: "/", label: "Gym 2.0" }} trailing={<OpenAppLink />} />}
        row={(exercise, label) => (
          <li key={exercise.serverId} className="group/row relative">
            <Link
              href={`${PUBLIC_EXERCISES_ROUTE}/${exercise.slug}`}
              prefetch={false}
              className="flex w-full items-center gap-3 py-2 pl-4 pr-3 text-left active:bg-field/30"
            >
              {label}
              <ChevronRight size={18} strokeWidth={2.5} className="shrink-0 text-secondary-label/60" aria-hidden />
            </Link>
            <ExerciseRowSeparator />
          </li>
        )}
      />
    </main>
  );
}

export function PublicExerciseDetail({ exercise, library }: { exercise: PublicExercise; library: PublicLibrary }) {
  const reference = useReference(library);
  return (
    <main className="mx-auto flex h-dvh w-full max-w-3xl flex-col bg-grouped">
      <PageHeader title={exercise.name} inline back={{ href: PUBLIC_EXERCISES_ROUTE, label: "Exercises" }} trailing={<OpenAppLink />} />
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-4 *:shrink-0 pb-6 pt-2">
        <ExerciseDetailContent
          exercise={exercise}
          images={exerciseImageItems(exercise.imageUrls, [])}
          muscles={library.muscles}
          reference={reference}
          imageSrc={publicImageUrl}
        />
        <section className="card flex flex-col items-start gap-3 p-4">
          <h2 className="text-headline font-semibold">Track it in Gym 2.0</h2>
          <p className="text-subheadline text-secondary-label">
            Log your sets of {exercise.name}, see your progress and which muscles you trained. Free, no ads, no tracking.
          </p>
          <Link
            href={HOME_ROUTE}
            className="rounded-full bg-app px-5 py-2.5 text-headline font-semibold text-app-foreground active:opacity-70"
          >
            Start training
          </Link>
        </section>
      </div>
    </main>
  );
}
