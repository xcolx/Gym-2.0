// Port of ios/Gym 2.0/Core/Storage/WorkoutSchemeOrigin.swift

import type { LocalId } from "@/types/models";

const STORAGE_KEY = "gym2.workoutSchemeOrigin";

/** The scheme a workout in progress was started from and the exercises it started with, in their order */
export interface WorkoutSchemeOrigin {
  schemeId: LocalId;
  exerciseIds: LocalId[];
}

/** Key: the local id of the workout */
type Origins = Record<LocalId, WorkoutSchemeOrigin>;

function load(): Origins {
  if (typeof window === "undefined") return {};
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}");
    return parsed && typeof parsed === "object" ? (parsed as Origins) : {};
  } catch {
    return {};
  }
}

function save(origins: Origins) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(origins));
  } catch {
    // without storage the workout ends without the question, like on another device
  }
}

/**
 * Records that the workout was started from the scheme with these exercises, so that ending it can ask whether the
 * exercises changed during the workout should be saved to the scheme. Only stored on this device, never synced.
 */
export function recordWorkoutSchemeOrigin(workoutId: LocalId, schemeId: LocalId, exerciseIds: readonly LocalId[]) {
  save({ ...load(), [workoutId]: { schemeId, exerciseIds: [...exerciseIds] } });
}

export function workoutSchemeOrigin(workoutId: LocalId): WorkoutSchemeOrigin | null {
  const origin = load()[workoutId];
  return Array.isArray(origin?.exerciseIds) ? origin : null;
}

/** Forgets the origin, when the workout is ended or cancelled */
export function clearWorkoutSchemeOrigin(workoutId: LocalId) {
  const origins = load();
  if (!(workoutId in origins)) return;
  delete origins[workoutId];
  save(origins);
}
