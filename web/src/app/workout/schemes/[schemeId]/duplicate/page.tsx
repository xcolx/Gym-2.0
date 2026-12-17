"use client";

import { notFound, useParams, useRouter } from "next/navigation";

import { AddScheme } from "@/components/workout/AddScheme";
import { useScheme } from "@/lib/repo/hooks";
import { t } from "@/lib/i18n";

/**
 * A new workout scheme prefilled with the exercises of another one and its name with " 2" added, opened from the menu
 * of a scheme on the workout screen (the duplicate of WorkoutSchemesView.swift). The scheme id is in the path, so the
 * page survives reloads.
 */
export default function DuplicateSchemePage() {
  const router = useRouter();
  const { schemeId } = useParams<{ schemeId: string }>();
  const scheme = useScheme(schemeId);

  if (scheme === undefined) return null;
  if (scheme === null) notFound();

  return (
    <AddScheme
      key={scheme.id}
      back={{ href: "/workout", label: t`Workout` }}
      onSaved={() => router.replace("/workout")}
      initialTitle={`${scheme.name} 2`}
      initialList={scheme.exercises}
    />
  );
}
