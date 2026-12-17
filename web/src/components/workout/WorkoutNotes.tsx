"use client";

// Port of ios/Gym 2.0/DesignSystem/Components/WorkoutNotesField.swift

import { NotebookPen } from "lucide-react";

import { characterCount } from "@/lib/domain/format";
import { MAX_WORKOUT_NOTES_LENGTH, trimmedNotes } from "@/lib/domain/workout";
import { t } from "@/lib/i18n";

/**
 * The notes of a workout: a title and a text field of several lines, without a card around it. The finish page of a
 * workout and the edit view of a past workout show it. `onChange` gets the text cut to the limit of the server
 * (`notesInput()` makes the value to store of it).
 */
export function WorkoutNotesField({
  value,
  onChange,
  onBlur,
}: {
  value: string;
  onChange: (text: string) => void;
  onBlur?: () => void;
}) {
  const length = characterCount(value.trim());
  return (
    <label className="flex flex-col gap-2 [--placeholder:rgba(60,60,67,0.3)] dark:[--placeholder:rgba(235,235,245,0.3)]">
      <span className="flex items-center justify-between gap-3">
        <NotesTitle />
        {/* only close to the limit */}
        {length > MAX_WORKOUT_NOTES_LENGTH - 100 && (
          <span className="text-caption1 tabular-nums text-secondary-label">
            {length}/{MAX_WORKOUT_NOTES_LENGTH}
          </span>
        )}
      </span>
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        placeholder={t`How did it go? Anything to remember?`}
        aria-label={t`Notes`}
        rows={3}
        // grows with the text like `.lineLimit(3...12)`
        className="max-h-[12lh] min-h-[3lh] w-full resize-none bg-transparent outline-none [field-sizing:content] placeholder:text-[var(--placeholder)]"
      />
    </label>
  );
}

/** The notes of a past workout as a card, nothing if it has none (`WorkoutNotesCard`) */
export function WorkoutNotesCard({ notes }: { notes: string | null | undefined }) {
  const text = trimmedNotes(notes);
  if (text === null) return null;
  return (
    <section className="card flex flex-col gap-2 p-4" aria-label={t`Notes`}>
      <span className="text-headline font-semibold">
        <NotesTitle />
      </span>
      <p className="whitespace-pre-wrap break-words select-text">{text}</p>
    </section>
  );
}

function NotesTitle() {
  return (
    <span className="flex items-center gap-3">
      <NotebookPen size={20} className="w-6 shrink-0 text-app" aria-hidden />
      {t`Notes`}
    </span>
  );
}
