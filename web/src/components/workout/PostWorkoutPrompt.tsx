"use client";

import { Alert } from "@/components/ui/Alert";
import { ASKS_TO_POST_KEY } from "@/lib/domain/post";
import { t } from "@/lib/i18n";
import { setAutoPost } from "@/lib/repo";
import { useLocalStorage } from "@/lib/use-local-storage";
import { closePostPrompt, postWorkout, useWorkoutToPost } from "./post-prompt";
import { useCelebration } from "./workout-navigation";

/** Asks whether to post the workout that was just ended, after its celebration. Mounted by the workout layout. */
export function PostWorkoutPrompt() {
  const workoutId = useWorkoutToPost();
  const celebration = useCelebration();
  const [, setAsksToPost] = useLocalStorage(ASKS_TO_POST_KEY, "true");
  if (workoutId === null) return null;
  return (
    <Alert
      open={celebration === null}
      title={t`Do you want to post this workout to your friends' feeds?`}
      message={t`Your friends see its muscles, notes and exercises on Home. You can change your answer in the settings.`}
      onClose={closePostPrompt}
      buttons={[
        { label: t`Yes`, isDefault: true, onSelect: () => void postWorkout(workoutId) },
        {
          label: t`Always`,
          onSelect: () => {
            void setAutoPost(true);
            void postWorkout(workoutId);
          },
        },
        { label: t`Never`, onSelect: () => setAsksToPost("false") },
        { label: t`No`, role: "cancel" },
      ]}
    />
  );
}
