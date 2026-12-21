import { exerciseLibraryMetadata, ExerciseLibraryPage } from "@/components/exercises/public-routes";

// A server component: the list is in the HTML for crawlers, the search and the filters work in the browser. In German
// at /de/exercises (app/[lang]/exercises).

export const metadata = exerciseLibraryMetadata("en");

export default function PublicExercisesPage() {
  return <ExerciseLibraryPage language="en" />;
}
