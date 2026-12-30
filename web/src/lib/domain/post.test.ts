import { describe, expect, it } from "vitest";

import { makePostDTO } from "@/test/fixtures";
import { collapsedExercises, postDecision, withCongratulated } from "./post";

describe("postDecision", () => {
  it("asks unless the workouts are posted automatically or never was picked", () => {
    expect(postDecision({ post: undefined, autoPost: false, asks: true })).toBe("ask");
    expect(postDecision({ post: false, autoPost: false, asks: true })).toBe("ask");
    expect(postDecision({ post: undefined, autoPost: false, asks: false })).toBe("nothing");
    // the setting counts more than "Never" on this device
    expect(postDecision({ post: undefined, autoPost: true, asks: false })).toBe("post");
  });

  it("does nothing for a posted workout that was continued", () => {
    expect(postDecision({ post: true, autoPost: false, asks: true })).toBe("nothing");
    expect(postDecision({ post: true, autoPost: true, asks: true })).toBe("nothing");
  });
});

describe("collapsedExercises", () => {
  const exercises = (count: number) => Array.from({ length: count }, (_, i) => ({ exerciseId: i, name: `Exercise ${i}`, sets: 3 }));

  it("hides the exercises after the fifth, but never only one", () => {
    expect(collapsedExercises(exercises(6))).toEqual({ shown: exercises(6), hidden: 0 });
    expect(collapsedExercises(exercises(7))).toEqual({ shown: exercises(5), hidden: 2 });
  });
});

describe("withCongratulated", () => {
  it("counts the current user once", () => {
    const post = makePostDTO({ congrats: 2 });
    const congratulated = withCongratulated(post, true);
    expect(congratulated).toMatchObject({ congrats: 3, congratulated: true });
    expect(withCongratulated(congratulated, true)).toBe(congratulated);
    expect(withCongratulated(congratulated, false)).toEqual(post);
  });
});
