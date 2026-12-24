"use client";

import { useParams, useSearchParams } from "next/navigation";
import { Suspense } from "react";

import { UserProfileScreen } from "@/components/chat/profile/UserProfileScreen";
import { profileOrigin } from "@/lib/domain/user-profile";

/** Port of UserProfileView.swift */
export default function UserProfilePage() {
  // useSearchParams needs a boundary, the page is prerendered without a query
  return (
    <Suspense>
      <UserProfile />
    </Suspense>
  );
}

function UserProfile() {
  const { userId } = useParams<{ userId: string }>();
  const origin = profileOrigin(useSearchParams().get("from"));
  return <UserProfileScreen key={userId} userId={Number(userId)} origin={origin} />;
}
