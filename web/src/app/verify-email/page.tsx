import type { Metadata } from "next";
import { Suspense } from "react";

import { VerifyEmailView } from "@/components/auth/VerifyEmailView";

export const metadata: Metadata = {
  title: "Verify Email – Gym 2.0",
  // The URL carries the token of the link
  referrer: "no-referrer",
};

/** The link of the verification email (VERIFY_EMAIL_ROUTE). The search parameters are only read in the browser. */
export default function VerifyEmailPage() {
  return (
    <Suspense>
      <VerifyEmailView />
    </Suspense>
  );
}
