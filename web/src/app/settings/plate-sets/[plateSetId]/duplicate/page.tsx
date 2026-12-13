"use client";

import { notFound, useParams } from "next/navigation";

import { PlateSetEditor } from "@/components/settings/PlateSetEditor";
import { duplicatePlateSetName } from "@/lib/domain/plate-calculator";
import { usePlateSets } from "@/lib/repo/hooks";

/**
 * A new plate set, filled in like another one with its name and " 2" (like a duplicated workout scheme), e.g. the
 * Olympic set without the plates missing at home. Nothing is saved before "Save".
 */
export default function DuplicatePlateSetPage() {
  const { plateSetId } = useParams<{ plateSetId: string }>();
  const plateSets = usePlateSets();
  if (plateSets === undefined) return null;
  const source = plateSets.find((entry) => entry.id === plateSetId);
  if (!source) notFound();
  return <PlateSetEditor key={source.id} mode={{ kind: "new", source, name: duplicatePlateSetName(source.name) }} />;
}
