"use client";

import { Check, Ellipsis, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { ActionSheet } from "@/components/ui/ActionSheet";
import { Alert } from "@/components/ui/Alert";
import { FormPage, FormRow, FormSection } from "@/components/ui/Form";
import { SETTINGS_BACK } from "@/components/settings/SaveButton";
import { PlateChips } from "@/components/workout/PlateCalculator";
import { currentPlateSet, MAX_OWN_PLATE_SETS } from "@/lib/domain/plate-calculator";
import { DEFAULT_PLATE_COUNT } from "@/lib/api/mapping";
import { formatNumber, weightFromKilograms, weightSymbol } from "@/lib/domain/units";
import { deletePlateSet, selectPlateSet } from "@/lib/repo/plate-sets";
import { useCurrentUser, usePlateSets, useUserSettings } from "@/lib/repo/hooks";
import { UnitSystem, type PlateSet } from "@/types/models";
import { t } from "@/lib/i18n";

/**
 * Port of PlateSetsView.swift: the bar and plates of the plate calculator. A tap selects a set, the "…" button
 * duplicates it, and edits or deletes an own one (the swipe actions and the context menu on iOS).
 */
/** All plates of the set, e.g. "20 plates" for the Olympic sets with 2 of each */
function plateCountText(plateSet: PlateSet): string {
  const total = plateSet.plates.reduce((sum, plate) => sum + (plate.count ?? DEFAULT_PLATE_COUNT), 0);
  return t`${total} plates`;
}

export default function PlateSetsPage() {
  const router = useRouter();
  const plateSets = usePlateSets();
  const user = useCurrentUser();
  const unit = useUserSettings()?.weightUnit ?? UnitSystem.metric;
  const [menuTarget, setMenuTarget] = useState<PlateSet | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PlateSet | null>(null);

  if (plateSets === undefined || user === undefined) return null;
  const current = currentPlateSet(plateSets, user?.plateSetId);
  const publicSets = plateSets.filter((plateSet) => plateSet.isPublic);
  const ownSets = plateSets.filter((plateSet) => !plateSet.isPublic);
  // The selection is a setting of the current user, which the first sync loads
  const canSelect = user !== null;
  // The server takes at most MAX_OWN_PLATE_SETS own sets
  const canAdd = canSelect && ownSets.length < MAX_OWN_PLATE_SETS;

  const row = (plateSet: PlateSet) => (
    <FormRow key={plateSet.id} className="gap-2 py-0">
      <button
        type="button"
        disabled={!canSelect}
        onClick={() => void selectPlateSet(plateSet.id)}
        className="flex min-h-[56px] min-w-0 flex-1 items-center gap-3 py-2 text-start active:opacity-60"
        aria-pressed={plateSet.id === current?.id}
      >
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate">{plateSet.name}</span>
          <span className="text-footnote text-secondary-label">
            {t`${formatNumber(weightFromKilograms(plateSet.deadweight, unit), 2)} ${weightSymbol(unit)} bar · ${plateCountText(plateSet)}`}
          </span>
          <PlateChips plates={plateSet.plates} />
        </span>
        {plateSet.id === current?.id && <Check size={20} strokeWidth={2.5} className="shrink-0 text-app" aria-label={t`Selected`} />}
      </button>
      <button
        type="button"
        aria-label={t`More for ${plateSet.name}`}
        onClick={() => setMenuTarget(plateSet)}
        className="-me-2 shrink-0 p-2 text-app active:opacity-50"
      >
        <Ellipsis size={20} />
      </button>
    </FormRow>
  );

  return (
    <FormPage title={t`Barbell`} inline back={SETTINGS_BACK}>
      {publicSets.length > 0 && <FormSection header={t`Standard`}>{publicSets.map(row)}</FormSection>}

      <FormSection
        header={t`Your plate sets`}
        footer={t`Choose the bar and the plates you train with. When you enter the weight of a barbell exercise, the plates button above the keyboard shows which plates to put on each side.`}
      >
        {ownSets.map(row)}
        {canAdd ? (
          <Link href="/settings/plate-sets/new" className="block w-full ps-4 hover:bg-field/15 active:bg-field/40 [&:first-child>*]:border-t-0">
            <span className="flex min-h-11 items-center gap-3 border-t border-separator py-2.5 pe-4 text-app">
              <Plus size={20} className="w-6" aria-hidden />
              {t`New plate set`}
            </span>
          </Link>
        ) : (
          <FormRow className="gap-3 text-app opacity-40">
            <Plus size={20} className="w-6" aria-hidden />
            {t`New plate set`}
          </FormRow>
        )}
      </FormSection>

      <ActionSheet
        open={menuTarget !== null}
        title={menuTarget?.name ?? ""}
        onClose={() => setMenuTarget(null)}
        buttons={
          menuTarget
            ? [
                ...(menuTarget.isPublic
                  ? []
                  : [{ label: t`Edit`, onSelect: () => router.push(`/settings/plate-sets/${menuTarget.id}`) }]),
                // A new set filled in like this one, e.g. the Olympic set without the plates missing at home
                ...(canAdd
                  ? [{ label: t`Duplicate`, onSelect: () => router.push(`/settings/plate-sets/${menuTarget.id}/duplicate`) }]
                  : []),
                ...(menuTarget.isPublic
                  ? []
                  : [{ label: t`Delete`, destructive: true, onSelect: () => setDeleteTarget(menuTarget) }]),
              ]
            : []
        }
      />

      <Alert
        open={deleteTarget !== null}
        title={t`Delete this plate set?`}
        message={t`If you use it, the plate calculator uses the Olympic men's barbell again.`}
        onClose={() => setDeleteTarget(null)}
        buttons={[
          { label: t`Cancel`, role: "cancel" },
          { label: t`Delete`, role: "destructive", onSelect: () => deleteTarget && void deletePlateSet(deleteTarget.id) },
        ]}
      />
    </FormPage>
  );
}
