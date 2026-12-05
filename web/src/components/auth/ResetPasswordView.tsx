"use client";

import { Key, Lock, RotateCcwKey } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { AUTH_ROUTE } from "@/lib/auth";

import { AuthMessage, AuthPage, AuthTextField, PasswordRule } from "./AuthParts";
import { useResetPassword } from "./use-auth-forms";

/**
 * The page the link of the password reset email opens (/reset-password?token=...), if the iOS app isn't installed
 * (EmailLinkView.swift): the new password with its rules. Every session of the account ends, the user logs in with
 * the new password afterwards.
 */
export function ResetPasswordView() {
  const token = useSearchParams().get("token") ?? "";
  const router = useRouter();
  const form = useResetPassword(token);
  const { passwordRules, isLoading, error, message, canSubmit } = form;

  return (
    <AuthPage
      icon={Key}
      title="Set a new password"
      subtitle="You'll be logged out on all devices and log in with the new password."
      onSubmit={form.submit}
      bottom={
        message ? (
          <PrimaryButton type="button" onClick={() => router.replace(AUTH_ROUTE)}>
            Go to log in
          </PrimaryButton>
        ) : (
          <PrimaryButton type="submit" isLoading={isLoading} disabled={!canSubmit}>
            Set new password
          </PrimaryButton>
        )
      }
    >
      {token === "" ? (
        <AuthMessage text="This link is incomplete. Please open the link of the email again." style="error" />
      ) : message ? (
        <AuthMessage text={message} style="success" />
      ) : (
        <>
          <AuthTextField
            icon={Lock}
            type="password"
            name="new-password"
            placeholder="New password"
            autoComplete="new-password"
            enterKeyHint="next"
            value={form.password}
            onChange={(event) => form.setPassword(event.target.value)}
          />
          <AuthTextField
            icon={RotateCcwKey}
            type="password"
            name="repeat-password"
            placeholder="Repeat new password"
            autoComplete="new-password"
            enterKeyHint="done"
            value={form.passwordConfirmation}
            onChange={(event) => form.setPasswordConfirmation(event.target.value)}
          />

          <ul className="mb-2 flex flex-col gap-1.5 px-1" aria-label="Password rules">
            <PasswordRule title="8 to 50 characters" isMet={passwordRules.hasValidLength} />
            <PasswordRule title="Two of: lowercase, uppercase, digits, symbols" isMet={passwordRules.hasEnoughKinds} />
            <PasswordRule title="Passwords match" isMet={passwordRules.passwordsMatch} />
          </ul>

          {error && <AuthMessage text={error} style="error" />}
        </>
      )}
    </AuthPage>
  );
}
