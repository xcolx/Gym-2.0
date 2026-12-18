// The pages of the public exercise library in a language: app/exercises/... (English) and app/[lang]/exercises/...
// (the translated languages) render these. The library is loaded at most every 5 minutes per language
// (lib/public-exercises.ts), not per exercise.

import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";

import { PublicExerciseDetail, PublicExerciseLibrary } from "@/components/exercises/PublicExercises";
import { localizedPath, PUBLIC_EXERCISES_ROUTE } from "@/lib/auth/routes";
import { publicExerciseIdOfSlug, publicExerciseMetaDescription, type PublicLibrary } from "@/lib/domain/public-exercise";
import { exerciseDetailsText } from "@/lib/domain/workout-setup";
import { LANGUAGES, translator, type Language } from "@/lib/i18n";
import { loadPublicLibrary } from "@/lib/public-exercises";
import { languageAlternates, OPEN_GRAPH_LOCALES } from "@/lib/public-pages";

const libraryPath = (language: Language) => localizedPath(PUBLIC_EXERCISES_ROUTE, language);

export function exerciseLibraryMetadata(language: Language): Metadata {
  const t = translator(language);
  const title = t`Exercise Library – Gym 2.0`;
  return {
    title,
    description: t`Exercises with instructions, images and the muscles they train: search by name or filter by muscle group, muscle and equipment.`,
    alternates: languageAlternates(language, libraryPath),
    openGraph: { type: "website", url: libraryPath(language), siteName: "Gym 2.0", title, locale: OPEN_GRAPH_LOCALES[language] },
  };
}

export async function ExerciseLibraryPage({ language }: { language: Language }) {
  return <PublicExerciseLibrary library={await loadPublicLibrary(language)} language={language} />;
}

/** The page of a verified exercise, /exercises/<id>-<name>. The id finds it, so another name in the URL still works. */
async function findExercise(slug: string, language: Language) {
  const id = publicExerciseIdOfSlug(slug);
  if (id === null) notFound();
  const library = await loadPublicLibrary(language);
  const exercise = library.exercises.find((e) => e.serverId === id);
  if (!exercise) notFound();
  return { library, exercise };
}

/** The slug of the exercise in every language, whose name (and so its URL) differs */
async function slugsOf(id: number): Promise<Partial<Record<Language, string>>> {
  const libraries = await Promise.all(LANGUAGES.map((language) => loadPublicLibrary(language)));
  return Object.fromEntries(
    LANGUAGES.map((language, index) => [language, libraries[index].exercises.find((e) => e.serverId === id)?.slug]),
  );
}

const referenceOf = (library: PublicLibrary) => ({
  muscleGroups: new Map(library.muscleGroups.map((group) => [group.serverId, group])),
  equipment: new Map(library.equipment.map((equipment) => [equipment.serverId, equipment])),
});

const exercisePath = (slugs: Partial<Record<Language, string>>, id: number) => (language: Language) =>
  localizedPath(`${PUBLIC_EXERCISES_ROUTE}/${slugs[language] ?? id}`, language);

export async function exerciseMetadata(slug: string, language: Language): Promise<Metadata> {
  const t = translator(language);
  const { library, exercise } = await findExercise(slug, language);
  const title = t`${exercise.name}: How To & Muscles Worked – Gym 2.0`;
  const description = publicExerciseMetaDescription(exercise, exerciseDetailsText(exercise, referenceOf(library)), t);
  const pathOf = exercisePath(await slugsOf(exercise.serverId), exercise.serverId);
  return {
    title,
    description,
    alternates: languageAlternates(language, pathOf),
    openGraph: { type: "article", url: pathOf(language), siteName: "Gym 2.0", title, description, locale: OPEN_GRAPH_LOCALES[language] },
  };
}

export async function ExercisePage({ slug, language }: { slug: string; language: Language }) {
  const { library, exercise } = await findExercise(slug, language);
  if (slug !== exercise.slug) permanentRedirect(localizedPath(`${PUBLIC_EXERCISES_ROUTE}/${exercise.slug}`, language));
  // Only the reference data, not the other exercises
  return (
    <PublicExerciseDetail
      exercise={exercise}
      library={{ ...library, exercises: [] }}
      language={language}
      slugs={await slugsOf(exercise.serverId)}
    />
  );
}
