"use client";

import { useRouter } from "next/navigation";
import { Check, Sparkles } from "lucide-react";
import { useState, type ReactNode } from "react";

import { Page, PageHeader } from "@/components/ui/Page";
import { BottomActionBar, PrimaryButton } from "@/components/ui/PrimaryButton";
import { suggestionRoute, useSuggestionHistory, useSuggestWorkout } from "@/components/workout/suggest-workout";
import { formatTime } from "@/lib/domain/stats";
import { DEFAULT_PACE, focusMuscleIds, suggestedExerciseCount, SUGGESTION_FOCUSES } from "@/lib/domain/suggest";
import { formatWorkoutMinutes, isAlwaysAvailable } from "@/lib/domain/workout-setup";
import { useEquipment, useMuscles } from "@/lib/repo/hooks";
import { t } from "@/lib/i18n";

const MIN = 15;
const MAX = 180;

/**
 * Port of SuggestedWorkoutSettingsView.swift: how long the suggested workout should take, the muscles to train and which
 * equipment is available. The exercises are only picked when "Create workout" is tapped.
 */
export default function SuggestedWorkoutSettingsPage() {
  const router = useRouter();
  const [minutes, setMinutes] = useState(90);
  // server ids of the selected equipment, bodyweight exercises are always possible
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set());
  // server ids of the muscles to train, empty for the full body
  const [selectedMuscles, setSelectedMuscles] = useState<ReadonlySet<number>>(new Set());
  const equipment = useEquipment();
  const muscles = useMuscles() ?? [];
  const history = useSuggestionHistory();
  const suggest = useSuggestWorkout(history);
  const pace = history?.pace ?? DEFAULT_PACE;
  const count = suggestedExerciseCount(minutes, pace);

  const create = () => {
    if (!suggest) return;
    const settings = { minutes, equipmentIds: [...selected], muscleIds: [...selectedMuscles] };
    router.push(suggestionRoute(suggest(settings), settings));
  };

  return (
    <Page className="bg-grouped">
      <PageHeader inline title={t`Suggested workout`} back={{ href: "/workout", label: t`Workout` }} />

      <div className="flex flex-col gap-4 px-4 pb-6 pt-2">
        <section className="card flex flex-col gap-3 p-4">
          <h2 className="text-headline font-semibold">{t`How long?`}</h2>
          <p className="text-center font-rounded text-large-title font-bold tabular-nums" aria-live="polite">
            {formatWorkoutMinutes(minutes)}
          </p>
          <div className="flex items-center gap-2 text-caption1 text-secondary-label">
            <span>{t`15 min`}</span>
            <input
              type="range"
              min={MIN}
              max={MAX}
              step={15}
              value={minutes}
              onChange={(event) => setMinutes(Number(event.target.value))}
              aria-label={t`Time`}
              aria-valuetext={formatWorkoutMinutes(minutes)}
              className="ios-slider flex-1"
              style={{ "--fill": `${((minutes - MIN) / (MAX - MIN)) * 100}%` } as React.CSSProperties}
            />
            <span>3 h</span>
          </div>
          <div className="text-center text-footnote text-secondary-label">
            <p>{t`About ${count} exercises`}</p>
            {pace.isMeasured && (
              <p>{t`Your average: ${formatTime(pace.minutesPerExercise * 60)} per exercise, ${formatTime(pace.minutesPerSet * 60)} per set`}</p>
            )}
          </div>
        </section>

        <section className="card flex flex-col gap-3 p-4">
          <h2 className="text-headline font-semibold">{t`What do you want to train?`}</h2>
          <div className="flex flex-wrap gap-2">
            {SUGGESTION_FOCUSES.map((focus) => {
              const ids = focusMuscleIds(focus, muscles);
              const isSelected = ids.length === selectedMuscles.size && ids.every((id) => selectedMuscles.has(id));
              return (
                <Tag key={focus.name} isSelected={isSelected} onClick={() => setSelectedMuscles(new Set(ids))}>
                  {focus.name}
                </Tag>
              );
            })}
          </div>
          <p className="text-footnote text-secondary-label">{t`Or pick single muscles`}</p>
          <div className="flex flex-wrap gap-2">
            {muscles.map((muscle) => (
              <Tag
                key={muscle.serverId}
                isSelected={selectedMuscles.has(muscle.serverId)}
                onClick={() => setSelectedMuscles(toggled(selectedMuscles, muscle.serverId))}
              >
                {muscle.name}
              </Tag>
            ))}
          </div>
        </section>

        <section className="card flex flex-col gap-3 p-4">
          <h2 className="text-headline font-semibold">{t`Which equipment do you have?`}</h2>
          <div className="flex flex-wrap gap-2">
            {(equipment ?? []).map((item) => {
              const always = isAlwaysAvailable(item);
              return (
                <Tag
                  key={item.serverId}
                  isSelected={always || selected.has(item.serverId)}
                  isFixed={always}
                  onClick={() => setSelected(toggled(selected, item.serverId))}
                >
                  {item.name}
                </Tag>
              );
            })}
          </div>
          <p className="text-footnote text-secondary-label">{t`Bodyweight exercises are always included.`}</p>
        </section>
      </div>

      <BottomActionBar>
        <PrimaryButton onClick={create} disabled={!suggest}>
          <Sparkles size={18} className="me-2" aria-hidden />
          {t`Create workout`}
        </PrimaryButton>
      </BottomActionBar>
    </Page>
  );
}

/** The ids with the id added or removed */
function toggled(ids: ReadonlySet<number>, id: number): ReadonlySet<number> {
  const next = new Set(ids);
  if (!next.delete(id)) next.add(id);
  return next;
}

/** A selectable capsule. A fixed one can't be changed, but isn't dimmed like a disabled button. */
function Tag({
  isSelected,
  isFixed = false,
  onClick,
  children,
}: {
  isSelected: boolean;
  isFixed?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={isSelected}
      aria-disabled={isFixed || undefined}
      onClick={() => !isFixed && onClick()}
      className={`flex items-center gap-1 rounded-full px-3 py-2 text-subheadline font-medium transition-colors ${
        isSelected ? "bg-app text-app-foreground" : "bg-field/40 text-foreground"
      } ${isFixed ? "cursor-default" : "active:opacity-70"}`}
    >
      {isSelected && <Check size={13} strokeWidth={3.5} aria-hidden />}
      {children}
    </button>
  );
}
