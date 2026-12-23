"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";

import { PushNotifications } from "./PushNotifications";
import { TabBar } from "./TabBar";
import { UpdateNotice, UpdateRequired } from "./UpdateScreens";
import { LegalUpdateScreen } from "@/components/legal/LegalUpdateScreen";
import { Onboarding } from "@/components/onboarding/Onboarding";
import { useTutorial } from "@/components/onboarding/use-tutorial";
import { useLegalUpdate } from "@/components/legal/use-legal-update";
import { OpenWorkoutAtLaunch } from "@/components/workout/OpenWorkoutAtLaunch";
import { useAppUpdate } from "@/lib/api/app-update";
import { applyAppColor, DEFAULT_APP_COLOR } from "@/lib/app-color";
import { AUTH_ROUTE, HOME_ROUTE, isOpenRoute, isPublicRoute, isSessionActive, startSession, useSession } from "@/lib/auth";
import { pageLanguageOf } from "@/lib/auth/routes";
import { appLanguage, languageDirection } from "@/lib/i18n";
import { useDbState } from "@/lib/db";
import { listenForInstallPrompt } from "@/lib/pwa/install-prompt";
import { resetPush } from "@/lib/pwa/push";
import { registerServiceWorker } from "@/lib/pwa/service-worker";
import { useUserSettings } from "@/lib/repo/hooks";
import { SyncRunner } from "@/lib/sync/SyncRunner";
import { useApplyAppTheme } from "@/lib/use-app-theme";
import { t } from "@/lib/i18n";

// As early as possible: Chrome offers the installation right after the page loaded
if (typeof window !== "undefined") listenForInstallPrompt();

const subscribeNothing = () => () => {};

/**
 * The root of the app (RootView.swift): starts the session, guards the routes and shows the update screens.
 * - signed out: only the public routes (/auth), every other route redirects there
 * - restoring or signed in: the app with the tab bar, once the database of the user is open; /auth redirects home
 * - the open routes (the landing page /, /privacy, /tos): the page alone for everyone, also while the session loads
 *   and when an update is required
 * - retired API version (410): only the update screen (UpdateRequiredView.swift)
 * - the terms of use or the privacy policy changed since the user accepted them: only the screen to accept them
 *   (LegalUpdateView.swift), while the sync keeps running
 * - then the welcome tutorial (OnboardingView.swift) instead of the app for users who haven't seen it, while the sync
 *   keeps running. Only once the documents were checked after the login, so it isn't replaced by them right away.
 * Everywhere: the appearance of this device (AppTheme), the service worker (offline app, updates) and the update
 * notice.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const session = useSession();
  const dbState = useDbState();
  const { isUpdateRequired } = useAppUpdate();
  const { outdated: outdatedDocuments, isPending: isLegalCheckPending } = useLegalUpdate();
  const tutorial = useTutorial();

  useEffect(() => startSession(), []);
  useEffect(() => registerServiceWorker(), []);
  useApplyAppTheme();
  // false while hydrating, so a translated page renders like on the server first
  const isClient = useSyncExternalStore(subscribeNothing, () => true, () => false);
  const pageLanguage = pageLanguageOf(pathname);
  useEffect(() => {
    const language = pageLanguage ?? appLanguage();
    document.documentElement.lang = language;
    document.documentElement.dir = languageDirection(language);
  }, [pageLanguage]);

  const isOpen = isOpenRoute(pathname);
  const isPublic = isPublicRoute(pathname);
  const isActive = isSessionActive(session);
  const redirectTo =
    session.status === "loading" || isOpen
      ? null
      : isPublic && isActive
        ? HOME_ROUTE
        : !isPublic && !isActive
          ? AUTH_ROUTE
          : null;

  useEffect(() => {
    if (redirectTo) router.replace(redirectTo);
  }, [redirectTo, router]);

  // Signed out there are no settings: the login has the default color (AuthView.swift), not the last user's
  useEffect(() => {
    if (session.status === "signedOut") applyAppColor(DEFAULT_APP_COLOR);
    // The logout removed the push registration on the server, the user's notifications go too
    if (session.status === "signedOut") void resetPush();
  }, [session.status]);

  // The pages with a language of their own are rendered on the server too, so they are readable without JavaScript and
  // by crawlers. The ones in the app language (the pages of the emailed links) only in the browser, which knows it.
  if (isOpen) return pageLanguage !== null || isClient ? children : null;
  if (isUpdateRequired) return <UpdateRequired />;
  if (session.status === "loading" || redirectTo) return null;

  if (isPublic)
    return (
      <>
        <UpdateNotice />
        {children}
      </>
    );

  if (dbState.status === "unavailable") return <StorageUnavailable message={dbState.message} />;
  // Opening takes a moment after the login or reload
  if (dbState.status !== "open") return null;

  // Instead of the app and not on top of it, so no open sheet or photo can cover it. The sync goes on, the logout
  // uploads the local changes with it.
  if (outdatedDocuments)
    return (
      <>
        <AppColor />
        <SyncRunner />
        <LegalUpdateScreen outdated={outdatedDocuments} />
      </>
    );

  // Reading whether the user has seen it takes a moment too. And it waits for the first check of the documents to
  // accept, which would replace it right away.
  if (tutorial.isShown === undefined || (tutorial.isShown && isLegalCheckPending)) return null;
  if (tutorial.isShown)
    return (
      <>
        <AppColor />
        <SyncRunner />
        <Onboarding onFinish={tutorial.finish} />
      </>
    );

  return (
    <>
      <AppColor />
      <SyncRunner />
      <OpenWorkoutAtLaunch />
      <PushNotifications />
      <TabBar />
      <UpdateNotice />
      <div className="pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom))] md:pb-0 md:ps-[var(--sidebar-w)]">
        {children}
      </div>
    </>
  );
}

/** Applies the app color of the current user (`.tint(userSettings.appColor)` in MainView.swift) */
function AppColor() {
  const color = useUserSettings()?.schemeColor;
  useEffect(() => {
    if (color) applyAppColor(color);
  }, [color]);
  return null;
}

function StorageUnavailable({ message }: { message: string }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-title font-bold">{t`Storage unavailable`}</h1>
      <p className="max-w-md text-secondary-label">{message}</p>
      <button type="button" className="text-app" onClick={() => window.location.reload()}>
        {t`Try again`}
      </button>
    </main>
  );
}
