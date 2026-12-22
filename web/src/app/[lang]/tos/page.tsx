import type { Metadata } from "next";

import { termsMetadata, TermsOfUsePage } from "@/components/legal/legal-routes";
import { translatedLanguage, translatedLanguageParams } from "@/lib/public-pages";

// The terms of use in a language besides English, /de/tos (app/tos in English)

type Props = { params: Promise<{ lang: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return translatedLanguageParams();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return termsMetadata(await translatedLanguage(params));
}

export default async function TranslatedTermsPage({ params }: Props) {
  return <TermsOfUsePage language={await translatedLanguage(params)} />;
}
