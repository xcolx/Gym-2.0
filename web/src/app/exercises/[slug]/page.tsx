import type { Metadata } from "next";

import { exerciseMetadata, ExercisePage } from "@/components/exercises/public-routes";

// The page of a verified exercise, /exercises/<id>-<name>. The id finds it, so an old name in the URL still works and
// is sent to the current one. In German at /de/exercises/<id>-<German name> (app/[lang]/exercises/[slug]).

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return exerciseMetadata((await params).slug, "en");
}

export default async function PublicExercisePage({ params }: Props) {
  return <ExercisePage slug={(await params).slug} language="en" />;
}
