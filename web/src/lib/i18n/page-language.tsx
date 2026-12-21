"use client";

// The language of a page with a language of its own: the public pages (the landing page and the exercise library) are
// rendered on the server in the language of their URL (/, /de, /exercises, /de/exercises), which the server can't take
// from the app language. The components they share with the app take their texts from `useT()`, which is `t` in the
// app language elsewhere, so the server and the browser render the same texts.

import { createContext, useContext, type ReactNode } from "react";

import { appLanguage, t, translator, type Language, type Translate } from ".";

const PageLanguageContext = createContext<Language | null>(null);

/** Renders `children` in `language` instead of the app language */
export function PageLanguage({ language, children }: { language: Language; children: ReactNode }) {
  return <PageLanguageContext.Provider value={language}>{children}</PageLanguageContext.Provider>;
}

/** `t` in the language of the page, the app language outside of a PageLanguage. Name it `t`, for i18n.test.ts. */
export function useT(): Translate {
  const language = useContext(PageLanguageContext);
  return language === null ? t : translator(language);
}

/** The language of the page, the app language outside of a PageLanguage */
export function usePageLanguage(): Language {
  return useContext(PageLanguageContext) ?? appLanguage();
}
