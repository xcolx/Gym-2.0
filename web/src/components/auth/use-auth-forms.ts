"use client";

import { useEffect, useState, type FormEvent } from "react";

import { errorMessage, isApiError, isRejection } from "@/lib/api";
import {
  forgotPassword,
  isSessionActive,
  login,
  resendVerificationEmail,
  resetPassword,
  sessionStore,
  signUp,
  verifyEmail,
  verifyEmailCode,
} from "@/lib/auth";
import { trimmed } from "@/lib/auth/validation";
import {
  canSubmitForgotPassword,
  canSubmitLogin,
  resetPasswordFormState,
  signUpFormState,
} from "@/lib/domain/auth-forms";
import { withLatinDigits } from "@/lib/domain/format";

/**
 * The login of AuthView.swift (LoginViewModel). An email that isn't verified yet shows the hint to verify it, which
 * offers to send the email again and logs in by itself once it is verified (with the password typed here).
 */
export function useLogin(email: string, showCheckEmail: (email: string, message: string, password: string) => void) {
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = canSubmitLogin(email, password, isLoading);

  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!canSubmit) return;
    setIsLoading(true);
    setError(null);
    try {
      await login(trimmed(email), password);
    } catch (caught) {
      if (isApiError(caught) && caught.kind === "server" && caught.code === "EmailVerificationError") {
        showCheckEmail(trimmed(email), errorMessage(caught), password);
      } else {
        setError(errorMessage(caught));
      }
    } finally {
      setIsLoading(false);
    }
  };

  return { password, setPassword, isLoading, error, canSubmit, submit };
}

/**
 * Creating an account (SignUpView of AuthView.swift). The hint to verify the email gets the password to log in by
 * itself.
 */
export function useSignUp(
  email: string,
  setEmail: (email: string) => void,
  didSignUp: (email: string, message: string, password: string) => void,
) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [acceptsTermsOfUse, setAcceptsTermsOfUse] = useState(false);
  const [acceptsPrivacyPolicy, setAcceptsPrivacyPolicy] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { usernameIssue, passwordRules, canSubmit } = signUpFormState({
    email,
    username,
    password,
    passwordConfirmation,
    acceptsTermsOfUse,
    acceptsPrivacyPolicy,
    isLoading,
  });

  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!canSubmit) return;
    setIsLoading(true);
    setError(null);
    try {
      const signUpEmail = trimmed(email);
      setEmail(signUpEmail);
      const message = await signUp(signUpEmail, password, username, {
        acceptedTos: acceptsTermsOfUse,
        acceptedPrivacy: acceptsPrivacyPolicy,
      });
      didSignUp(signUpEmail, message, password);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setIsLoading(false);
    }
  };

  return {
    username,
    setUsername,
    password,
    setPassword,
    passwordConfirmation,
    setPasswordConfirmation,
    acceptsTermsOfUse,
    setAcceptsTermsOfUse,
    acceptsPrivacyPolicy,
    setAcceptsPrivacyPolicy,
    isLoading,
    error,
    usernameIssue,
    passwordRules,
    canSubmit,
    submit,
  };
}

/** Requesting the link to the password reset page. The message is the same whether or not an account exists. */
export function useForgotPassword(email: string) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const canSubmit = canSubmitForgotPassword(email, isLoading);

  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!canSubmit) return;
    setIsLoading(true);
    setError(null);
    setMessage(null);
    try {
      setMessage(await forgotPassword(trimmed(email)));
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setIsLoading(false);
    }
  };

  return { isLoading, error, message, canSubmit, submit };
}

export function useResendVerification(email: string) {
  const [isLoading, setIsLoading] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);

  const resend = async () => {
    setIsLoading(true);
    try {
      setResendMessage(await resendVerificationEmail(email));
    } catch (caught) {
      setResendMessage(errorMessage(caught));
    } finally {
      setIsLoading(false);
    }
  };

  return { isLoading, resendMessage, resend };
}

/** The digits of the code of the verification email (EMAIL_VERIFY_CODE_LENGTH in backend/app/core/security.py) */
export const VERIFY_CODE_LENGTH = 6;

/** The digits of a typed or pasted code, e.g. "123 456" or "123-456", at most VERIFY_CODE_LENGTH of them */
export function verifyCodeDigits(text: string): string {
  return withLatinDigits(text).replace(/\D/g, "").slice(0, VERIFY_CODE_LENGTH);
}

/**
 * The 6-digit code of the verification email, which the hint to check the email takes instead of the link
 * (CheckEmailViewModel.verifyCode on iOS). Sent once all digits are typed or pasted. A new account is logged in, which
 * opens the app (AppShell), otherwise the message is shown.
 */
export function useVerifyEmailCode(email: string) {
  const [code, setCodeText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<{ text: string; style: "error" | "success" } | null>(null);

  const isVerified = result?.style === "success";
  const canSubmit = code.length === VERIFY_CODE_LENGTH && !isLoading && !isVerified;

  const verify = async (digits: string) => {
    setIsLoading(true);
    setResult(null);
    try {
      const { message, loggedIn } = await verifyEmailCode(email, digits);
      if (!loggedIn) setResult({ text: message, style: "success" });
    } catch (caught) {
      setResult({ text: errorMessage(caught), style: "error" });
    } finally {
      setIsLoading(false);
    }
  };

  const setCode = (text: string) => {
    const digits = verifyCodeDigits(text);
    setCodeText(digits);
    if (digits !== code && result?.style === "error") setResult(null);
    if (digits.length === VERIFY_CODE_LENGTH && code.length < VERIFY_CODE_LENGTH && !isLoading && !isVerified) {
      void verify(digits);
    }
  };

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (canSubmit) void verify(code);
  };

  return { code, setCode, isLoading, result, canSubmit, submit };
}

/** How often the hint to verify the email tries to log in while it is visible */
export const VERIFIED_LOGIN_INTERVAL_MS = 30_000;
/** The least time between two tries, also when the page is shown again (the login allows 5 a minute) */
const MIN_VERIFIED_LOGIN_GAP_MS = 5_000;

/**
 * Logs in by itself once the email is verified, e.g. with the link on another device or in another app: whenever the
 * page is shown again and every VERIFIED_LOGIN_INTERVAL_MS while it is visible (CheckEmailViewModel.loginIfVerified on
 * iOS). The AppShell then opens the app. Stops for good after a wrong password, e.g. when the email already had an
 * account, so its failed logins don't add up.
 */
export function useLoginWhenVerified(email: string, password: string) {
  useEffect(() => {
    let stopped = false;
    let isTrying = false;
    let lastTry = Date.now();

    const tryLogin = async () => {
      if (stopped || isTrying || document.visibilityState !== "visible") return;
      // Logged in meanwhile, e.g. by the link in another tab
      if (isSessionActive(sessionStore.get()) || Date.now() - lastTry < MIN_VERIFIED_LOGIN_GAP_MS) return;
      isTrying = true;
      lastTry = Date.now();
      try {
        await login(email, password);
        stopped = true;
      } catch (caught) {
        // Not verified yet, offline, rate limited or a server error: tried again later
        const isNotVerified = isApiError(caught) && caught.code === "EmailVerificationError";
        if ((isApiError(caught) && caught.kind === "unauthorized") || (isRejection(caught) && !isNotVerified)) {
          stopped = true;
        }
      } finally {
        isTrying = false;
      }
    };

    const onShow = () => void tryLogin();
    const interval = window.setInterval(onShow, VERIFIED_LOGIN_INTERVAL_MS);
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("focus", onShow);
    return () => {
      stopped = true;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("focus", onShow);
    };
  }, [email, password]);
}

/**
 * The link of the verification email (/verify-email). Sent with a button, not when the page opens: email link scanners
 * open the links as well. A new account is logged in (`onLoggedIn`), otherwise the message is shown.
 */
export function useVerifyEmail(userId: number | null, token: string, onLoggedIn: () => void) {
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<{ text: string; style: "error" | "success" } | null>(null);

  const isLinkComplete = userId !== null && token !== "";
  const canSubmit = isLinkComplete && !isLoading && result?.style !== "success";

  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!canSubmit) return;
    setIsLoading(true);
    setResult(null);
    try {
      const { message, loggedIn } = await verifyEmail(userId, token);
      if (loggedIn) onLoggedIn();
      else setResult({ text: message, style: "success" });
    } catch (caught) {
      setResult({ text: errorMessage(caught), style: "error" });
    } finally {
      setIsLoading(false);
    }
  };

  return { isLinkComplete, isLoading, result, canSubmit, submit };
}

/** The link of the password reset email (/reset-password): the new password, repeated, with its rules */
export function useResetPassword(token: string) {
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const { passwordRules, canSubmit: isValid } = resetPasswordFormState(password, passwordConfirmation, isLoading);
  const canSubmit = token !== "" && isValid && message === null;

  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!canSubmit) return;
    setIsLoading(true);
    setError(null);
    try {
      setMessage(await resetPassword(token, password));
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setIsLoading(false);
    }
  };

  return {
    password,
    setPassword,
    passwordConfirmation,
    setPasswordConfirmation,
    passwordRules,
    isLoading,
    error,
    message,
    canSubmit,
    submit,
  };
}
