import type { Metadata } from "next";

import { exerciseMetadata, ExercisePage } from "@/components/exercises/public-routes";
import { translatedLanguage } from "@/lib/public-pages";

// The page of a verified exercise in a language besides English, /de/exercises/<id>-<name in it>

type Props = { params: Promise<{ lang: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return exerciseMetadata((await params).slug, await translatedLanguage(params));
}

export default async function TranslatedExercisePage({ params }: Props) {
  return <ExercisePage slug={(await params).slug} language={await translatedLanguage(params)} />;
}
