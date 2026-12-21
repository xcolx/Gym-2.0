"use client";

import { useRouter } from "next/navigation";

import { AddScheme } from "@/components/workout/AddScheme";
import { t } from "@/lib/i18n";

/** Port of AddSchemeWorkoutView.swift */
export default function AddSchemePage() {
  const router = useRouter();
  return <AddScheme back={{ href: "/workout", label: t`Workout` }} onSaved={() => router.replace("/workout")} />;
}
