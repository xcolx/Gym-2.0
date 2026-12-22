import type { ReactNode } from "react";

import type { Language } from "@/lib/i18n";

import { LandingFooter } from "./LandingFooter";
import { LandingHeader } from "./LandingHeader";

/**
 * The header and the footer of the public pages: the landing page, the public exercise library, the legal pages and
 * the licences. `children` has the <main>. The page scrolls as a whole, the footer is at the bottom of a short one.
 */
export function PublicPage({
  language,
  paths,
  exercisesLink,
  background = "bg-background",
  children,
}: {
  language: Language;
  /** The path of the page in every language, for the LanguageMenu. Without it (the English-only pages) there is no menu. */
  paths?: Record<Language, string>;
  /** Whether the header links the exercise library, true by default */
  exercisesLink?: boolean;
  background?: "bg-background" | "bg-grouped";
  children: ReactNode;
}) {
  return (
    <div className={`flex min-h-dvh flex-col overflow-x-clip text-foreground ${background}`}>
      <LandingHeader language={language} paths={paths} exercisesLink={exercisesLink} />
      {children}
      <div className="mt-auto">
        <LandingFooter language={language} />
      </div>
    </div>
  );
}
