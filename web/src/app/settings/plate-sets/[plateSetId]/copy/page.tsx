"use client";

import { notFound, useParams } from "next/navigation";

import { PlateSetEditor } from "@/components/settings/PlateSetEditor";
import { usePlateSets } from "@/lib/repo/hooks";

/** A new plate set, filled in with the bar and plates of another one, e.g. a standard set */
export default function CopyPlateSetPage() {
  const { plateSetId } = useParams<{ plateSetId: string }>();
  const plateSets = usePlateSets();
  if (plateSets === undefined) return null;
  const source = plateSets.find((entry) => entry.id === plateSetId);
  if (!source) notFound();
  return <PlateSetEditor key={source.id} mode={{ kind: "new", source }} />;
}
