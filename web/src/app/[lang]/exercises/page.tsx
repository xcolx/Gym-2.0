import type { Metadata } from "next";

import { exerciseLibraryMetadata, ExerciseLibraryPage } from "@/components/exercises/public-routes";
import { translatedLanguage } from "@/lib/public-pages";

// The public exercise library in a language besides English, /de/exercises (app/exercises in English)

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return exerciseLibraryMetadata(await translatedLanguage(params));
}

export default async function TranslatedExercisesPage({ params }: Props) {
  return <ExerciseLibraryPage language={await translatedLanguage(params)} />;
}
