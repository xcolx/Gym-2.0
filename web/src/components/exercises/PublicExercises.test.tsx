import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { publicLibraryFromDTO, type PublicLibraryDTO } from "@/lib/domain/public-exercise";
import { setAppLanguageForTesting } from "@/lib/i18n";

import { PublicExerciseDetail, PublicExerciseLibrary } from "./PublicExercises";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const DTO: PublicLibraryDTO = {
  exercises: [
    {
      id: 12,
      name: "Kniebeuge",
      description: null,
      aliases: ["Squat"],
      imageUrls: [],
      muscleGroupId: 1,
      equipmentId: 1,
      reps: true,
      weights: true,
      time: false,
      intensity: false,
      distance: false,
      primaryMuscleIds: [1],
      secondaryMuscleIds: [],
    },
  ],
  equipment: [{ id: 1, name: "Langhantel" }],
  muscleGroups: [{ id: 1, name: "Beine" }],
  muscles: [{ id: 1, name: "Quadrizeps" }],
};
const library = publicLibraryFromDTO(DTO);

afterEach(() => {
  setAppLanguageForTesting(null);
  push.mockClear();
});

describe("public exercise library", () => {
  it("is in the language of its URL, not the one of the app", async () => {
    setAppLanguageForTesting("en");
    render(<PublicExerciseLibrary library={library} language="de" />);

    expect(screen.getByRole("heading", { name: "Übungen" })).toBeTruthy();
    expect(screen.getByRole("searchbox", { name: "Übungen suchen" })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Kniebeuge/ }).getAttribute("href")).toBe("/de/exercises/12-kniebeuge");
    // The menu in the header opens the page in the other language
    await userEvent.click(screen.getByRole("button", { name: "Sprache" }));
    expect(screen.getByRole("menuitemradio", { name: "Deutsch" }).getAttribute("aria-checked")).toBe("true");
    await userEvent.click(screen.getByRole("menuitemradio", { name: "English" }));
    expect(push).toHaveBeenCalledExactlyOnceWith("/exercises");
  });

  it("stays English at /exercises for a visitor whose app language is German", async () => {
    setAppLanguageForTesting("de");
    render(<PublicExerciseLibrary library={library} language="en" />);

    expect(screen.getByRole("heading", { name: "Exercises" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Language" }));
    await userEvent.click(screen.getByRole("menuitemradio", { name: "Deutsch" }));
    expect(push).toHaveBeenCalledExactlyOnceWith("/de/exercises");
  });

  it("opens the page of an exercise in the other language", async () => {
    setAppLanguageForTesting("en");
    render(
      <PublicExerciseDetail
        exercise={library.exercises[0]}
        library={library}
        language="de"
        slugs={{ en: "12-squat", de: "12-kniebeuge" }}
      />,
    );

    expect(screen.getByText("Mit Gym 2.0 aufzeichnen")).toBeTruthy();
    expect(screen.getByText("Wdh.")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Sprache" }));
    await userEvent.click(screen.getByRole("menuitemradio", { name: "English" }));
    expect(push).toHaveBeenCalledExactlyOnceWith("/exercises/12-squat");
  });
});
