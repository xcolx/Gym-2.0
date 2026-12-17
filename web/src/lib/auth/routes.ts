const LANDING_ROUTE = "/";

/** Where signed-out users are sent, and the only routes they can open */
export const AUTH_ROUTE = "/auth";

/** Where signed-in users land, e.g. after the login */
export const HOME_ROUTE = "/home";

/** The privacy policy, linked from the sign up and the settings of both apps (https://gym2.app/privacy) */
export const PRIVACY_ROUTE = "/privacy";

/** The terms of use, accepted at the sign up and linked from the settings of both apps (https://gym2.app/tos) */
export const TERMS_ROUTE = "/tos";

/** The licences of the open source packages in the web app, linked from its settings and the landing page (web only) */
export const LICENSES_ROUTE = "/licenses";

/** The public exercise library with a page per verified exercise (/exercises/<id>-<name>), for everyone and Google */
export const PUBLIC_EXERCISES_ROUTE = "/exercises";

/**
 * The page the link of the verification email opens (VERIFY_URL of the mailserver, ?user_id=...&token=...). The iOS
 * app opens it instead if it is installed (Universal Link, see app/.well-known/apple-app-site-association).
 */
export const VERIFY_EMAIL_ROUTE = "/verify-email";

/**
 * The page the link of the password reset email opens (RESET_URL of the mailserver, ?token=...), like
 * VERIFY_EMAIL_ROUTE
 */
export const RESET_PASSWORD_ROUTE = "/reset-password";

/** Routes that don't need a session. Signed-in users opening them are sent to HOME_ROUTE. */
export function isPublicRoute(pathname: string): boolean {
  return pathname === AUTH_ROUTE || pathname.startsWith(`${AUTH_ROUTE}/`);
}

/**
 * Routes everyone can open, signed in or not, without redirects, the tab bar or the database (the landing page, the
 * legal pages, the licences, the public exercise library and the pages of the emailed links)
 */
export function isOpenRoute(pathname: string): boolean {
  return (
    pathname === LANDING_ROUTE ||
    pathname === PRIVACY_ROUTE ||
    pathname === TERMS_ROUTE ||
    pathname === LICENSES_ROUTE ||
    pathname === PUBLIC_EXERCISES_ROUTE ||
    pathname.startsWith(`${PUBLIC_EXERCISES_ROUTE}/`) ||
    pathname === VERIFY_EMAIL_ROUTE ||
    pathname === RESET_PASSWORD_ROUTE
  );
}

/**
 * The open routes that stay in English whatever the language of the app: the landing page, the legal pages, the licences
 * and the public exercise library are rendered on the server for crawlers, and the legal texts are only reviewed in
 * English. The pages of the emailed links are translated, so they are only rendered in the browser.
 */
export const ENGLISH_ONLY_ROUTE_PATTERN = /^\/(privacy|tos|licenses|exercises(\/.*)?)?$/;

export function isEnglishOnlyRoute(pathname: string): boolean {
  return ENGLISH_ONLY_ROUTE_PATTERN.test(pathname);
}
