"use client";

import { notFound, useParams } from "next/navigation";
import { useState } from "react";

import { PlateSetEditor } from "@/components/settings/PlateSetEditor";
import { usePlateSets } from "@/lib/repo/hooks";

/** Edits one of the user's plate sets, the public ones can only be copied */
export default function EditPlateSetPage() {
  const { plateSetId } = useParams<{ plateSetId: string }>();
  const plateSets = usePlateSets();
  // deleted here, the page is left right after
  const [deleting, setDeleting] = useState(false);
  if (plateSets === undefined) return null;
  const plateSet = plateSets.find((entry) => entry.id === plateSetId && !entry.isPublic);
  if (!plateSet && deleting) return null;
  if (!plateSet) notFound();
  // Keyed, so the fields start again from the stored set when another one is opened
  return <PlateSetEditor key={plateSet.id} mode={{ kind: "edit", plateSet }} onDelete={() => setDeleting(true)} />;
}
