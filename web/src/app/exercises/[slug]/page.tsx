import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";

import { PublicExerciseDetail } from "@/components/exercises/PublicExercises";
import { PUBLIC_EXERCISES_ROUTE } from "@/lib/auth/routes";
import { publicExerciseIdOfSlug, publicExerciseMetaDescription, type PublicLibrary } from "@/lib/domain/public-exercise";
import { exerciseDetailsText } from "@/lib/domain/workout-setup";
import { loadPublicLibrary } from "@/lib/public-exercises";

// The page of a verified exercise, /exercises/<id>-<name>. The id finds it, so an old name in the URL still works and
// is sent to the current one. The library is loaded at most every 5 minutes (lib/public-exercises.ts), not per exercise.

type Props = { params: Promise<{ slug: string }> };

async function findExercise(slug: string): Promise<{ library: PublicLibrary; exercise: PublicLibrary["exercises"][number] }> {
  const id = publicExerciseIdOfSlug(slug);
  if (id === null) notFound();
  const library = await loadPublicLibrary();
  const exercise = library.exercises.find((e) => e.serverId === id);
  if (!exercise) notFound();
  return { library, exercise };
}

const referenceOf = (library: PublicLibrary) => ({
  muscleGroups: new Map(library.muscleGroups.map((group) => [group.serverId, group])),
  equipment: new Map(library.equipment.map((equipment) => [equipment.serverId, equipment])),
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { library, exercise } = await findExercise((await params).slug);
  const title = `${exercise.name}: How To & Muscles Worked – Gym 2.0`;
  const description = publicExerciseMetaDescription(exercise, exerciseDetailsText(exercise, referenceOf(library)));
  const url = `${PUBLIC_EXERCISES_ROUTE}/${exercise.slug}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "article", url, siteName: "Gym 2.0", title, description },
  };
}

export default async function PublicExercisePage({ params }: Props) {
  const { slug } = await params;
  const { library, exercise } = await findExercise(slug);
  if (slug !== exercise.slug) permanentRedirect(`${PUBLIC_EXERCISES_ROUTE}/${exercise.slug}`);
  // Only the reference data, not the other exercises
  return <PublicExerciseDetail exercise={exercise} library={{ ...library, exercises: [] }} />;
}
