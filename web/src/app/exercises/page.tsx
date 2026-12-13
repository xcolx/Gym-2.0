import type { Metadata } from "next";

import { PublicExerciseLibrary } from "@/components/exercises/PublicExercises";
import { loadPublicLibrary } from "@/lib/public-exercises";

// A server component: the list is in the HTML for crawlers, the search and the filters work in the browser

export const metadata: Metadata = {
  title: "Exercise Library – Gym 2.0",
  description:
    "Exercises with instructions, images and the muscles they train: search by name or filter by muscle group, muscle and equipment.",
  alternates: { canonical: "/exercises" },
  openGraph: { type: "website", url: "/exercises", siteName: "Gym 2.0", title: "Exercise Library – Gym 2.0" },
};

export default async function PublicExercisesPage() {
  return <PublicExerciseLibrary library={await loadPublicLibrary()} />;
}
