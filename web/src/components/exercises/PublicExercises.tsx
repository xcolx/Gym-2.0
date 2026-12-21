"use client";

// The public exercise library (/exercises) and the page of an exercise (/exercises/<slug>): the exercise library of the
// app (ExerciseLibrary.tsx, ExerciseDetail.tsx) with the verified exercises of the server instead of the local
// database. Rendered on the server too, so the list and the details are readable by crawlers. Every row is a link.
// In the language of the URL (/exercises, /de/exercises), the texts of the app's components too (PageLanguage).

import Link from "next/link";
import { useMemo } from "react";
import { ChevronRight } from "lucide-react";

import { PageHeader } from "@/components/ui/Page";
import { ExerciseCatalog, ExerciseRowSeparator } from "@/components/workout/ExerciseCatalog";
import { ExerciseDetailContent } from "@/components/workout/ExerciseDetailContent";
import { exerciseImageItems } from "@/components/workout/exercise-image";
import { publicImageUrl } from "@/lib/api/services/images";
import { LanguageMenu } from "@/components/ui/LanguageMenu";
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

/** The way into the app, at the right of the bar: /home, which sends signed-out visitors to the login */
function OpenAppLink() {
  const t = useT();
  return (
    <Link href={HOME_ROUTE} className="text-body font-semibold text-app active:opacity-50">
      {t`Open app`}
    </Link>
  );
}

/** The right of the bar: the language of the page and the way into the app */
function HeaderActions({ language, paths }: { language: Language; paths: Record<Language, string> }) {
  return (
    <div className="flex items-center gap-1.5">
      <LanguageMenu language={language} paths={paths} />
      <OpenAppLink />
    </div>
  );
}

export function PublicExerciseLibrary({ library, language }: { library: PublicLibrary; language: Language }) {
  return (
    <PageLanguage language={language}>
      <Library library={library} language={language} />
    </PageLanguage>
  );
}

function Library({ library, language }: { library: PublicLibrary; language: Language }) {
  const t = useT();
  const reference = useReference(library);
  return (
    <main className="mx-auto flex h-dvh w-full max-w-3xl flex-col bg-grouped">
      <ExerciseCatalog
        exercises={library.exercises}
        muscleGroups={library.muscleGroups}
        muscles={library.muscles}
        equipment={library.equipment}
        reference={reference}
        header={
          <PageHeader
            title={t`Exercises`}
            inline
            back={{ href: localizedPath("/", language), label: "Gym 2.0" }}
            trailing={<HeaderActions language={language} paths={localizedPaths(() => PUBLIC_EXERCISES_ROUTE)} />}
          />
        }
        row={(exercise, label) => (
          <li key={exercise.serverId} className="group/row relative">
            <Link
              href={localizedPath(`${PUBLIC_EXERCISES_ROUTE}/${exercise.slug}`, language)}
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
      <Detail exercise={exercise} library={library} language={language} slugs={slugs} />
    </PageLanguage>
  );
}

function Detail({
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
  const t = useT();
  const reference = useReference(library);
  const libraryPath = localizedPath(PUBLIC_EXERCISES_ROUTE, language);
  return (
    <main className="mx-auto flex h-dvh w-full max-w-3xl flex-col bg-grouped">
      <PageHeader
        title={exercise.name}
        inline
        wideTrailing
        back={{ href: libraryPath, label: t`Exercises` }}
        trailing={
          <HeaderActions
            language={language}
            paths={localizedPaths((other) => `${PUBLIC_EXERCISES_ROUTE}/${slugs[other] ?? exercise.serverId}`)}
          />
        }
      />
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-4 *:shrink-0 pb-6 pt-2">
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
