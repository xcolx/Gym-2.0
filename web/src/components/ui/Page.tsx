"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";

import { goBack } from "@/lib/navigation";

/** Centered content column: full width on phones, capped on laptops. */
export function Page({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <main className={`screen mx-auto flex w-full max-w-3xl flex-col md:px-6 ${className}`}>{children}</main>;
}

/**
 * NavigationStack bar + `.navigationTitle`, large or inline. The back link pops the screen when the parent is the
 * previous history entry and opens the parent in its place otherwise (`goBack`). `leading` and `trailing` are the
 * toolbar items. With an inline title a long back label (e.g. the name of a chat) is shortened, so it never covers it.
 * `principal` takes the place of an inline title (`ToolbarItem(placement: .principal)`), e.g. a button with the image
 * and name of a chat. `onBack` takes the place of the navigation of the back link, e.g. to ask before input is lost.
 */
export function PageHeader({
  title,
  back,
  leading,
  trailing,
  principal,
  inline = false,
  wideTrailing = false,
  onBack,
}: {
  title: string;
  back?: { href: string; label: string };
  /** Called instead of going back, e.g. to ask first */
  onBack?: () => void;
  leading?: ReactNode;
  trailing?: ReactNode;
  principal?: ReactNode;
  /** `.navigationBarTitleDisplayMode(.inline)` */
  inline?: boolean;
  /** Leaves more room for `trailing` beside a long inline title, which is off the center on a phone then, like on iOS */
  wideTrailing?: boolean;
}) {
  const router = useRouter();
  return (
    <header className="shrink-0 pt-[env(safe-area-inset-top)] md:pt-4">
      <div className="relative flex h-11 items-center justify-between gap-2 px-2">
        <div className="z-10 flex min-w-0 items-center gap-4 text-app">
          {back && (
            <Link
              href={back.href}
              className="flex min-w-0 items-center text-body text-app active:opacity-50"
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
                event.preventDefault();
                if (onBack) onBack();
                else goBack(router, back.href);
              }}
            >
              <ChevronLeft size={30} strokeWidth={2.25} className="-mr-0.5 shrink-0" aria-hidden />
              <span className={`truncate ${inline ? "max-w-[72px]" : ""}`}>{back.label}</span>
            </Link>
          )}
          {leading && <div className={`flex items-center gap-4 ${back ? "" : "pl-1"}`}>{leading}</div>}
        </div>
        {inline && principal && (
          <div className="absolute inset-x-[104px] flex justify-center">
            <h1 className="sr-only">{title}</h1>
            {principal}
          </div>
        )}
        {inline && !principal && (
          <h1
            className={`pointer-events-none absolute truncate text-center text-headline font-semibold ${
              wideTrailing ? "left-[112px] right-[144px] sm:left-[144px]" : "inset-x-[104px]"
            }`}
          >
            {title}
          </h1>
        )}
        <div className="z-10 flex items-center gap-4 pr-2 text-app">{trailing}</div>
      </div>
      {!inline && <h1 className="px-4 pb-2 pt-0.5 text-large-title font-bold tracking-tight">{title}</h1>}
    </header>
  );
}
