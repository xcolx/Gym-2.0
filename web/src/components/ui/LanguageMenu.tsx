"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Check, Globe } from "lucide-react";

import { LANGUAGE_NAMES, LANGUAGES, translator, type Language } from "@/lib/i18n";

/**
 * The language of a public page, in its header: a quiet globe with the languages, which open the page in the picked
 * one. Each name is in its own language, so it is found by those who can't read the page. Looks like `Menu`, but its
 * items are links that are in the HTML of the server while it is closed too, so crawlers find the other languages.
 */
export function LanguageMenu({
  language,
  paths,
}: {
  language: Language;
  /** The path of the page in every language */
  paths: Record<Language, string>;
}) {
  const t = translator(language);
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={container} className="relative">
      <button
        ref={button}
        type="button"
        aria-label={t`Language`}
        aria-expanded={open}
        className="flex size-8 items-center justify-center text-secondary-label transition-colors hover:text-foreground active:opacity-50"
        onClick={() => setOpen(!open)}
      >
        <Globe size={19} aria-hidden />
      </button>
      <ul
        hidden={!open}
        className="absolute inset-e-0 top-full z-[160] mt-2 w-[180px] overflow-hidden rounded-[14px] bg-[rgba(250,250,250,0.97)] shadow-[0_8px_40px_rgba(0,0,0,0.2)] backdrop-blur-xl dark:bg-[rgba(44,44,46,0.97)]"
      >
        {LANGUAGES.map((other, index) => (
          <li key={other} className={index > 0 ? "border-t border-separator" : ""}>
            <Link
              href={paths[other]}
              hrefLang={other}
              lang={other}
              prefetch={false}
              aria-current={other === language ? "page" : undefined}
              className="flex items-center gap-3 px-4 py-3 text-body text-foreground hover:bg-field/20 active:bg-field/40"
              onClick={() => setOpen(false)}
            >
              <Check
                size={17}
                strokeWidth={2.5}
                className={`-ms-1 shrink-0 ${other === language ? "" : "invisible"}`}
                aria-hidden
              />
              {LANGUAGE_NAMES[other]}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
