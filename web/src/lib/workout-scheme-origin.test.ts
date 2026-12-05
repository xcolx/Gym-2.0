import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { clearWorkoutSchemeOrigin, recordWorkoutSchemeOrigin, workoutSchemeOrigin } from "./workout-scheme-origin";

let values: Map<string, string>;

beforeEach(() => {
  values = new Map();
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => void values.set(key, value),
    },
  });
});

afterEach(() => vi.unstubAllGlobals());

describe("workout scheme origin", () => {
  it("records and forgets the origin per workout", () => {
    recordWorkoutSchemeOrigin("a", "push", ["bench", "dips"]);
    recordWorkoutSchemeOrigin("b", "pull", ["pullUps"]);
    clearWorkoutSchemeOrigin("a");
    expect(workoutSchemeOrigin("a")).toBeNull();
    expect(workoutSchemeOrigin("b")).toEqual({ schemeId: "pull", exerciseIds: ["pullUps"] });
  });

  it("ignores stored values it can't read", () => {
    values.set("gym2.workoutSchemeOrigin", "{broken");
    expect(workoutSchemeOrigin("a")).toBeNull();
    values.set("gym2.workoutSchemeOrigin", JSON.stringify({ a: "push" }));
    expect(workoutSchemeOrigin("a")).toBeNull();
  });
});
