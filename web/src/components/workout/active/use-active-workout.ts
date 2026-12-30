"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { clearWorkoutStopwatches } from "@/components/workout/stopwatch-store";
import { offerPost } from "@/components/workout/post-prompt";
import { celebrateWorkout, setOpenedSinceTabEntered, setShownWorkout } from "@/components/workout/workout-navigation";
import { doneSetCount } from "@/lib/domain/active-workout";
import { exerciseUsesBodyweight } from "@/lib/domain/exercise";
import { suggestedWorkoutEnd } from "@/lib/domain/workout";
import {
  deleteWorkout,
  finishWorkout,
  updateScheme,
  workoutCelebrationBadges,
  workoutHasEnteredValues,
  workoutSchemeChanges,
  type WorkoutSchemeChanges,
} from "@/lib/repo";
import { useReferenceData, useUserSettings, useWorkout } from "@/lib/repo/hooks";
import { useWakeLock } from "@/lib/use-wake-lock";
import { clearWorkoutSchemeOrigin } from "@/lib/workout-scheme-origin";
import type { LocalId, WorkoutWithExercises } from "@/types/models";

/**
 * The workout of /workout/active/[workoutId] and leaving it: when it's ended or cancelled here, and when it's deleted
 * or ended elsewhere (e.g. on another device, the sync removes or changes the row).
 */
export function useActiveWorkout(workoutId: string) {
  const router = useRouter();
  const workout = useWorkout(workoutId);
  // set when the workout is closed here, so the change of the row doesn't close it a second time
  const leavingRef = useRef(false);

  const leave = useCallback(() => {
    leavingRef.current = true;
    setShownWorkout(null);
    // like the empty navigation path on iOS: the tab shows its root, also while other workouts are in progress
    setOpenedSinceTabEntered(true);
    clearWorkoutStopwatches(workoutId);
    clearWorkoutSchemeOrigin(workoutId);
    router.replace("/workout");
  }, [router, workoutId]);

  const inProgress = workout?.inProgress === true;
  useEffect(() => {
    if (inProgress) setShownWorkout(workoutId);
  }, [inProgress, workoutId]);

  // e.g. discarded while it was open, or finished on another device while it was open here
  const closedElsewhere = workout === null || (workout !== undefined && !workout.inProgress);
  useEffect(() => {
    if (closedElsewhere && !leavingRef.current) leave();
  }, [closedElsewhere, leave]);

  return { workout, leavingRef, leave };
}

/** Asked when a workout started from a scheme ends with changed exercises, `end` is when it ends */
export interface SchemeChangesQuestion {
  changes: WorkoutSchemeChanges;
  end?: Date;
}

/**
 * The state and actions of WhilstWorkoutView.swift: cancelling and ending the workout (with the suggested end, the
 * question to discard a workout without values and the one to save the changed exercises to its scheme), editing it
 * and the exercise shown in full screen. It keeps the screen on.
 */
export function useWhilstWorkout(workout: WorkoutWithExercises, leavingRef: React.RefObject<boolean>, onLeave: () => void) {
  const [asksToCancel, setAsksToCancel] = useState(false);
  const [editing, setEditing] = useState(false);
  const [suggestedEnd, setSuggestedEnd] = useState<Date | null>(null);
  const [asksToDiscardEmpty, setAsksToDiscardEmpty] = useState(false);
  const [schemeChanges, setSchemeChanges] = useState<SchemeChangesQuestion | null>(null);
  const [shownExercise, setShownExercise] = useState<LocalId | null>(null);
  const closeExercise = useCallback(() => setShownExercise(null), []);
  const settings = useUserSettings();
  useWakeLock(true);

  const cancel = async () => {
    leavingRef.current = true;
    await deleteWorkout(workout.id);
    onLeave();
  };

  /** Ends the workout at `at` (now if not given), after asking whether changed exercises are saved to the scheme */
  const end = async (at?: Date) => {
    // a failed read only costs the question
    const changes = await workoutSchemeChanges(workout.id).catch(() => null);
    if (changes) setSchemeChanges({ changes, end: at });
    else await finish(at);
  };

  /** The answer to the question of `schemeChanges`: the workout ends in both cases */
  const answerSchemeChanges = async ({ changes, end: at }: SchemeChangesQuestion, save: boolean) => {
    if (save) {
      // e.g. the scheme was deleted on another device in the meantime: the workout still ends
      await updateScheme(changes.schemeId, changes.schemeName, changes.exerciseIds).catch((error: unknown) =>
        console.error("Saving the changes of the workout to its scheme failed", error),
      );
    }
    await finish(at);
  };

  const finish = async (at?: Date) => {
    // ended first, so the workout isn't in progress anymore when it is left
    leavingRef.current = true;
    const { duration, deleted } = await finishWorkout(workout.id, at);
    // a failed read only costs the badges, the workout is still celebrated
    const badges = deleted ? [] : await workoutCelebrationBadges(workout.id).catch(() => []);
    onLeave();
    // e.g. the sets were emptied on another device in the meantime: nothing was saved, so there is nothing to celebrate
    if (deleted) return;
    celebrateWorkout(duration, badges);
    await offerPost(workout, settings?.autoPost ?? false);
  };

  const askToEnd = async () => {
    // Without any entered value finishing would delete the workout, so the user decides
    if (!(await workoutHasEnteredValues(workout.id))) {
      setAsksToDiscardEmpty(true);
      return;
    }
    const suggested = suggestedWorkoutEnd(workout, workout.lastChange ?? null);
    if (suggested) setSuggestedEnd(suggested);
    else void end();
  };

  return {
    asksToCancel,
    askToCancel: () => setAsksToCancel(true),
    closeCancel: () => setAsksToCancel(false),
    asksToDiscardEmpty,
    closeDiscardEmpty: () => setAsksToDiscardEmpty(false),
    schemeChanges,
    closeSchemeChanges: () => setSchemeChanges(null),
    answerSchemeChanges,
    suggestedEnd,
    closeSuggestedEnd: () => setSuggestedEnd(null),
    editing,
    startEditing: () => setEditing(true),
    stopEditing: () => setEditing(false),
    shownExercise,
    showExercise: setShownExercise,
    closeExercise,
    cancel,
    end,
    askToEnd,
  };
}

/** The sets with a value of every exercise of the workout, in their order (EndWorkoutView.doneSets) */
export function useDoneSetCounts(workout: WorkoutWithExercises): number[] {
  const settings = useUserSettings();
  const reference = useReferenceData();
  const bodyweight = settings?.bodyweight ?? 0;
  return workout.workoutExercises.map(({ exercise, ...sets }) =>
    doneSetCount(sets, !!exercise && !!reference && exerciseUsesBodyweight(exercise, reference), bodyweight),
  );
}
