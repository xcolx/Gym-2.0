"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { EditWorkout, SaveLabel } from "@/components/workout/EditWorkout";
import { ActionSheet } from "@/components/ui/ActionSheet";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { goBack } from "@/lib/navigation";
import { createScheme } from "@/lib/repo";
import type { Exercise } from "@/types/models";
import { t } from "@/lib/i18n";

/**
 * Port of AddSchemeWorkoutView.swift, empty or prefilled with the name and exercises of a past workout. Once there are
 * exercises, the back button asks before they're thrown away, and so does the browser before a reload or closing the
 * tab.
 */
export function AddScheme({
  back,
  onSaved,
  initialTitle = "",
  initialList = [],
}: {
  back: { href: string; label: string };
  /** Leaves the screen after the scheme was created */
  onSaved: () => void;
  initialTitle?: string;
  initialList?: Exercise[];
}) {
  const router = useRouter();
  const [title, setTitle] = useState(initialTitle);
  const [list, setList] = useState(initialList);
  const [confirmsDiscard, setConfirmsDiscard] = useState(false);
  // The server needs a name
  const name = title.trim();
  const hasExercises = list.length > 0;

  useEffect(() => {
    if (!hasExercises) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [hasExercises]);

  const save = async () => {
    await createScheme(name, list.map((e) => e.id));
    onSaved();
  };

  return (
    <>
      <EditWorkout
        navTitle={t`New workout`}
        back={back}
        onBack={hasExercises ? () => setConfirmsDiscard(true) : undefined}
        workoutTitle={title}
        onWorkoutTitleChange={setTitle}
        exerciseList={list}
        onExerciseListChange={setList}
      >
        <PrimaryButton onClick={() => void save()} disabled={name === "" || !hasExercises}>
          <SaveLabel />
        </PrimaryButton>
      </EditWorkout>
      <ActionSheet
        open={confirmsDiscard}
        title={t`Discard this workout?`}
        message={t`The exercises you added are not saved.`}
        onClose={() => setConfirmsDiscard(false)}
        buttons={[{ label: t`Discard workout`, destructive: true, onSelect: () => goBack(router, back.href) }]}
      />
    </>
  );
}
