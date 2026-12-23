// The legal pages in a language: app/privacy, app/tos and app/licenses (English) and the same below app/[lang] (/de/privacy)
// render these.

import type { Metadata } from "next";
import type { ComponentType } from "react";

import { localizedPath, PRIVACY_ROUTE, TERMS_ROUTE } from "@/lib/auth/routes";
import { translator, type Language } from "@/lib/i18n";
import { languageAlternates } from "@/lib/public-pages";

import { PrivacyPolicy } from "./PrivacyPolicy";
import { PrivacyPolicyAr } from "./PrivacyPolicy.ar";
import { PrivacyPolicyDe } from "./PrivacyPolicy.de";
import { PrivacyPolicyEs } from "./PrivacyPolicy.es";
import { PrivacyPolicyFr } from "./PrivacyPolicy.fr";
import { TermsOfUse } from "./TermsOfUse";
import { TermsOfUseAr } from "./TermsOfUse.ar";
import { TermsOfUseDe } from "./TermsOfUse.de";
import { TermsOfUseEs } from "./TermsOfUse.es";
import { TermsOfUseFr } from "./TermsOfUse.fr";

/** Only the English versions are binding, the translations say so (LegalPage) */
export const PRIVACY_POLICIES: Record<Language, ComponentType> = {
  en: PrivacyPolicy,
  de: PrivacyPolicyDe,
  es: PrivacyPolicyEs,
  fr: PrivacyPolicyFr,
  ar: PrivacyPolicyAr,
};

export const TERMS_OF_USE: Record<Language, ComponentType> = {
  en: TermsOfUse,
  de: TermsOfUseDe,
  es: TermsOfUseEs,
  fr: TermsOfUseFr,
  ar: TermsOfUseAr,
};

export function PrivacyPolicyPage({ language }: { language: Language }) {
  const Text = PRIVACY_POLICIES[language];
  return <Text />;
}

export function TermsOfUsePage({ language }: { language: Language }) {
  const Text = TERMS_OF_USE[language];
  return <Text />;
}

export function privacyMetadata(language: Language): Metadata {
  const t = translator(language);
  return {
    title: `${t`Privacy Policy`} – Gym 2.0`,
    description: t`Which data Gym 2.0 processes, why, where it is stored, who receives it and which rights you have.`,
    alternates: languageAlternates(language, (other) => localizedPath(PRIVACY_ROUTE, other)),
  };
}

export function termsMetadata(language: Language): Metadata {
  const t = translator(language);
  return {
    title: `${t`Terms of Use`} – Gym 2.0`,
    description: t`The rules for using Gym 2.0, the content you share in it and the Gym-AI.`,
    alternates: languageAlternates(language, (other) => localizedPath(TERMS_ROUTE, other)),
  };
}

/** Without alternates, the licences aren't for search engines (INDEXED_ROUTES) */
export function licensesMetadata(language: Language): Metadata {
  const t = translator(language);
  return {
    title: `${t`Third-Party Licenses`} – Gym 2.0`,
    description: t`The open source packages in the Gym 2.0 web app and their licenses.`,
  };
}
