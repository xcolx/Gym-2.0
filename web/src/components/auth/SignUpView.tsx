"use client";

import { Lock, Mail, RotateCcwKey, User } from "lucide-react";

import { LinkedText } from "@/components/ui/LinkedText";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { localizedPath, PRIVACY_ROUTE, TERMS_ROUTE } from "@/lib/auth/routes";
import { appLanguage, t } from "@/lib/i18n";

import { AuthCheckbox, AuthMessage, AuthPage, AuthSwitchLink, AuthTextField, PasswordRule } from "./AuthParts";
import { useSignUp } from "./use-auth-forms";

/**
 * Creating an account (SignUpView of AuthView.swift): email, username, password with its rules ticked off while
 * typing, and accepting the terms of use and the privacy policy
 */
export function SignUpView({
  email,
  setEmail,
  onBack,
  showLogin,
  didSignUp,
}: {
  email: string;
  setEmail: (email: string) => void;
  onBack: () => void;
  showLogin: () => void;
  didSignUp: (email: string, message: string, password: string) => void;
}) {
  const form = useSignUp(email, setEmail, didSignUp);
  const { usernameIssue, passwordRules, error, isLoading, canSubmit } = form;

  return (
    <AuthPage
      title={t`Create account`}
      subtitle={t`Your workouts are saved to your account, so they're safe on every device.`}
      onBack={onBack}
      onSubmit={form.submit}
      bottom={
        <>
          <PrimaryButton type="submit" isLoading={isLoading} disabled={!canSubmit}>
            {t`Create account`}
          </PrimaryButton>
          <AuthSwitchLink question={t`Already have an account?`} action={t`Log in`} onClick={showLogin} />
        </>
      }
    >
      <AuthTextField
        icon={Mail}
        type="email"
        name="email"
        placeholder={t`Email`}
        autoComplete="email"
        inputMode="email"
        enterKeyHint="next"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />

      <AuthTextField
        icon={User}
        name="username"
        placeholder={t`Username`}
        autoComplete="username"
        enterKeyHint="next"
        value={form.username}
        onChange={(event) => form.setUsername(event.target.value)}
      />
      {usernameIssue && <AuthMessage text={usernameIssue} style="error" />}

      <AuthTextField
        icon={Lock}
        type="password"
        name="new-password"
        placeholder={t`Password`}
        autoComplete="new-password"
        enterKeyHint="next"
        value={form.password}
        onChange={(event) => form.setPassword(event.target.value)}
      />
      <AuthTextField
        icon={RotateCcwKey}
        type="password"
        name="repeat-password"
        placeholder={t`Repeat password`}
        autoComplete="new-password"
        enterKeyHint="done"
        value={form.passwordConfirmation}
        onChange={(event) => form.setPasswordConfirmation(event.target.value)}
      />

      <ul className="mb-2 flex flex-col gap-1.5 px-1" aria-label={t`Password rules`}>
        <PasswordRule title={t`8 to 50 characters`} isMet={passwordRules.hasValidLength} />
        <PasswordRule title={t`Two of: lowercase, uppercase, digits, symbols`} isMet={passwordRules.hasEnoughKinds} />
        <PasswordRule title={t`Passwords match`} isMet={passwordRules.passwordsMatch} />
      </ul>

      <AuthCheckbox checked={form.acceptsTermsOfUse} onChange={form.setAcceptsTermsOfUse}>
        <LinkedText text={t`I'm at least 16 years old and accept the [Terms of Use](https://gym2.app/tos)`} href={localizedPath(TERMS_ROUTE, appLanguage())} className="text-app hover:underline" />
      </AuthCheckbox>
      <AuthCheckbox checked={form.acceptsPrivacyPolicy} onChange={form.setAcceptsPrivacyPolicy}>
        <LinkedText text={t`I accept the [Privacy Policy](https://gym2.app/privacy)`} href={localizedPath(PRIVACY_ROUTE, appLanguage())} className="text-app hover:underline" />
      </AuthCheckbox>

      {error && <AuthMessage text={error} style="error" />}
    </AuthPage>
  );
}
