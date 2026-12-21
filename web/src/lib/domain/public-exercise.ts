// The public exercise library (/exercises): the exercises of GET /v1/public/exercises in the shape of the app's models,
// so the list and the detail of the app can show them, and their URLs.

import { t as appT, type Translate } from "@/lib/i18n";
import type { Equipment, Muscle, MuscleGroup } from "@/types/models";

/** GET /v1/public/exercises, camelCased */
export interface PublicLibraryDTO {
  exercises: {
    id: number;
    name: string;
    description: string | null;
    aliases: string[];
    imageUrls: string[];
    muscleGroupId: number;
    equipmentId: number;
    reps: boolean;
    weights: boolean;
    time: boolean;
    intensity: boolean;
    distance: boolean;
    primaryMuscleIds: number[];
    secondaryMuscleIds: number[];
  }[];
  equipment: { id: number; name: string }[];
  muscleGroups: { id: number; name: string }[];
  muscles: { id: number; name: string; englishName?: string }[];
}

/** A verified exercise with the fields the list and the detail of the app use */
export interface PublicExercise {
  serverId: number;
  slug: string;
  name: string;
  aliases: string[];
  exerciseDescription: string | null;
  imageUrls: string[];
  muscleGroupId: number;
  equipmentId: number;
  primaryMuscleIds: number[];
  secondaryMuscleIds: number[];
  verified: true;
  tracksReps: boolean;
  tracksWeights: boolean;
  tracksTime: boolean;
  tracksIntensity: boolean;
  tracksDistance: boolean;
}

export interface PublicLibrary {
  exercises: PublicExercise[];
  muscleGroups: MuscleGroup[];
  /** Without the image of the server, which needs a login: the bundled images are shown */
  muscles: Muscle[];
  equipment: Equipment[];
}

/** "Barbell Bench Press" → "barbell-bench-press", "Überzüge" → "uberzuge" */
function slugify(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** The last segment of the URL of an exercise: "12-barbell-bench-press", the id alone if the name has no letters */
export function publicExerciseSlug(exercise: { id: number; name: string }): string {
  const name = slugify(exercise.name);
  return name ? `${exercise.id}-${name}` : String(exercise.id);
}

/** The id at the start of a slug, null if there is none */
export function publicExerciseIdOfSlug(slug: string): number | null {
  const match = /^(\d+)(?:-|$)/.exec(slug);
  const id = match ? Number(match[1]) : NaN;
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function publicLibraryFromDTO(dto: PublicLibraryDTO): PublicLibrary {
  return {
    exercises: dto.exercises.map((exercise) => ({
      serverId: exercise.id,
      slug: publicExerciseSlug(exercise),
      name: exercise.name,
      aliases: exercise.aliases,
      exerciseDescription: exercise.description,
      imageUrls: exercise.imageUrls,
      muscleGroupId: exercise.muscleGroupId,
      equipmentId: exercise.equipmentId,
      primaryMuscleIds: exercise.primaryMuscleIds,
      secondaryMuscleIds: exercise.secondaryMuscleIds,
      verified: true,
      tracksReps: exercise.reps,
      tracksWeights: exercise.weights,
      tracksTime: exercise.time,
      tracksIntensity: exercise.intensity,
      tracksDistance: exercise.distance,
    })),
    muscleGroups: dto.muscleGroups.map(({ id, name }) => ({ serverId: id, name })),
    muscles: dto.muscles.map(({ id, name, englishName }) => ({ serverId: id, name, englishName, imageUrl: "" })),
    equipment: dto.equipment.map(({ id, name }) => ({ serverId: id, name })),
  };
}

/**
 * The description for search engines: the start of the instructions, or what the exercise trains, in the language of
 * `t` (the app language by default)
 */
export function publicExerciseMetaDescription(exercise: PublicExercise, details: string, t: Translate = appT): string {
  const text = exercise.exerciseDescription?.replace(/\s+/g, " ").trim();
  if (text) return text.length <= 155 ? text : `${text.slice(0, 154).replace(/\s+\S*$/, "")}…`;
  return details
    ? t`How to do ${exercise.name} (${details}): the muscles it trains and what to track per set, in Gym 2.0.`
    : t`How to do ${exercise.name}: the muscles it trains and what to track per set, in Gym 2.0.`;
}
