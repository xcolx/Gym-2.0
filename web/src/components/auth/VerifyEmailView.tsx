"use client";

import { MailCheck } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { AUTH_ROUTE, HOME_ROUTE, isSessionActive, useSession } from "@/lib/auth";
import { t } from "@/lib/i18n";

import { AuthMessage, AuthPage } from "./AuthParts";
import { useVerifyEmail } from "./use-auth-forms";

/** The user id of the link (?user_id=42), null if it is missing or not a number */
function userIdOf(value: string | null): number | null {
  return value && /^\d+$/.test(value) ? Number(value) : null;
}

/**
 * The page the link of the verification email opens (/verify-email?user_id=...&token=...), if the iOS app isn't
 * installed (EmailLinkView.swift). The button verifies the email: a new account is logged in and opens the app, a
 * confirmed email change only shows the message.
 */
export function VerifyEmailView() {
  const params = useSearchParams();
  const router = useRouter();
  const session = useSession();
  const { isLinkComplete, isLoading, result, canSubmit, submit } = useVerifyEmail(
    userIdOf(params.get("user_id")),
    params.get("token") ?? "",
    () => router.replace(HOME_ROUTE),
  );
  const isDone = result !== null && !isLoading;
  const isSignedIn = isSessionActive(session);

  return (
    <AuthPage
      icon={MailCheck}
      title={t`Verify your email`}
      subtitle={t`Confirm that this email address is yours to start using Gym 2.0.`}
      onSubmit={submit}
      bottom={
        isDone || !isLinkComplete ? (
          <PrimaryButton type="button" onClick={() => router.replace(isSignedIn ? HOME_ROUTE : AUTH_ROUTE)}>
            {isSignedIn ? t`Open Gym 2.0` : t`Go to log in`}
          </PrimaryButton>
        ) : (
          <PrimaryButton type="submit" isLoading={isLoading} disabled={!canSubmit}>
            {t`Verify email`}
          </PrimaryButton>
        )
      }
    >
      {!isLinkComplete && (
        <AuthMessage text={t`This link is incomplete. Please open the link of the email again.`} style="error" />
      )}
      {result && <AuthMessage text={result.text} style={result.style} />}
    </AuthPage>
  );
}
