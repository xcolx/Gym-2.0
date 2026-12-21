import { PREVIEW_IMAGE_SIZE, previewImage } from "@/components/landing/preview-image";

export const alt = "Gym 2.0 – Every set logged. Every muscle seen.";
export const size = PREVIEW_IMAGE_SIZE;
export const contentType = "image/png";

export default function Image() {
  return previewImage("en");
}
