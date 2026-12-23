// The parts of the metadata the public pages share in every language (the landing page and the exercise library,
// app/page.tsx, app/[lang]/page.tsx and their exercises/): the URLs of the other languages for search engines.

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { LANGUAGES, TRANSLATED_LANGUAGES, type Language } from "@/lib/i18n";

/** The language of the `lang` segment of a translated public page (/de/...), 404 for anything else (also /en) */
export async function translatedLanguage(params: Promise<{ lang: string }>): Promise<Language> {
  const { lang } = await params;
  const language = TRANSLATED_LANGUAGES.find((translated) => translated === lang);
  if (!language) notFound();
  return language;
}

/** `generateStaticParams` of the translated public pages */
export function translatedLanguageParams(): { lang: string }[] {
  return TRANSLATED_LANGUAGES.map((lang) => ({ lang }));
}

/** The canonical URL of the page and the ones in the other languages (hreflang), English for everyone else */
export function languageAlternates(language: Language, pathOf: (language: Language) => string): Metadata["alternates"] {
  return {
    canonical: pathOf(language),
    languages: { ...Object.fromEntries(LANGUAGES.map((other) => [other, pathOf(other)])), "x-default": pathOf("en") },
  };
}

/** The locale of Open Graph */
export const OPEN_GRAPH_LOCALES: Record<Language, string> = { en: "en_US", de: "de_DE", es: "es_ES", fr: "fr_FR", ar: "ar_AR" };
