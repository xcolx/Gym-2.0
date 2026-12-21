"use client";

// PlateSetEditor of PlateSetsView.swift: creates or changes one of the user's plate sets. The weights are entered in the
// user's unit.

import { Minus, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Alert } from "@/components/ui/Alert";
import { ButtonRow, FormPage, FormRow, FormSection } from "@/components/ui/Form";
import { SaveButton } from "@/components/settings/SaveButton";
import { Stepper } from "@/components/ui/controls";
import { DEFAULT_PLATE_COUNT, MAX_PLATE_COUNT, MIN_PLATE_COUNT } from "@/lib/api/mapping";
import {
  checkPlateSetDraft,
  DEFAULT_DEADWEIGHT,
  DEFAULT_PLATES,
  draftWeight,
  MAX_PLATE_SET_NAME_LENGTH,
  MAX_PLATES,
  type PlateDraft,
} from "@/lib/domain/plate-calculator";
import { weightSymbol } from "@/lib/domain/units";
import { goBack } from "@/lib/navigation";
import { createPlateSet, deletePlateSet, updatePlateSet } from "@/lib/repo/plate-sets";
import { useUserSettings } from "@/lib/repo/hooks";
import { newUUID } from "@/lib/uuid";
import { UnitSystem, type PlateSet } from "@/types/models";
import { t } from "@/lib/i18n";

const BACK = { href: "/settings/plate-sets", label: t`Barbell` } as const;
const invalid = "text-[#ff3b30] dark:text-[#ff453a]";

/** `edit`: an own set. `source`: what a new set starts with, the default set if null. */
export function PlateSetEditor({
  mode,
  onDelete,
}: {
  /** `name`: of a new set, "My barbell" if not given */
  mode: { kind: "new"; source: PlateSet | null; name?: string } | { kind: "edit"; plateSet: PlateSet };
  /** Called before the set is deleted */
  onDelete?: () => void;
}) {
  const router = useRouter();
  const unit = useUserSettings()?.weightUnit ?? UnitSystem.metric;
  const source = mode.kind === "edit" ? mode.plateSet : mode.source;
  const [name, setName] = useState(mode.kind === "edit" ? mode.plateSet.name : (mode.name ?? t`My barbell`));
  const [deadweight, setDeadweight] = useState(() => draftWeight(source?.deadweight ?? DEFAULT_DEADWEIGHT, unit));
  const [plates, setPlates] = useState<PlateDraft[]>(() =>
    (source?.plates ?? DEFAULT_PLATES).map((plate) => ({
      key: newUUID(),
      color: plate.color,
      weight: draftWeight(plate.weight, unit),
      count: plate.count ?? DEFAULT_PLATE_COUNT,
    })),
  );
  const [asksToDelete, setAsksToDelete] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const check = checkPlateSetDraft({ name, deadweight, plates }, unit);
  const symbol = weightSymbol(unit);
  const changePlate = (key: string, change: Partial<PlateDraft>) =>
    setPlates((list) => list.map((plate) => (plate.key === key ? { ...plate, ...change } : plate)));

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!check.values || isSaving) return;
    setIsSaving(true);
    if (mode.kind === "edit") await updatePlateSet(mode.plateSet.id, check.values);
    else await createPlateSet(check.values);
    goBack(router, BACK.href);
  };

  const remove = async () => {
    if (mode.kind !== "edit") return;
    onDelete?.();
    await deletePlateSet(mode.plateSet.id);
    goBack(router, BACK.href);
  };

  return (
    <FormPage title={mode.kind === "edit" ? t`Edit Plate Set` : t`New Plate Set`} inline back={BACK}>
      <form onSubmit={save} className="contents">
        <FormSection footer={check.barProblem && <span className={invalid}>{check.barProblem}</span>}>
          <FormRow className="py-0" rowClassName="focus-ring-within">
            <input
              aria-label={t`Name`}
              placeholder={t`Name`}
              maxLength={MAX_PLATE_SET_NAME_LENGTH + 10}
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="h-11 w-full min-w-0 bg-transparent outline-none placeholder:text-[var(--placeholder)]"
            />
          </FormRow>
          <FormRow className="py-0">
            <label htmlFor="plate-set-bar" className="flex-1">
              {t`Bar`}
            </label>
            <input
              id="plate-set-bar"
              inputMode="decimal"
              placeholder="0"
              value={deadweight}
              onChange={(event) => setDeadweight(event.target.value)}
              className={`h-11 w-24 bg-transparent text-right outline-none ${check.invalidDeadweight ? invalid : ""}`}
            />
            <span className="text-secondary-label">{symbol}</span>
          </FormRow>
        </FormSection>

        <FormSection
          header={t`Plates`}
          footer={
            check.platesProblem ? (
              <span className={invalid}>{check.platesProblem}</span>
            ) : (
              t`The count is how many of a plate you have for both sides together, each side gets half of them.`
            )
          }
        >
          {plates.map((plate, index) => (
            <FormRow key={plate.key} className="gap-2.5 py-0">
              <input
                type="color"
                aria-label={t`Color of plate ${index + 1}`}
                value={plate.color.toLowerCase()}
                onChange={(event) => changePlate(plate.key, { color: event.target.value.toUpperCase() })}
                className="size-8 shrink-0 cursor-pointer rounded-full border border-separator bg-transparent p-0 [&::-moz-color-swatch]:rounded-full [&::-moz-color-swatch]:border-0 [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0"
              />
              <input
                aria-label={t`Weight of plate ${index + 1}`}
                inputMode="decimal"
                placeholder={t`Weight`}
                value={plate.weight}
                onChange={(event) => changePlate(plate.key, { weight: event.target.value })}
                className={`h-11 min-w-0 flex-1 bg-transparent outline-none placeholder:text-[var(--placeholder)] ${
                  check.invalidPlates[index] ? invalid : ""
                }`}
              />
              <span className="text-secondary-label">{symbol}</span>
              <span className="min-w-[26px] text-right tabular-nums" aria-hidden>
                ×{plate.count}
              </span>
              <Stepper
                label={t`Count of plate ${index + 1}`}
                value={plate.count}
                min={MIN_PLATE_COUNT}
                max={MAX_PLATE_COUNT}
                onChange={(count) => changePlate(plate.key, { count })}
              />
              <button
                type="button"
                aria-label={t`Remove plate ${index + 1}`}
                onClick={() => setPlates((list) => list.filter((entry) => entry.key !== plate.key))}
                className="-mr-1 flex size-7 shrink-0 items-center justify-center rounded-full bg-[#ff3b30] text-white active:opacity-60"
              >
                <Minus size={16} strokeWidth={3} aria-hidden />
              </button>
            </FormRow>
          ))}
          <ButtonRow
            disabled={plates.length >= MAX_PLATES}
            onClick={() =>
              setPlates((list) => [...list, { key: newUUID(), color: "#8E8E93", weight: "", count: DEFAULT_PLATE_COUNT }])
            }
          >
            <Plus size={20} className="w-6" aria-hidden />
            {t`Add plate`}
          </ButtonRow>
        </FormSection>

        <SaveButton isSaving={isSaving} disabled={!check.values || isSaving} />

        {mode.kind === "edit" && (
          <FormSection>
            <ButtonRow destructive onClick={() => setAsksToDelete(true)}>
              <Trash2 size={20} className="w-6" aria-hidden />
              {t`Delete Plate Set`}
            </ButtonRow>
          </FormSection>
        )}
      </form>

      <Alert
        open={asksToDelete}
        title={t`Delete this plate set?`}
        message={t`If you use it, the plate calculator uses the Olympic men's barbell again.`}
        onClose={() => setAsksToDelete(false)}
        buttons={[
          { label: t`Cancel`, role: "cancel" },
          { label: t`Delete`, role: "destructive", onSelect: () => void remove() },
        ]}
      />
    </FormPage>
  );
}
