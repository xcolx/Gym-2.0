import type { Language } from "@/lib/i18n";

import { Faq } from "./Faq";
import { Features } from "./Features";
import { FinalCallToAction } from "./FinalCallToAction";
import { Hero } from "./Hero";
import { LandingFooter } from "./LandingFooter";
import { LandingHeader } from "./LandingHeader";
import { PrivacySection } from "./PrivacySection";
import { Showcase } from "./Showcase";

// Server components (apart from the LanguageMenu), so the page is readable without JavaScript and by crawlers. The
// animations of the cards and the start button are in app/globals.css. In the language of its URL (/, /de), the texts with translator(language).

export function LandingPage({ language }: { language: Language }) {
  return (
    <div className="min-h-dvh overflow-x-clip bg-background text-foreground">
      <LandingHeader language={language} />
      <main>
        <Hero language={language} />
        <Features language={language} />
        <Showcase language={language} />
        <PrivacySection language={language} />
        <Faq language={language} />
        <FinalCallToAction language={language} />
      </main>
      <LandingFooter language={language} />
    </div>
  );
}
