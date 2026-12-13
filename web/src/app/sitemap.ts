import type { MetadataRoute } from "next";
import { connection } from "next/server";

import { PUBLIC_EXERCISES_ROUTE } from "@/lib/auth/routes";
import { loadPublicLibrary } from "@/lib/public-exercises";
import { INDEXED_ROUTES, SITE_URL } from "@/lib/site";

// Without lastModified, since a date that doesn't change with the content makes search engines ignore it

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Per request and outside the try: `connection()` stops `next build` by throwing, which the catch would swallow
  // and leave a sitemap without the exercises
  await connection();
  const pages: MetadataRoute.Sitemap = INDEXED_ROUTES.map((route) => ({ url: route === "/" ? SITE_URL : `${SITE_URL}${route}` }));
  try {
    const { exercises } = await loadPublicLibrary();
    return [...pages, ...exercises.map((exercise) => ({ url: `${SITE_URL}${PUBLIC_EXERCISES_ROUTE}/${exercise.slug}` }))];
  } catch (error) {
    // The other pages are listed anyway, the exercises again once the backend answers
    console.error("sitemap: the public exercises can't be loaded", error);
    return pages;
  }
}
