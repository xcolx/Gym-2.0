import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { publicLibraryFromDTO, type PublicLibraryDTO } from "@/lib/domain/public-exercise";
import { setAppLanguageForTesting } from "@/lib/i18n";

import { PublicExerciseDetail, PublicExerciseLibrary } from "./PublicExercises";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));

/** The links of the language menu are in the HTML while it is closed too, for crawlers */
const languageLink = (name: string, hidden = false) => screen.getByRole("link", { name, hidden });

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

afterEach(() => setAppLanguageForTesting(null));

describe("public exercise library", () => {
  it("is in the language of its URL, not the one of the app", async () => {
    setAppLanguageForTesting("en");
    render(<PublicExerciseLibrary library={library} language="de" />);

    expect(screen.getByRole("heading", { name: "Übungen" })).toBeTruthy();
    expect(screen.getByRole("searchbox", { name: "Übungen suchen" })).toBeTruthy();
    // Only the footer links the library on its own page
    expect(screen.queryByRole("link", { name: "Übungen" })).toBeNull();
    expect(screen.getByRole("link", { name: "Übungsbibliothek" }).getAttribute("href")).toBe("/de/exercises");
    expect(screen.getByRole("link", { name: /Kniebeuge/ }).getAttribute("href")).toBe("/de/exercises/12-kniebeuge");
    // The menu in the header links the page in the other language
    expect(screen.queryByRole("link", { name: "English" })).toBeNull();
    expect(languageLink("English", true).getAttribute("href")).toBe("/exercises");
    await userEvent.click(screen.getByRole("button", { name: "Sprache" }));
    expect(languageLink("Deutsch").getAttribute("aria-current")).toBe("page");
    expect(languageLink("English").getAttribute("href")).toBe("/exercises");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("link", { name: "English" })).toBeNull();
  });

  it("stays English at /exercises for a visitor whose app language is German", async () => {
    setAppLanguageForTesting("de");
    render(<PublicExerciseLibrary library={library} language="en" />);

    expect(screen.getByRole("heading", { name: "Exercises" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Language" }));
    expect(languageLink("Deutsch").getAttribute("href")).toBe("/de/exercises");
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
    expect(languageLink("English").getAttribute("href")).toBe("/exercises/12-squat");
  });
});
