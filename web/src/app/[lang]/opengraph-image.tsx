import { PREVIEW_IMAGE_SIZE, previewImage } from "@/components/landing/preview-image";
import { translatedLanguage, translatedLanguageParams } from "@/lib/public-pages";

// The preview image of the pages below /de, see app/opengraph-image.tsx

// The same for every language, it can't depend on the params
export const alt = "Gym 2.0";
export const size = PREVIEW_IMAGE_SIZE;
export const contentType = "image/png";

export function generateStaticParams() {
  return translatedLanguageParams();
}

export default async function Image({ params }: { params: Promise<{ lang: string }> }) {
  return previewImage(await translatedLanguage(params));
}
