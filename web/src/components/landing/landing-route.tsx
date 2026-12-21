// The landing page in a language: app/page.tsx (English, /) and app/[lang]/page.tsx (/de) render this.

import type { Metadata } from "next";

import { localizedPath } from "@/lib/auth/routes";
import { translator, type Language } from "@/lib/i18n";
import { languageAlternates, OPEN_GRAPH_LOCALES } from "@/lib/public-pages";
import { APP_STORE_ID, APP_STORE_URL, SITE_URL } from "@/lib/site";

import { SOURCE_CODE_URL } from "./brand";
import { LandingPage } from "./LandingPage";

const landingPath = (language: Language) => localizedPath("/", language);

export function landingMetadata(language: Language): Metadata {
  const t = translator(language);
  const title = t`Gym 2.0 – Free Workout Tracker for iPhone & Web`;
  return {
    title,
    description: landingDescription(language),
    alternates: languageAlternates(language, landingPath),
    // The Smart App Banner of Safari on iPhone, it opens the App Store entry of the iOS app (only on this page, not in
    // the web app itself)
    itunes: { appId: APP_STORE_ID },
    openGraph: {
      type: "website",
      url: landingPath(language),
      siteName: "Gym 2.0",
      title,
      description: t`A free, open source workout tracker for iPhone and the web. No ads, no tracking.`,
      locale: OPEN_GRAPH_LOCALES[language],
    },
    twitter: { card: "summary_large_image" },
  };
}

function landingDescription(language: Language): string {
  const t = translator(language);
  return t`A free, open source workout tracker for iPhone and the web: log your sets, see which muscles you trained, get suggested workouts and train with friends. No ads, no tracking.`;
}

/** The app for search engines and AI assistants (https://schema.org/WebApplication), the iOS app as the same software */
function structuredData(language: Language) {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Gym 2.0",
    url: `${SITE_URL}${language === "en" ? "" : landingPath(language)}`,
    description: landingDescription(language),
    inLanguage: language,
    applicationCategory: "HealthApplication",
    operatingSystem: "Web, iOS 17 or later",
    browserRequirements: "Requires JavaScript",
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    image: `${SITE_URL}/icons/icon-512.png`,
    installUrl: APP_STORE_URL,
    sameAs: [APP_STORE_URL, SOURCE_CODE_URL],
    author: { "@type": "Person", name: "Colin Rüegg", url: "https://www.colinrueegg.com" },
  };
}

/** A server component, so it is readable without JavaScript and by crawlers. The sections are in components/landing. */
export function LandingRoute({ language }: { language: Language }) {
  return (
    <>
      <script
        type="application/ld+json"
        // "<" escaped, so no string of the data can close the script tag
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData(language)).replace(/</g, "\\u003c") }}
      />
      <LandingPage language={language} />
    </>
  );
}
