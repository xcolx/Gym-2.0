import { localizedPaths } from "@/lib/auth/routes";
import type { Language } from "@/lib/i18n";

import { Faq } from "./Faq";
import { Features } from "./Features";
import { FinalCallToAction } from "./FinalCallToAction";
import { Hero } from "./Hero";
import { PrivacySection } from "./PrivacySection";
import { PublicPage } from "./PublicPage";
import { Showcase } from "./Showcase";

// Server components (apart from the LanguageMenu), so the page is readable without JavaScript and by crawlers. The
// animations of the cards and the start button are in app/globals.css. In the language of its URL (/, /de), the texts with translator(language).

export function LandingPage({ language }: { language: Language }) {
  return (
    <PublicPage language={language} paths={localizedPaths(() => "/")}>
      <main>
        <Hero language={language} />
        <Features language={language} />
        <Showcase language={language} />
        <PrivacySection language={language} />
        <Faq language={language} />
        <FinalCallToAction language={language} />
      </main>
    </PublicPage>
  );
}
