"use client";

import { useRouter } from "next/navigation";
import { Globe } from "lucide-react";

import { Menu } from "@/components/ui/Menu";
import { LANGUAGE_NAMES, LANGUAGES, translator, type Language } from "@/lib/i18n";

/**
 * The language of a public page, in its header: a quiet globe with a menu of the languages, which opens the page in
 * the picked one. Each name is in its own language, so it is found by those who can't read the page.
 */
export function LanguageMenu({
  language,
  paths,
  className,
}: {
  language: Language;
  /** The path of the page in every language */
  paths: Record<Language, string>;
  className?: string;
}) {
  const t = translator(language);
  const router = useRouter();
  return (
    <Menu
      label={t`Language`}
      className={className}
      items={LANGUAGES.map((other) => ({
        label: LANGUAGE_NAMES[other],
        checked: other === language,
        onSelect: () => {
          if (other !== language) router.push(paths[other]);
        },
      }))}
    >
      <span className="flex size-8 items-center justify-center text-secondary-label transition-colors hover:text-foreground">
        <Globe size={19} aria-hidden />
      </span>
    </Menu>
  );
}
