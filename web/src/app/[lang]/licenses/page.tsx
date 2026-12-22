import type { Metadata } from "next";

import { licensesMetadata } from "@/components/legal/legal-routes";
import { ThirdPartyLicenses } from "@/components/legal/ThirdPartyLicenses";
import { translatedLanguage, translatedLanguageParams } from "@/lib/public-pages";

// The licences of the open source packages in a language besides English, /de/licenses (app/licenses in English)

type Props = { params: Promise<{ lang: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return translatedLanguageParams();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return licensesMetadata(await translatedLanguage(params));
}

export default async function TranslatedLicensesPage({ params }: Props) {
  return <ThirdPartyLicenses language={await translatedLanguage(params)} />;
}
