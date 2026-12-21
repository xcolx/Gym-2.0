import { describe, expect, it } from "vitest";

import { translator } from "@/lib/i18n";

import {
  publicExerciseIdOfSlug,
  publicExerciseMetaDescription,
  publicExerciseSlug,
  publicLibraryFromDTO,
  type PublicLibraryDTO,
} from "./public-exercise";

const DTO: PublicLibraryDTO = {
  exercises: [
    {
      id: 12,
      name: "Barbell Bench Press",
      description: "Lie on a bench.",
      aliases: ["Bench"],
      imageUrls: ["a".repeat(64)],
      muscleGroupId: 1,
      equipmentId: 2,
      reps: true,
      weights: true,
      time: false,
      intensity: false,
      distance: false,
      primaryMuscleIds: [3],
      secondaryMuscleIds: [4],
    },
  ],
  equipment: [{ id: 2, name: "Barbell" }],
  muscleGroups: [{ id: 1, name: "Chest" }],
  muscles: [{ id: 3, name: "Brust", englishName: "Chest" }],
};

describe("publicExerciseSlug", () => {
  it("is the id and the name in kebab case", () => {
    expect(publicExerciseSlug({ id: 12, name: "Barbell Bench Press" })).toBe("12-barbell-bench-press");
    expect(publicExerciseSlug({ id: 3, name: "  Überzüge (Pull-over)!" })).toBe("3-uberzuge-pull-over");
  });

  it("is the id alone without letters or digits in the name", () => {
    expect(publicExerciseSlug({ id: 7, name: "–" })).toBe("7");
  });
});

describe("publicExerciseIdOfSlug", () => {
  it("reads the id at the start", () => {
    expect(publicExerciseIdOfSlug("12-barbell-bench-press")).toBe(12);
    expect(publicExerciseIdOfSlug("12")).toBe(12);
    expect(publicExerciseIdOfSlug("12-old-name")).toBe(12);
  });

  it("is null without an id", () => {
    expect(publicExerciseIdOfSlug("bench-press")).toBeNull();
    expect(publicExerciseIdOfSlug("12abc")).toBeNull();
    expect(publicExerciseIdOfSlug("0-x")).toBeNull();
    expect(publicExerciseIdOfSlug("99999999999999999999")).toBeNull();
  });
});

describe("publicLibraryFromDTO", () => {
  it("maps to the fields of the app's models, the muscles without the server's image", () => {
    const library = publicLibraryFromDTO(DTO);
    expect(library.exercises[0]).toMatchObject({
      serverId: 12,
      slug: "12-barbell-bench-press",
      exerciseDescription: "Lie on a bench.",
      verified: true,
      tracksReps: true,
      tracksTime: false,
    });
    expect(library.muscles).toEqual([{ serverId: 3, name: "Brust", englishName: "Chest", imageUrl: "" }]);
    expect(library.equipment).toEqual([{ serverId: 2, name: "Barbell" }]);
  });
});

describe("publicExerciseMetaDescription", () => {
  const [exercise] = publicLibraryFromDTO(DTO).exercises;

  it("is the description, shortened at a word", () => {
    expect(publicExerciseMetaDescription(exercise, "")).toBe("Lie on a bench.");
    const long = publicExerciseMetaDescription({ ...exercise, exerciseDescription: "word ".repeat(60) }, "");
    expect(long.length).toBeLessThanOrEqual(155);
    expect(long.endsWith("word…")).toBe(true);
  });

  it("says what the exercise is without a description", () => {
    expect(publicExerciseMetaDescription({ ...exercise, exerciseDescription: null }, "Chest · Barbell")).toBe(
      "How to do Barbell Bench Press (Chest · Barbell): the muscles it trains and what to track per set, in Gym 2.0.",
    );
    expect(publicExerciseMetaDescription({ ...exercise, exerciseDescription: null }, "", translator("de"))).toBe(
      "So geht Barbell Bench Press: die trainierten Muskeln und was du pro Satz aufzeichnest, in Gym 2.0.",
    );
  });
});
