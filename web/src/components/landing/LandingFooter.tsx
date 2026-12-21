import Link from "next/link";

import { LinkedText } from "@/components/ui/LinkedText";
import { LICENSES_ROUTE, localizedPath, PRIVACY_ROUTE, PUBLIC_EXERCISES_ROUTE, TERMS_ROUTE } from "@/lib/auth/routes";
import { translator, type Language } from "@/lib/i18n";
import { APP_STORE_URL } from "@/lib/site";

import { DEVELOPER_URL, SOURCE_CODE_URL } from "./brand";

/** The privacy policy, the terms of use and the licences are English only (the legal texts are reviewed in English) */
export function LandingFooter({ language }: { language: Language }) {
  const t = translator(language);
  return (
    <footer className="mx-auto mt-20 w-full max-w-6xl border-t border-separator px-4 pt-8 pb-[calc(env(safe-area-inset-bottom)+32px)] md:px-6">
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element -- a small static icon */}
          <img src="/icon.png" alt="" width={28} height={28} className="rounded-[7px]" />
          <span className="text-[15px] text-secondary-label">
            <LinkedText
              text={t`Made by [Colin Rüegg](${DEVELOPER_URL}) in Switzerland`}
              href={DEVELOPER_URL}
              className="font-semibold text-foreground hover:underline"
            />
          </span>
        </div>
        <nav className="flex flex-wrap gap-x-6 gap-y-2 text-[15px] text-secondary-label">
          <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" className="hover:text-foreground">
            {t`iPhone App`}
          </a>
          <Link href={localizedPath(PUBLIC_EXERCISES_ROUTE, language)} className="hover:text-foreground">
            {t`Exercise Library`}
          </Link>
          <Link href={PRIVACY_ROUTE} className="hover:text-foreground">
            {t`Privacy Policy`}
          </Link>
          <Link href={TERMS_ROUTE} className="hover:text-foreground">
            {t`Terms of Use`}
          </Link>
          <Link href={LICENSES_ROUTE} className="hover:text-foreground">
            {t`Licenses`}
          </Link>
          <a href={SOURCE_CODE_URL} target="_blank" rel="noopener noreferrer" className="hover:text-foreground">
            {t`Source Code`}
          </a>
          <a href={DEVELOPER_URL} target="_blank" rel="noopener noreferrer" className="hover:text-foreground">
            colinrueegg.com
          </a>
        </nav>
      </div>
    </footer>
  );
}
