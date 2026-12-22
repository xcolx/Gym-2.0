import type { Metadata } from "next";

import { privacyMetadata, PrivacyPolicyPage } from "@/components/legal/legal-routes";
import { translatedLanguage, translatedLanguageParams } from "@/lib/public-pages";

// The privacy policy in a language besides English, /de/privacy (app/privacy in English)

type Props = { params: Promise<{ lang: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return translatedLanguageParams();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return privacyMetadata(await translatedLanguage(params));
}

export default async function TranslatedPrivacyPage({ params }: Props) {
  return <PrivacyPolicyPage language={await translatedLanguage(params)} />;
}
