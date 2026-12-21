// The requests of ios/Gym 2.0/Core/Services/AuthService.swift. Features use lib/auth/session.ts instead.

import { appLanguage } from "@/lib/i18n";

import { send } from "../client";
import type { AuthClient, AuthResponse, LegalAcceptance, VerifyEmailResponse } from "../dto";

/** The backend records which app logged in (uses_web), see AuthClient in lib/api/dto/auth.ts */
const AUTH_CLIENT: AuthClient = "web";

export const authApi = {
  /** Sets the HTTP-only session cookie. Fails with 401 for wrong credentials, 403 if the email isn't verified yet. */
  loginWithEmail: (email: string, password: string) =>
    send<AuthResponse>({ method: "POST", path: "/auth/login/email", json: { client: AUTH_CLIENT, email, password } }),

  /** Creates the account and sends the verification email. The user can log in once the email is verified. */
  signUpWithEmail: (email: string, password: string, username: string, acceptance: LegalAcceptance) =>
    send<AuthResponse>({
      method: "POST",
      path: "/auth/signup/email",
      // The language of the verification email and of the account's push notifications and emails
      json: { client: AUTH_CLIENT, email, password, username, ...acceptance, language: appLanguage() },
    }),

  resendVerificationEmail: (email: string) =>
    send<AuthResponse>({ method: "POST", path: "/auth/verify-email/resend", json: { email } }),

  /**
   * Verifies the email with the user id and token of the link (/verify-email). Logs a new account in (sets the session
   * cookie) if there is no valid session, see `loggedIn`. Fails with 401 for an invalid link, 403 for an expired one
   * (the server sends a new one then).
   */
  verifyEmail: (userId: number, token: string) =>
    send<VerifyEmailResponse>({
      method: "POST",
      path: "/auth/verify-email",
      json: { client: AUTH_CLIENT, userId, token },
    }),

  /**
   * Verifies the email of a new account with the 6-digit code of the verification email, which the hint to check the
   * email takes instead of the link. Logs the account in like `verifyEmail`. Fails with 401 for a wrong code (after 5
   * the code stops working, a new email brings a new one), 403 for an expired one (the server sends a new email then).
   */
  verifyEmailCode: (email: string, code: string) =>
    send<VerifyEmailResponse>({
      method: "POST",
      path: "/auth/verify-email/code",
      json: { client: AUTH_CLIENT, email, code },
    }),

  /**
   * Sends the email with the link to the password reset page (/reset-password). The response is the same whether or not
   * an account exists for the email.
   */
  forgotPassword: (email: string) => send<AuthResponse>({ method: "POST", path: "/auth/forgot-password", json: { email } }),

  /**
   * Sets the new password with the token of the link (/reset-password) and ends every session of the account. Fails
   * with 401 for an invalid or expired link.
   */
  resetPassword: (token: string, password: string) =>
    send<AuthResponse>({ method: "POST", path: "/auth/reset-password", json: { token, password } }),

  /** Ends the session on the server and clears the cookie. */
  logout: () => send<AuthResponse>({ method: "POST", path: "/auth/logout" }),
};
