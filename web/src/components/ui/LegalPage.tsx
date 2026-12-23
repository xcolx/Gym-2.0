import { Info } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { PublicPage } from "@/components/landing/PublicPage";
import { localizedPaths } from "@/lib/auth/routes";
import { localeOf, translator, type Language } from "@/lib/i18n";

/** A legal page in a language, between the header and the footer of the landing page */
export function LegalPage({
  language,
  route,
  title,
  lastUpdated,
  children,
}: {
  language: Language;
  /** The path of the page in English, e.g. /privacy */
  route: string;
  title: string;
  /**
   * The date of a legal text (the privacy policy, the terms of use) as its English version states it, e.g. "December 17,
   * 2026". Only the English version of these is binding, their translations say so at the top.
   */
  lastUpdated?: string;
  children: ReactNode;
}) {
  const t = translator(language);
  return (
    <PublicPage language={language} paths={localizedPaths(() => route)}>
      <main className="mx-auto w-full max-w-3xl px-4 pt-6 md:px-6">
        <h1 className="text-large-title font-bold">{title}</h1>
        {lastUpdated && (
          <p className="mt-1 text-footnote text-secondary-label">{t`Last updated: ${localizedDate(lastUpdated, language)}`}</p>
        )}
        {lastUpdated && language !== "en" && <BindingVersionNotice language={language} englishRoute={route} />}
        {children}
      </main>
    </PublicPage>
  );
}

function BindingVersionNotice({ language, englishRoute }: { language: Language; englishRoute: string }) {
  const t = translator(language);
  return (
    <aside className="mt-5 flex gap-3 rounded-2xl bg-field/40 p-4 text-[15px]">
      <Info size={20} className="mt-px shrink-0 text-app" aria-hidden />
      <p>
        {t`This translation is only for your information. The English version is the binding one.`}{" "}
        <Link href={englishRoute} hrefLang="en" className="text-app underline-offset-2 hover:underline">
          {t`Read the English version`}
        </Link>
      </p>
    </aside>
  );
}

/** "December 17, 2026" in a language, "17. Dezember 2026" */
function localizedDate(date: string, language: Language): string {
  return new Date(`${date} UTC`).toLocaleDateString(localeOf(language), { dateStyle: "long", timeZone: "UTC" });
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8 flex flex-col gap-3 text-body">
      <h2 className="text-title font-bold">{title}</h2>
      {children}
    </section>
  );
}

export function H3({ children }: { children: ReactNode }) {
  return <h3 className="mt-2 text-headline font-semibold">{children}</h3>;
}

export function List({ children }: { children: ReactNode }) {
  return <ul className="flex list-disc flex-col gap-2 ps-5">{children}</ul>;
}

export function A({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} className="text-app underline-offset-2 hover:underline">
      {children}
    </a>
  );
}
