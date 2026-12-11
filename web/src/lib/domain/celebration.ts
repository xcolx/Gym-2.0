// The pure part of ios/Gym 2.0/Features/Workout/ActiveWorkout/WorkoutCelebrationView.swift and
// ios/Gym 2.0/Core/Domain/CelebrationBadges.swift

import type { WorkoutWithExercises } from "@/types/models";
import { BLUE_WHALE_KILOGRAMS } from "./interesting-facts";
import { summaryOfWorkoutExercises } from "./stats";
import { totalReps, volume } from "./workout-exercise";

export const CELEBRATION_TIMING = {
  /** Seconds of the explosion (a spring) */
  explosion: 0.45,
  /** Seconds the emojis stay scattered before they fly to the stats tab */
  hold: 0.5,
  /** Seconds of the flight */
  flight: 0.6,
  /** Spread over all emojis, so that they arrive one after the other */
  maxStagger: 0.5,
} as const;

/** The whole animation in seconds */
export const CELEBRATION_DURATION =
  CELEBRATION_TIMING.explosion + CELEBRATION_TIMING.hold + CELEBRATION_TIMING.maxStagger + CELEBRATION_TIMING.flight;

/**
 * One emoji per two minutes of the workout. At least one, so that short workouts also get one, and limited, so that a
 * workout that wasn't ended for hours doesn't make the animation stutter.
 */
export function celebrationEmojiCount(durationMinutes: number): number {
  return Math.min(Math.max(Math.trunc(durationMinutes / 2), 1), 150);
}

interface CelebrationParticle {
  id: number;
  /** Where it lands from the middle of the screen, in px */
  dx: number;
  dy: number;
  /** Degrees */
  rotation: number;
  /** Font size in px */
  size: number;
  /** Seconds it waits longer before it flies to the stats tab */
  stagger: number;
}

/** Random particles in a circle of 42 % of the shorter side of the screen, in random order */
export function celebrationParticles(count: number, width: number, height: number, random: () => number = Math.random): CelebrationParticle[] {
  const maxRadius = Math.min(width, height) * 0.42;
  const between = (min: number, max: number) => min + random() * (max - min);
  const particles = Array.from({ length: count }, (_, index): CelebrationParticle => {
    const angle = between(0, 2 * Math.PI);
    // the square root spreads them evenly over the circle instead of crowding the middle
    const radius = maxRadius * Math.sqrt(between(0.05, 1));
    return {
      id: index,
      dx: Math.cos(angle) * radius,
      dy: Math.sin(angle) * radius,
      rotation: between(-50, 50),
      size: between(28, 46),
      stagger: count > 1 ? (CELEBRATION_TIMING.maxStagger * index) / (count - 1) : 0,
    };
  });
  for (let i = particles.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [particles[i], particles[j]] = [particles[j], particles[i]];
  }
  return particles;
}

// MARK: - Badges

/** Shown at 1.5 times the size of the biceps emojis, so that they stand out */
export const CELEBRATION_BADGE_SCALE = 1.5;

/** How many consecutive days with a workout (the one of the ended workout included) give a 🔥 */
const STREAK_DAYS = 3;
/** The ended workout gets a ⏳ if it's among this many longest workouts */
const LONGEST_WORKOUTS = 3;

/**
 * The emojis the ended workout earned besides the biceps, in this order:
 * - 🚀 the first workout ever recorded
 * - ⏳ among the 3 longest workouts (once there are at least 3 others to compare with)
 * - 🐳 the total volume of all workouts passed another blue whale (see the "Heavy Lifter" interesting fact)
 * - 🏆 for every exercise whose personal record (the heaviest weight with the most reps) it beat
 * - 🌅 started before 8:00, 🌙 ended after 21:30 of the day it started, also past midnight (local time)
 * - 🔥 a workout on at least 3 consecutive days up to the day of the workout
 * - 📏 the longest total distance, 🏋️‍♂️ the highest volume, 📈 the most total reps of any workout
 *
 * The records need an earlier value to beat, so that the first workout or exercise doesn't earn them all.
 *
 * @param workout the ended workout
 * @param others the other finished workouts, the ended one may be among them (it's left out)
 */
export function celebrationBadges(workout: WorkoutWithExercises, others: readonly WorkoutWithExercises[]): string[] {
  const previous = others.filter((other) => other.id !== workout.id);
  const badges: string[] = [];

  // 🚀
  if (previous.length === 0) badges.push("🚀");

  // ⏳
  if (previous.length >= LONGEST_WORKOUTS && previous.filter((other) => other.duration > workout.duration).length < LONGEST_WORKOUTS) {
    badges.push("⏳");
  }

  const volumeOfWorkout = (w: WorkoutWithExercises) => w.workoutExercises.reduce((sum, we) => sum + volume(we), 0);
  const repsOfWorkout = (w: WorkoutWithExercises) => w.workoutExercises.reduce((sum, we) => sum + totalReps(we), 0);
  const distanceOfWorkout = (w: WorkoutWithExercises) =>
    w.workoutExercises.reduce((sum, we) => sum + (we.distance ?? []).reduce<number>((total, meters) => total + (meters ?? 0), 0), 0);

  // 🐳
  const volumeBefore = previous.reduce((sum, other) => sum + volumeOfWorkout(other), 0);
  const volumeAfter = volumeBefore + volumeOfWorkout(workout);
  if (Math.floor(volumeAfter / BLUE_WHALE_KILOGRAMS) > Math.floor(volumeBefore / BLUE_WHALE_KILOGRAMS)) {
    badges.push("🐳");
  }

  // 🏆
  const exerciseIds = new Set(workout.workoutExercises.flatMap((we) => (we.exerciseId === null ? [] : [we.exerciseId])));
  for (const exerciseId of exerciseIds) {
    const ofExercise = (w: WorkoutWithExercises) => w.workoutExercises.filter((we) => we.exerciseId === exerciseId);
    const record = summaryOfWorkoutExercises(ofExercise(workout)).personalRecord;
    const before = summaryOfWorkoutExercises(previous.flatMap(ofExercise)).personalRecord;
    if (record && before && (record.weight > before.weight || (record.weight === before.weight && record.reps > before.reps))) {
      badges.push("🏆");
    }
  }

  // 🌅 / 🌙
  if (workout.date.getHours() < 8) badges.push("🌅");
  const end = workout.date.getTime() + workout.duration * 60_000;
  const lateEvening = new Date(workout.date.getFullYear(), workout.date.getMonth(), workout.date.getDate(), 21, 30);
  if (end > lateEvening.getTime()) badges.push("🌙");

  // 🔥
  const dayOf = (date: Date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
  const workoutDays = new Set(previous.map((other) => dayOf(other.date)));
  let streak = 1;
  const day = new Date(workout.date.getFullYear(), workout.date.getMonth(), workout.date.getDate());
  while (streak < STREAK_DAYS) {
    day.setDate(day.getDate() - 1);
    if (!workoutDays.has(dayOf(day))) break;
    streak += 1;
  }
  if (streak >= STREAK_DAYS) badges.push("🔥");

  // 📏, 🏋️‍♂️ and 📈
  const isRecord = (valueOf: (w: WorkoutWithExercises) => number) => {
    const value = valueOf(workout);
    const best = Math.max(0, ...previous.map(valueOf));
    return value > 0 && best > 0 && value > best;
  };
  if (isRecord(distanceOfWorkout)) badges.push("📏");
  if (isRecord(volumeOfWorkout)) badges.push("🏋️‍♂️");
  if (isRecord(repsOfWorkout)) badges.push("📈");

  return badges;
}
