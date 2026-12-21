// Loads the public exercise library on the server, for the pages of /exercises and the sitemap. Directly from the
// backend (BACKEND_URL), not through the /api proxy, which is for browsers.

import { connection } from "next/server";

import { keysToCamelCase } from "@/lib/api/case";
import { backendUrl } from "@/lib/backend-proxy";
import { publicLibraryFromDTO, type PublicLibrary, type PublicLibraryDTO } from "@/lib/domain/public-exercise";
import type { Language } from "@/lib/i18n";

/**
 * How long the library is cached by Next.js before it is loaded again, in seconds. Short, since a page that still has
 * the hashes of replaced images shows none (the old ones are 404), and a new exercise should appear soon.
 */
const REVALIDATE_SECONDS = 5 * 60;

/**
 * The verified exercises and the reference data of GET /v1/public/exercises in the language (English where they
 * aren't translated), cached for 5 minutes per language. Rendered per request (`connection()`), since the backend
 * isn't reachable while `next build` runs. Throws if the backend can't be reached.
 */
export async function loadPublicLibrary(language: Language = "en"): Promise<PublicLibrary> {
  await connection();
  const response = await fetch(`${backendUrl()}/v1/public/exercises?language=${language}`, {
    headers: { Accept: "application/json" },
    next: { revalidate: REVALIDATE_SECONDS },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`GET /v1/public/exercises failed: ${response.status}`);
  return publicLibraryFromDTO(keysToCamelCase(await response.json()) as PublicLibraryDTO);
}
