import Link from "next/link";

import { LanguageMenu } from "@/components/ui/LanguageMenu";
import { HOME_ROUTE, localizedPath, PUBLIC_EXERCISES_ROUTE } from "@/lib/auth/routes";
import { translator, type Language } from "@/lib/i18n";

import { SOURCE_CODE_URL } from "./brand";

/**
 * `paths` is the page in every language for the LanguageMenu, which is left out without it. `exercisesLink` is false on
 * the exercise library itself.
 */
export function LandingHeader({
  language,
  paths,
  exercisesLink = true,
}: {
  language: Language;
  paths?: Record<Language, string>;
  exercisesLink?: boolean;
}) {
  const t = translator(language);
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 pt-[calc(env(safe-area-inset-top)+16px)] pb-4 md:px-6">
      <Link href={localizedPath("/", language)} className="flex items-center gap-2.5" aria-label="Gym 2.0">
        {/* eslint-disable-next-line @next/next/no-img-element -- a small static icon */}
        <img src="/icon.png" alt="" width={36} height={36} className="rounded-[9px]" />
        {/* Not beside the links of a phone, the icon has the name too */}
        <span className="hidden text-headline font-bold min-[430px]:inline">Gym 2.0</span>
      </Link>
      <nav className="flex items-center gap-1 text-[15px] sm:gap-3">
        {exercisesLink && (
          <Link
            href={localizedPath(PUBLIC_EXERCISES_ROUTE, language)}
            className="rounded-full px-3 py-1.5 text-secondary-label transition-colors hover:text-foreground"
          >
            {t`Exercises`}
          </Link>
        )}
        <a
          href={SOURCE_CODE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="hidden rounded-full px-3 py-1.5 text-secondary-label transition-colors hover:text-foreground sm:inline-flex"
        >
          {t`Source code`}
        </a>
        {paths && <LanguageMenu language={language} paths={paths} />}
        <Link
          href={HOME_ROUTE}
          className="rounded-full border border-separator px-4 py-1.5 font-semibold transition-colors hover:bg-field/40"
        >
          {t`Log in`}
        </Link>
      </nav>
    </header>
  );
}
