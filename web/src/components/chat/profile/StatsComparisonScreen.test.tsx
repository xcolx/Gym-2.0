import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import TotalsPage from "@/app/stats/totals/[metric]/page";
import { userApi } from "@/lib/api";
import { makeUserDTO, makeWorkoutWithExercises } from "@/test/fixtures";
import { StatsComparisonScreen } from "./StatsComparisonScreen";

const state = vi.hoisted(() => ({ workouts: [] as unknown[] }));
vi.mock("next/navigation", async (original) => ({ ...(await original<object>()), useParams: () => ({ metric: "workouts" }), useRouter: () => ({}) }));
vi.mock("@/lib/repo", () => ({ useUsersById: () => new Map() }));
vi.mock("@/lib/repo/hooks", () => ({
  useUserSettings: () => ({ weightUnit: 0, distanceUnit: 0, schemeColor: "#FF0000" }),
  useFinishedWorkouts: () => state.workouts,
}));

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 24, 12), toFake: ["Date"] });
  // newest first: 3 before the last 6 months and 1 in them
  state.workouts = [new Date(2026, 10, 1), new Date(2025, 2, 1), new Date(2025, 1, 1), new Date(2025, 0, 1)].map((date) =>
    makeWorkoutWithExercises({ date }, []),
  );
  vi.spyOn(userApi, "user").mockResolvedValue(makeUserDTO({ id: 2, username: "bea", statsVisibility: true }));
  vi.spyOn(userApi, "stats").mockResolvedValue({
    workouts: [
      { date: "2025-01-01", value: 200 },
      { date: "2026-12-01", value: 202 },
    ],
    trained: [],
    sets: [],
    reps: [],
    volume: [],
    distance: [],
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the absolute numbers or the increase", () => {
  it("compares only what the period added", async () => {
    render(<StatsComparisonScreen userId={2} metric="workouts" origin={{ kind: "chats" }} />);
    expect(await screen.findByText("202")).toBeDefined();
    expect(screen.getByText("+2 workouts in the last 6 months")).toBeDefined();

    await userEvent.click(screen.getByRole("radio", { name: "Increase" }));
    expect(screen.queryByText("202")).toBeNull();
    expect(screen.getByText("+1")).toBeDefined();
    expect(screen.getByText("+2")).toBeDefined();
    expect(screen.getAllByText("in the last 6 months")).toHaveLength(2);
  });

  it("switches the own total", async () => {
    render(<TotalsPage />);
    // the scale of the chart has a 4 too
    expect(screen.getByText("4", { selector: ".font-rounded" })).toBeDefined();

    await userEvent.click(screen.getByRole("radio", { name: "Increase" }));
    expect(screen.getByText("+1")).toBeDefined();
    expect(screen.getByText("in the last 6 months")).toBeDefined();

    await userEvent.click(screen.getByRole("radio", { name: "All" }));
    expect(screen.getByText("+4")).toBeDefined();
  });
});
