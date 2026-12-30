import { Trophy } from "lucide-react";

import { recordOfEntry, type PersonalRecords } from "@/lib/domain/personal-record";
import { t } from "@/lib/i18n";

/**
 * Port of RecordEntryView.swift: an entry of a set, highlighted if the set holds a record. The set of the personal
 * record has a trophy in the app color, the set of the highest estimated one-rep max a silver one, unless it's the same
 * set. The trophy is on the first entry of the set, of a unilateral set the right side.
 */
export function RecordEntry({
  description,
  records,
  workoutExerciseId,
  index,
  trophyAfter = false,
}: {
  description: string;
  records: PersonalRecords | null | undefined;
  workoutExerciseId: string;
  index: number;
  /** Behind the description, so that descriptions aligned at their start stay aligned */
  trophyAfter?: boolean;
}) {
  const record = recordOfEntry(records, workoutExerciseId, index);
  const style = record === null ? "" : record.kind === "record" ? "font-semibold text-app" : "font-semibold";
  const trophy = record?.isFirst && (
    <Trophy
      size={12}
      className={`shrink-0 fill-current ${record.kind === "oneRepMax" ? "text-silver" : ""}`}
      aria-label={record.kind === "record" ? t`Personal record` : t`Highest estimated one-rep max`}
    />
  );
  return (
    <span className={`flex items-center gap-1 ${style}`}>
      {!trophyAfter && trophy}
      {description}
      {trophyAfter && trophy}
    </span>
  );
}
