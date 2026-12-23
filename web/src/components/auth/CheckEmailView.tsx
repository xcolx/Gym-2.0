"use client";

import { Mail } from "lucide-react";

import { Spinner } from "@/components/ui/controls";
import { BoldText } from "@/components/ui/LinkedText";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { t } from "@/lib/i18n";

import { AuthBackBar, AuthMessage } from "./AuthParts";
import { useLoginWhenVerified, useResendVerification, useVerifyEmailCode, VERIFY_CODE_LENGTH } from "./use-auth-forms";

/**
 * The account can only be used once the email is verified with the link the server sent, or with the 6-digit code of
 * the same email, which can be entered here. Logs in by itself once it is, with the password of the sign up or login.
 */
export function CheckEmailView({
  email,
  password,
  message,
  onBack,
  showLogin,
}: {
  email: string;
  password: string;
  message: string;
  onBack: () => void;
  showLogin: () => void;
}) {
  const { isLoading, resendMessage, resend } = useResendVerification(email);
  const verification = useVerifyEmailCode(email);
  useLoginWhenVerified(email, password);

  return (
    <main className="flex min-h-dvh flex-col bg-grouped pb-[calc(8px+env(safe-area-inset-bottom))] pt-[env(safe-area-inset-top)]">
      <AuthBackBar onBack={onBack} />
      <div className="mx-auto flex w-full max-w-[500px] flex-1 flex-col items-center px-6 text-center">
        <div className="flex-1" />

        {/* envelope.badge */}
        <span className="relative flex size-24 items-center justify-center rounded-full bg-app/12 text-app" aria-hidden>
          <Mail size={42} strokeWidth={1.75} />
          <span className="absolute inset-e-[22px] top-[25px] size-3.5 rounded-full border-2 border-[color-mix(in_srgb,var(--app-color)_12%,var(--grouped-bg))] bg-app" />
        </span>

        <h1 className="mt-5 text-title font-bold">{t`Check your email`}</h1>
        <p className="mt-2 text-secondary-label">
          <BoldText
            text={t`We sent a link and a code to **${email}**. Open the link or enter the code to verify your email address. You'll be logged in here once it's verified.`}
            className="font-semibold text-foreground"
          />
        </p>
        {message && <p className="mt-3 text-footnote text-secondary-label">{message}</p>}

        <form onSubmit={verification.submit} className="mt-6 flex w-full flex-col items-center gap-3">
          <div className="focus-ring-within relative flex min-h-[52px] w-full max-w-[260px] items-center rounded-[14px] border-[0.5px] border-separator/50 bg-cell px-4">
            <input
              value={verification.code}
              onChange={(event) => verification.setCode(event.target.value)}
              disabled={verification.isLoading || verification.result?.style === "success"}
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              maxLength={VERIFY_CODE_LENGTH + 2}
              placeholder={t`6-digit code`}
              aria-label={t`6-digit code from the email`}
              className="h-[52px] w-full min-w-0 bg-transparent text-center font-mono text-title2 font-semibold tracking-[0.3em] outline-none placeholder:font-sans placeholder:text-body placeholder:font-normal placeholder:tracking-normal placeholder:text-[var(--placeholder)] disabled:opacity-60"
            />
            {verification.isLoading && (
              <span className="absolute inset-e-4">
                <Spinner />
              </span>
            )}
          </div>
          {verification.result && (
            <div className="w-full max-w-[360px] text-start">
              <AuthMessage text={verification.result.text} style={verification.result.style} />
            </div>
          )}
        </form>

        <div className="flex-[2]" />

        <PrimaryButton onClick={showLogin}>{t`Go to log in`}</PrimaryButton>
        <button
          type="button"
          disabled={isLoading}
          onClick={() => void resend()}
          className="mt-4 flex min-h-6 items-center text-subheadline font-medium text-app hover:underline active:opacity-50 disabled:opacity-40"
        >
          {isLoading ? <Spinner /> : t`Didn't get it? Send it again`}
        </button>
        {resendMessage && (
          <p role="status" className="mt-1.5 text-footnote text-secondary-label">
            {resendMessage}
          </p>
        )}
      </div>
    </main>
  );
}
