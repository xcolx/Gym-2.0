import type { Metadata } from "next";

import { landingMetadata, LandingRoute } from "@/components/landing/landing-route";
import { translatedLanguage, translatedLanguageParams } from "@/lib/public-pages";

// The landing page in a language besides English, /de (app/page.tsx in English). Rendered at build time like the
// English one, any other first segment of a path is 404.

type Props = { params: Promise<{ lang: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return translatedLanguageParams();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return landingMetadata(await translatedLanguage(params));
}

export default async function TranslatedLandingPage({ params }: Props) {
  return <LandingRoute language={await translatedLanguage(params)} />;
}
