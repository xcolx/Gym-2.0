"use client";

import { notFound, useParams, useSearchParams } from "next/navigation";
import { Suspense } from "react";

import { StatsComparisonScreen } from "@/components/chat/profile/StatsComparisonScreen";
import { isTotalMetric } from "@/lib/domain/stats-totals";
import { profileOrigin } from "@/lib/domain/user-profile";

/** Port of StatsComparisonView.swift */
export default function StatsComparisonPage() {
  // useSearchParams needs a boundary, the page is prerendered without a query
  return (
    <Suspense>
      <StatsComparison />
    </Suspense>
  );
}

function StatsComparison() {
  const { userId, metric } = useParams<{ userId: string; metric: string }>();
  const origin = profileOrigin(useSearchParams().get("from"));
  if (!isTotalMetric(metric)) notFound();
  return <StatsComparisonScreen key={userId} userId={Number(userId)} metric={metric} origin={origin} />;
}
