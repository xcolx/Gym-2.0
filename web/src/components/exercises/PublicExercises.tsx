"use client";

// The public exercise library (/exercises) and the page of an exercise (/exercises/<slug>): the exercise library of the
// app (ExerciseLibrary.tsx, ExerciseDetail.tsx) with the verified exercises of the server instead of the local
// database, between the header and the footer of the landing page. Rendered on the server too, so the list
// and the details are readable by crawlers. Every row is a link.
// In the language of the URL (/exercises, /de/exercises), the texts of the app's components too (PageLanguage).

import Link from "next/link";
import { useMemo } from "react";
import { ChevronRight } from "lucide-react";

import { PublicPage } from "@/components/landing/PublicPage";
import { PageHeader } from "@/components/ui/Page";
import { ExerciseCatalog, ExerciseRowSeparator } from "@/components/workout/ExerciseCatalog";
import { ExerciseDetailContent } from "@/components/workout/ExerciseDetailContent";
import { exerciseImageItems } from "@/components/workout/exercise-image";
import { publicImageUrl } from "@/lib/api/services/images";
import { HOME_ROUTE, localizedPath, localizedPaths, PUBLIC_EXERCISES_ROUTE } from "@/lib/auth/routes";
import type { PublicExercise, PublicLibrary } from "@/lib/domain/public-exercise";
import type { Language } from "@/lib/i18n";
import { PageLanguage, useT } from "@/lib/i18n/page-language";
import type { ReferenceData } from "@/types/models";

const byId = <T extends { serverId: number }>(items: readonly T[]) => new Map(items.map((item) => [item.serverId, item]));

function useReference(library: PublicLibrary): ReferenceData {
  return useMemo(
    () => ({ muscles: byId(library.muscles), muscleGroups: byId(library.muscleGroups), equipment: byId(library.equipment) }),
    [library],
  );
}

export function PublicExerciseLibrary({ library, language }: { library: PublicLibrary; language: Language }) {
  return (
    <PageLanguage language={language}>
      <PublicPage
        language={language}
        paths={localizedPaths(() => PUBLIC_EXERCISES_ROUTE)}
        exercisesLink={false}
        background="bg-grouped"
      >
        <Library library={library} language={language} />
      </PublicPage>
    </PageLanguage>
  );
}

function Library({ library, language }: { library: PublicLibrary; language: Language }) {
  const t = useT();
  const reference = useReference(library);
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col">
      <ExerciseCatalog
        pageScroll
        exercises={library.exercises}
        muscleGroups={library.muscleGroups}
        muscles={library.muscles}
        equipment={library.equipment}
        reference={reference}
        // No bar, the header of the page has the links. The title is only for screen readers and crawlers.
        header={<h1 className="sr-only">{t`Exercises`}</h1>}
        row={(exercise, label) => (
          <li key={exercise.serverId} className="group/row relative">
            <Link
              href={localizedPath(`${PUBLIC_EXERCISES_ROUTE}/${exercise.slug}`, language)}
              prefetch={false}
              className="flex w-full items-center gap-3 py-2 ps-4 pe-3 text-start active:bg-field/30"
            >
              {label}
              <ChevronRight size={18} strokeWidth={2.5} className="rtl:-scale-x-100 shrink-0 text-secondary-label/60" aria-hidden />
            </Link>
            <ExerciseRowSeparator />
          </li>
        )}
      />
    </main>
  );
}

/**
 * The page of an exercise. `slugs` are the last segments of its URL in every language (the name differs), for the
 * links to the other languages.
 */
export function PublicExerciseDetail({
  exercise,
  library,
  language,
  slugs,
}: {
  exercise: PublicExercise;
  library: PublicLibrary;
  language: Language;
  slugs: Partial<Record<Language, string>>;
}) {
  return (
    <PageLanguage language={language}>
      <PublicPage
        language={language}
        paths={localizedPaths((other) => `${PUBLIC_EXERCISES_ROUTE}/${slugs[other] ?? exercise.serverId}`)}
        background="bg-grouped"
      >
        <Detail exercise={exercise} library={library} language={language} />
      </PublicPage>
    </PageLanguage>
  );
}

function Detail({ exercise, library, language }: { exercise: PublicExercise; library: PublicLibrary; language: Language }) {
  const t = useT();
  const reference = useReference(library);
  const libraryPath = localizedPath(PUBLIC_EXERCISES_ROUTE, language);
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col">
      <PageHeader title={exercise.name} inline back={{ href: libraryPath, label: t`Exercises` }} />
      <div className="flex flex-col gap-4 px-4 pt-2">
        <ExerciseDetailContent
          exercise={exercise}
          images={exerciseImageItems(exercise.imageUrls, [])}
          muscles={library.muscles}
          reference={reference}
          imageSrc={publicImageUrl}
        />
        <section className="card flex flex-col items-start gap-3 p-4">
          <h2 className="text-headline font-semibold">{t`Track it in Gym 2.0`}</h2>
          <p className="text-subheadline text-secondary-label">
            {t`Log your sets of ${exercise.name}, see your progress and which muscles you trained. Free, no ads, no tracking.`}
          </p>
          <Link
            href={HOME_ROUTE}
            className="rounded-full bg-app px-5 py-2.5 text-headline font-semibold text-app-foreground active:opacity-70"
          >
            {t`Start training`}
          </Link>
        </section>
      </div>
    </main>
  );
}
