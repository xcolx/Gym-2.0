"use client";

import { PlateSetEditor } from "@/components/settings/PlateSetEditor";
import { useCurrentPlateSet } from "@/lib/repo/hooks";

/** A new plate set, filled in with the bar and plates of the current one */
export default function NewPlateSetPage() {
  const current = useCurrentPlateSet();
  if (current === undefined) return null;
  return <PlateSetEditor mode={{ kind: "new", source: current }} />;
}
