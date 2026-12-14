import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { muscles } from "@/test/fixtures";
import type { WorkoutSchemeWithExercises } from "@/types/models";
import { WorkoutSchemes } from "./WorkoutSchemes";

const makeSchemes = (names: string[]): WorkoutSchemeWithExercises[] =>
  names.map((name, index) => ({
    id: `scheme-${index}`,
    serverId: null,
    syncState: "created",
    clientUUID: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    name,
    lastPerformed: null,
    exercises: [],
  }));

const names = ["Push", "Pull", "Legs", "Upper", "Lower", "Full body", "Arms", "Core", "Back", "Chest", "Shoulders"];
const shownNames = () => screen.queryAllByRole("button", { name: /^Start / }).map((button) => button.getAttribute("aria-label"));

describe("WorkoutSchemes search", () => {
  it("shows no search field for 10 workouts or fewer", () => {
    render(<WorkoutSchemes schemes={makeSchemes(names.slice(0, 10))} muscles={muscles} />);
    expect(screen.queryByRole("searchbox", { name: "Search workouts" })).toBeNull();
    expect(screen.getAllByRole("listitem")).toHaveLength(10);
  });

  it("filters more than 10 workouts by name and says when none match", async () => {
    render(<WorkoutSchemes schemes={makeSchemes(names)} muscles={muscles} />);
    const user = userEvent.setup();
    const search = screen.getByRole("searchbox", { name: "Search workouts" });
    expect(screen.getAllByRole("listitem")).toHaveLength(11);

    await user.type(search, "pu");
    expect(shownNames()).toEqual(["Start Push", "Start Pull"]);

    await user.type(search, "zz");
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
    expect(screen.getByText("No workouts match “puzz”")).toBeTruthy();

    await user.clear(search);
    expect(screen.getAllByRole("listitem")).toHaveLength(11);
  });
});
