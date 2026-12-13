import { describe, expect, it } from "vitest";

import { makeExercise, makeWorkoutWithExercises } from "@/test/fixtures";
import type { WorkoutExercise } from "@/types/models";
import { CELEBRATION_DURATION, CELEBRATION_TIMING, celebrationBadges, celebrationEmojiCount, celebrationParticles } from "./celebration";

function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2 ** 31;
    return state / 2 ** 31;
  };
}

describe("celebrationEmojiCount", () => {
  it("is one per two minutes, at least one and at most 150", () => {
    expect(celebrationEmojiCount(0)).toBe(1);
    expect(celebrationEmojiCount(3)).toBe(1);
    expect(celebrationEmojiCount(61)).toBe(30);
    expect(celebrationEmojiCount(300)).toBe(150);
    expect(celebrationEmojiCount(10_000)).toBe(150);
  });
});

describe("celebrationParticles", () => {
  it("spreads the particles in a circle of 42 % of the shorter side", () => {
    const particles = celebrationParticles(100, 400, 800, seeded(3));
    expect(particles).toHaveLength(100);
    for (const particle of particles) {
      const radius = Math.hypot(particle.dx, particle.dy);
      expect(radius).toBeLessThanOrEqual(400 * 0.42 + 1e-9);
      expect(radius).toBeGreaterThanOrEqual(400 * 0.42 * Math.sqrt(0.05) - 1e-9);
      expect(particle.size).toBeGreaterThanOrEqual(28);
      expect(particle.size).toBeLessThanOrEqual(46);
      expect(Math.abs(particle.rotation)).toBeLessThanOrEqual(50);
    }
  });

  it("staggers the flights evenly over maxStagger in a random order", () => {
    const particles = celebrationParticles(5, 400, 400, seeded(7));
    expect(particles.map((particle) => particle.stagger).sort()).toEqual([0, 0.125, 0.25, 0.375, 0.5]);
    expect(particles.map((particle) => particle.id).sort()).toEqual([0, 1, 2, 3, 4]);
    for (const particle of particles) expect(particle.stagger).toBe(particle.id * 0.125);
    // shuffled: the random order isn't the order of the ids
    expect(particles.map((particle) => particle.id)).not.toEqual([0, 1, 2, 3, 4]);
  });

  it("doesn't stagger a single particle", () => {
    expect(celebrationParticles(1, 400, 400, seeded(1))[0].stagger).toBe(0);
  });

  it("lasts the explosion, the hold, the stagger and the flight", () => {
    const { explosion, hold, maxStagger, flight } = CELEBRATION_TIMING;
    expect(CELEBRATION_DURATION).toBeCloseTo(explosion + hold + maxStagger + flight);
  });
});

describe("celebration with a fixed seed", () => {
  it("has one emoji per two minutes, at least one and at most 150", () => {
    expect(celebrationEmojiCount(0)).toBe(1);
    expect(celebrationEmojiCount(61)).toBe(30);
    expect(celebrationEmojiCount(600)).toBe(150);
  });

  it("spreads the particles in a circle", () => {
    let seed = 1;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const particles = celebrationParticles(20, 400, 800, random);
    expect(particles).toHaveLength(20);
    expect(new Set(particles.map((particle) => particle.id)).size).toBe(20);
    for (const particle of particles) {
      expect(Math.hypot(particle.dx, particle.dy)).toBeLessThanOrEqual(168);
      expect(particle.size).toBeGreaterThanOrEqual(28);
      expect(particle.stagger).toBeLessThanOrEqual(0.5);
    }
  });
});

describe("celebrationBadges", () => {
  const bench = makeExercise({ name: "Bench Press" });
  const squat = makeExercise({ name: "Squat" });
  const run = makeExercise({ name: "Run", tracksReps: false, tracksWeights: false, tracksDistance: true });

  /** A workout at noon of the day in October 2026 */
  const workout = (day: number, sets: [typeof bench, Partial<WorkoutExercise>][], duration = 60, hour = 12) =>
    makeWorkoutWithExercises({ date: new Date(2026, 9, day, hour), duration }, sets);

  // three workouts a week apart, none on consecutive days
  const history = [
    workout(1, [[bench, { reps: [10], weights: [80] }], [run, { distance: [5000] }]], 90),
    workout(8, [[bench, { reps: [8], weights: [85] }], [squat, { reps: [5], weights: [100] }]], 70),
    workout(15, [[squat, { reps: [10], weights: [100] }]], 50),
  ];

  it("gives none to an ordinary workout", () => {
    expect(celebrationBadges(workout(22, [[bench, { reps: [5], weights: [60] }]], 30), history)).toEqual([]);
  });

  it("gives every badge in order, a trophy per beaten exercise record", () => {
    const ended = workout(
      17,
      [
        [bench, { reps: [10, 10], weights: [90, 90] }],
        [squat, { reps: [11], weights: [100] }],
        [run, { distance: [6000] }],
      ],
      80,
      6,
    );
    const yesterday = workout(16, [[bench, { reps: [1], weights: [20] }]], 10);
    // bench, squat and the longer run
    expect(celebrationBadges(ended, [...history, yesterday, ended])).toEqual(["⏳", "🏆", "🏆", "🏆", "🌅", "🔥", "📏", "🏋️‍♂️", "📈"]);
  });

  it("gives a trophy for a longer plank and a higher estimated one-rep max", () => {
    const plank = makeExercise({ name: "Plank", tracksReps: false, tracksWeights: true, tracksTime: true });
    const before = [workout(1, [[plank, { reps: null, weights: [82.3], time: [60] }], [bench, { reps: [5], weights: [100] }]])];
    expect(celebrationBadges(workout(22, [[plank, { reps: null, weights: [84], time: [59] }]]), before)).toEqual([]);
    expect(celebrationBadges(workout(22, [[plank, { reps: null, weights: [82.3], time: [61] }]]), before)).toEqual(["🏆"]);
    // 95 × 8 has a higher estimated one-rep max than 100 × 5
    expect(celebrationBadges(workout(22, [[bench, { reps: [8], weights: [95] }]]), before)).toContain("🏆");
    expect(celebrationBadges(workout(22, [[bench, { reps: [4], weights: [100] }]]), before)).toEqual([]);
  });

  it("gives no trophy for a failed attempt at a record", () => {
    expect(celebrationBadges(workout(22, [[bench, { reps: [5, 0], weights: [60, 120] }]], 30), history)).toEqual([]);
    expect(celebrationBadges(workout(22, [[bench, { reps: [5, 1], weights: [60, 120] }]], 30), history)).toContain("🏆");
  });

  it("gives a whale when the total volume passes another 150 tons", () => {
    const heavy = workout(2, [[squat, { reps: [100], weights: [1490] }]], 30); // 149 t
    expect(celebrationBadges(workout(22, [[bench, { reps: [1], weights: [10] }]], 5), [heavy])).toEqual([]);
    expect(celebrationBadges(workout(22, [[bench, { reps: [10], weights: [100] }]], 5), [heavy])).toContain("🐳");
  });

  it("gives a moon when it ends after 21:30", () => {
    expect(celebrationBadges(workout(22, [], 31, 21), history)).toEqual(["🌙"]);
    expect(celebrationBadges(workout(22, [], 30, 21), history)).toEqual([]);
    // past midnight
    expect(celebrationBadges(workout(22, [], 180, 22), history)).toContain("🌙");
    expect(celebrationBadges(workout(22, [], 5, 20), history)).toEqual([]);
  });

  it("gives the first workout a rocket, but no records, there is nothing to beat", () => {
    const first = workout(1, [[bench, { reps: [10], weights: [80] }], [run, { distance: [5000] }]], 90);
    expect(celebrationBadges(first, [first])).toEqual(["🚀"]);
  });
});
