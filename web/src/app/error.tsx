"use client";

import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { useEffect } from "react";

import { STATUS_PRIMARY_BUTTON, STATUS_SECONDARY_BUTTON, StatusScreen } from "@/components/shell/StatusScreen";
import { Page } from "@/components/ui/Page";
import { HOME_ROUTE } from "@/lib/auth/routes";
import { appLanguage, languageDirection, t } from "@/lib/i18n";

/**
 * An error thrown while a page rendered, e.g. a `NotFoundError` of a row a sync removed or a `DbNotOpenError` while
 * the session switches. Shown in place of the page, inside the AppShell, so the tab bar and the sync keep working.
 * The local data isn't touched. Errors of the AppShell itself are shown by global-error.tsx.
 */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("A page failed to render", error);
  }, [error]);

  return (
    <Page>
      <StatusScreen
        icon={TriangleAlert}
        // the public pages can be in another language than these texts
        dir={languageDirection(appLanguage())}
        title={t`Something went wrong`}
        description={
          <>
            <p>{t`This screen could not be shown. Your data on this device is kept.`}</p>
            {error.message && <p className="mt-2 text-footnote">{error.message}</p>}
          </>
        }
      >
        <button type="button" onClick={reset} className={STATUS_PRIMARY_BUTTON}>
          {t`Try Again`}
        </button>
        <Link href={HOME_ROUTE} replace className={STATUS_SECONDARY_BUTTON}>
          {t`Go to Home`}
        </Link>
      </StatusScreen>
    </Page>
  );
}
