import type { Metadata } from "next";
import { Suspense } from "react";

import { ResetPasswordView } from "@/components/auth/ResetPasswordView";

export const metadata: Metadata = {
  title: "Reset Password – Gym 2.0",
  // The URL carries the token of the link
  referrer: "no-referrer",
};

/** The link of the password reset email (RESET_PASSWORD_ROUTE). The search parameters are only read in the browser. */
export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordView />
    </Suspense>
  );
}
