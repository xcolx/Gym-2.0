"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { pageLanguageOf } from "@/lib/auth/routes";
import { languageDirection } from "@/lib/i18n";

/**
 * `<html>` in the language of the page (/de/exercises: "de"), so the HTML of the server has the right one for crawlers
 * without JavaScript. A client component, since the root layout can't read the path without making every page dynamic.
 * The server doesn't know the app language of the other pages: they are sent as English, then the script of the root
 * layout (languageScript) and the AppShell set it, hence suppressHydrationWarning.
 */
export function Html({ children }: { children: ReactNode }) {
  const language = pageLanguageOf(usePathname()) ?? "en";
  return (
    <html lang={language} dir={languageDirection(language) === "rtl" ? "rtl" : undefined} suppressHydrationWarning>
      {children}
    </html>
  );
}
