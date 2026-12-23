"use client";

// The content of ExerciseDetailView.swift without its bar, shared by the exercise detail of the app (ExerciseDetail)
// and the public exercise pages (/exercises/...), which have no local database. So it only gets its data as props.

import { useState, type ReactNode } from "react";
import { Image as ImageIcon, Sparkles } from "lucide-react";

import { ExerciseName } from "@/components/ui/ExerciseName";
import { HighlightedBody } from "@/components/ui/HighlightedBody";
import { MuscleLegend, PRIMARY_MUSCLE_COLOR, SECONDARY_MUSCLE_COLOR } from "@/components/ui/MuscleLegend";
import { exerciseTrackedMetrics, setMetricNames } from "@/lib/domain/set-metric";
import { exerciseDetailsText, musclesWorked } from "@/lib/domain/workout-setup";
import type { Exercise, Muscle, ReferenceData } from "@/types/models";
import { useT } from "@/lib/i18n/page-language";
import { ExerciseImages, type ExerciseImageItem } from "./exercise-image";

/** The fields of an exercise that the detail shows */
export type ExerciseDetailFields = Pick<
  Exercise,
  | "name"
  | "aliases"
  | "exerciseDescription"
  | "muscleGroupId"
  | "equipmentId"
  | "primaryMuscleIds"
  | "secondaryMuscleIds"
  | "verified"
  | "tracksReps"
  | "tracksWeights"
  | "tracksTime"
  | "tracksIntensity"
  | "tracksDistance"
>;

/**
 * The images, the name, the muscles, the description and the tracked values of an exercise. `imageSrc` is the URL of
 * an uploaded image (default: the one that needs a login). `afterName` is shown between the name and the muscles, the
 * app puts the note of the user there.
 */
export function ExerciseDetailContent({
  exercise,
  images,
  muscles,
  reference,
  imageSrc,
  afterName,
}: {
  exercise: ExerciseDetailFields;
  images: readonly ExerciseImageItem[];
  muscles: readonly Muscle[];
  reference: Pick<ReferenceData, "muscleGroups" | "equipment"> | undefined;
  imageSrc?: (hash: string | null | undefined) => string | null;
  afterName?: ReactNode;
}) {
  const t = useT();
  const worked = musclesWorked([exercise], muscles);
  const description = exercise.exerciseDescription?.trim();
  const details = reference ? exerciseDetailsText(exercise, reference) : "";

  return (
    <>
      <div className={`relative w-full overflow-hidden rounded-[20px] bg-cell ${images.length === 0 ? "aspect-[2/1]" : "aspect-square"}`}>
        <ExerciseImages
          images={images}
          imageSrc={imageSrc}
          placeholder={
            <span className="flex h-full w-full flex-col items-center justify-center gap-2 bg-field/30 text-secondary-label">
              <ImageIcon size={34} aria-hidden />
              <span className="text-subheadline">{t`No images yet`}</span>
            </span>
          }
        />
        {/* the images of verified exercises are generated */}
        {exercise.verified && images.length > 0 && <AIImageTag />}
      </div>

      <div className="flex flex-col gap-1 px-1">
        <ExerciseName name={exercise.name} verified={exercise.verified} className="break-words text-title2 font-bold" />
        {details && <p className="text-subheadline text-secondary-label">{details}</p>}
        {exercise.aliases.length > 0 && (
          <div className="flex flex-col gap-1.5 pt-2" aria-label={t`Also known as ${exercise.aliases.join(", ")}`}>
            <span className="text-caption1 font-semibold text-secondary-label" aria-hidden>
              {t`Also known as`}
            </span>
            <div className="flex flex-wrap gap-1.5" aria-hidden>
              {exercise.aliases.map((alias) => (
                <span key={alias} className="rounded-full bg-field/40 px-2.5 py-[5px] text-subheadline">
                  {alias}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {afterName}

      <DetailCard title={t`Muscles`}>
        <div className="flex items-center gap-4">
          <HighlightedBody className="h-[190px] shrink-0" primaryMuscles={worked.primary} secondaryMuscles={worked.secondary} />
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <MuscleLegend color={PRIMARY_MUSCLE_COLOR} title={t`Main`} muscles={worked.primary} />
            {worked.secondary.length > 0 && <MuscleLegend color={SECONDARY_MUSCLE_COLOR} title={t`Also`} muscles={worked.secondary} />}
          </div>
        </div>
      </DetailCard>

      <DetailCard title={t`How to`}>
        {description ? (
          <p className="whitespace-pre-wrap break-words text-subheadline">{description}</p>
        ) : (
          <p className="text-subheadline text-secondary-label">{t`No description yet.`}</p>
        )}
      </DetailCard>

      <DetailCard title={t`Tracked per set`}>
        <div className="flex flex-wrap gap-2">
          {exerciseTrackedMetrics(exercise).map((metric) => (
            <span key={metric} className="rounded-full bg-app/15 px-3 py-1.5 text-subheadline font-medium text-app">
              {setMetricNames(t)[metric]}
            </span>
          ))}
        </div>
      </DetailCard>
    </>
  );
}

function DetailCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card flex flex-col gap-2.5 p-4">
      <h2 className="text-headline font-semibold">{title}</h2>
      {children}
    </section>
  );
}

/** AIImageTag of ExerciseDetailView.swift: marks the images of verified exercises as generated, a tap shows the note */
function AIImageTag() {
  const t = useT();
  const note = t`The form isn't necessarily completely correct. It's only here to give you a general idea of the movement.`;
  const [showsNote, setShowsNote] = useState(false);
  return (
    <div className="absolute inset-s-2.5 top-2.5 z-10 flex max-w-[calc(100%-20px)] flex-col items-start gap-1.5">
      <button
        type="button"
        aria-expanded={showsNote}
        aria-label={t`AI-generated image. ${note}`}
        onClick={() => setShowsNote((shown) => !shown)}
        className="flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-[5px] text-caption1 font-semibold text-white active:opacity-70"
      >
        <Sparkles size={12} className="fill-current" aria-hidden />
        {t`AI image`}
      </button>
      {showsNote && (
        <p className="w-[260px] max-w-full rounded-xl bg-cell p-3 text-subheadline text-secondary-label shadow-lg" aria-hidden>
          <span className="mb-1 flex items-center gap-1 text-headline font-semibold text-foreground">
            <Sparkles size={15} className="fill-current" />
            {t`AI-generated image`}
          </span>
          {note}
        </p>
      )}
    </div>
  );
}
