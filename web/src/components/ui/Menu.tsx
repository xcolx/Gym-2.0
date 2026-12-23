"use client";

import { Check, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";

const DESTRUCTIVE_TEXT = "text-[#ff3b30] dark:text-[#ff453a]";

export interface MenuItem {
  label: string;
  icon?: LucideIcon;
  destructive?: boolean;
  disabled?: boolean;
  /** The selected option of a picker in the menu, with a check mark */
  checked?: boolean;
  onSelect: () => void;
}

/** The space kept between the menu and the edges of the screen */
const EDGE = 8;

/**
 * Places the menu horizontally once its width is known: its end at the end of the button (the right edges, in Arabic
 * the left ones), moved left or right to stay on the screen, e.g. for a filter chip at the left edge of a phone.
 */
function placeMenu(element: HTMLDivElement | null, anchor: DOMRect) {
  if (!element) return;
  const width = element.offsetWidth;
  const isRtl = getComputedStyle(element).direction === "rtl";
  const maxLeft = window.innerWidth - width - EDGE;
  element.style.left = `${Math.max(EDGE, Math.min(isRtl ? anchor.left : anchor.right - width, maxLeft))}px`;
  element.style.visibility = "";
}

/**
 * `Menu`: a button that opens a popover with the items, below the button (above it near the bottom of the screen).
 * Rendered into the body, so a list with rounded corners doesn't cut it off. A long list scrolls inside the screen.
 */
export function Menu({
  items,
  label,
  children,
  className = "",
}: {
  items: MenuItem[];
  /** The accessibility label of the button */
  label: string;
  children: ReactNode;
  className?: string;
}) {
  const [position, setPosition] = useState<{ anchor: DOMRect; style: CSSProperties } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const open = position !== null;

  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      const target = event.target as Node;
      if (!menu.current?.contains(target) && !button.current?.contains(target)) setPosition(null);
    };
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setPosition(null);
    const dismiss = () => setPosition(null);
    // scrolling the page closes the menu, scrolling a long menu doesn't
    const onScroll = (event: Event) => {
      if (!menu.current?.contains(event.target as Node)) dismiss();
    };
    document.addEventListener("pointerdown", close);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", dismiss);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", dismiss);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  const toggle = () => {
    if (open || !button.current) {
      setPosition(null);
      return;
    }
    const rect = button.current.getBoundingClientRect();
    // hidden until `placeMenu` has measured it
    setPosition({
      anchor: rect,
      style:
        rect.bottom > window.innerHeight * 0.6
          ? {
              visibility: "hidden",
              bottom: window.innerHeight - rect.top + EDGE,
              maxHeight: `calc(${rect.top - 2 * EDGE}px - env(safe-area-inset-top))`,
            }
          : {
              visibility: "hidden",
              top: rect.bottom + EDGE,
              maxHeight: `calc(100dvh - ${rect.bottom + 2 * EDGE}px - env(safe-area-inset-bottom))`,
            },
    });
  };

  return (
    <div className={className}>
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center text-app active:opacity-50"
        onClick={toggle}
      >
        {children}
      </button>
      {open &&
        createPortal(
          <div
            ref={(element) => {
              menu.current = element;
              placeMenu(element, position.anchor);
            }}
            role="menu"
            style={position.style}
            className="fixed z-[160] min-w-[220px] max-w-[calc(100vw-16px)] overflow-y-auto overscroll-contain rounded-[14px] bg-[rgba(250,250,250,0.97)] shadow-[0_8px_40px_rgba(0,0,0,0.2)] backdrop-blur-xl dark:bg-[rgba(44,44,46,0.97)]"
          >
            {items.map(({ label: itemLabel, icon: Icon, destructive, disabled, checked, onSelect }, index) => (
              <button
                key={itemLabel}
                type="button"
                role={checked === undefined ? "menuitem" : "menuitemradio"}
                aria-checked={checked}
                disabled={disabled}
                className={`flex w-full items-center gap-3 px-4 py-3 text-start text-body enabled:hover:bg-field/20 enabled:active:bg-field/40 disabled:opacity-40 ${
                  index > 0 ? "border-t border-separator" : ""
                } ${destructive ? DESTRUCTIVE_TEXT : "text-foreground"}`}
                onClick={() => {
                  setPosition(null);
                  onSelect();
                }}
              >
                {checked !== undefined && (
                  <Check size={17} strokeWidth={2.5} className={`-ms-1 shrink-0 ${checked ? "" : "invisible"}`} aria-hidden />
                )}
                <span className="flex-1">{itemLabel}</span>
                {Icon && <Icon size={19} aria-hidden />}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
}
