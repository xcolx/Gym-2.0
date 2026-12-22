import type { MetadataRoute } from "next";
import { connection } from "next/server";

import { localizedPath, PUBLIC_EXERCISES_ROUTE } from "@/lib/auth/routes";
import { LANGUAGES, type Language } from "@/lib/i18n";
import { loadPublicLibrary } from "@/lib/public-exercises";
import { INDEXED_ROUTES, SITE_URL } from "@/lib/site";

// Without lastModified, since a date that doesn't change with the content makes search engines ignore it. Every page is
// listed in every language, each with the URLs of the others (hreflang).

const url = (path: string) => (path === "/" ? SITE_URL : `${SITE_URL}${path}`);

/** The page in every language, each entry with the others as alternates */
function inEveryLanguage(pathOf: (language: Language) => string | undefined): MetadataRoute.Sitemap {
  const paths = LANGUAGES.flatMap((language) => {
    const path = pathOf(language);
    return path === undefined ? [] : [[language, url(path)] as const];
  });
  const languages = Object.fromEntries(paths);
  return paths.map(([, address]) => ({ url: address, alternates: { languages } }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Per request and outside the try: `connection()` stops `next build` by throwing, which the catch would swallow
  // and leave a sitemap without the exercises
  await connection();
  const pages: MetadataRoute.Sitemap = INDEXED_ROUTES.flatMap((route) =>
    inEveryLanguage((language) => localizedPath(route, language)),
  );
  try {
    const libraries = await Promise.all(LANGUAGES.map((language) => loadPublicLibrary(language)));
    const slugs = (index: number) => new Map(libraries[index].exercises.map((exercise) => [exercise.serverId, exercise.slug]));
    const slugsByLanguage = LANGUAGES.map((_, index) => slugs(index));
    const exercises = libraries[0].exercises.flatMap((exercise) =>
      inEveryLanguage((language) => {
        const slug = slugsByLanguage[LANGUAGES.indexOf(language)].get(exercise.serverId);
        return slug === undefined ? undefined : localizedPath(`${PUBLIC_EXERCISES_ROUTE}/${slug}`, language);
      }),
    );
    return [...pages, ...exercises];
  } catch (error) {
    // The other pages are listed anyway, the exercises again once the backend answers
    console.error("sitemap: the public exercises can't be loaded", error);
    return pages;
  }
}
