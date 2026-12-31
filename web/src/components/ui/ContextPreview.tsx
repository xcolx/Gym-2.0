"use client";

// Port of ios/Gym 2.0/DesignSystem/Components/ContextMenuPreview.swift

import type { LucideIcon } from "lucide-react";
import { useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";

import { Portal, modalRef, useBackToClose, useBodyScrollLock, useEscape } from "./overlay";

/** An action of the menu below the preview */
export interface ContextPreviewAction {
  label: string;
  icon?: LucideIcon;
  /** Called after the preview closed */
  onSelect: () => void;
}

/**
 * The preview of a context menu on iOS: `children` on a blurred background above a menu with `actions`, opened by a long
 * press or a right click (`useLongPressMenu`). A tap on the preview runs the first action, like opening a link from its
 * preview, or `tapAction`, which isn't in the menu; a tap next to it, the back button or Escape closes it. The preview doesn't scroll, a longer one is cut off
 * at the bottom.
 *
 * The finger of the long press is still down when it opens, and its tap only counts as one on the preview if it
 * started there: lifting it doesn't run the action or close the preview right away.
 */
export function ContextPreview({
  open,
  onClose,
  label,
  actions,
  tapAction = actions[0],
  children,
}: {
  open: boolean;
  onClose: () => void;
  /** For screen readers, what is previewed */
  label: string;
  /** The first one is also run by a tap on the preview, unless there's a `tapAction` */
  actions: ContextPreviewAction[];
  /** Run by a tap on the preview instead of the first action of the menu */
  tapAction?: ContextPreviewAction;
  children: ReactNode;
}) {
  useBodyScrollLock(open);
  useBackToClose(open, onClose);
  useEscape(open, onClose);
  /** Whether a press started in the preview since it opened */
  const pressed = useRef(false);
  const preview = useRef<HTMLDivElement>(null);
  const [cutOff, setCutOff] = useState(false);

  // The content may come in later, e.g. from the database
  useLayoutEffect(() => {
    if (!open) {
      pressed.current = false;
      return;
    }
    const element = preview.current;
    if (!element) return;
    const update = () => setCutOff(element.scrollHeight > element.clientHeight + 1);
    update();
    const observer = new ResizeObserver(update);
    for (const child of Array.from(element.children)) observer.observe(child);
    observer.observe(element);
    return () => observer.disconnect();
  }, [open, children]);

  if (!open) return null;

  /** A click from the keyboard (detail 0) or of a press that started in the preview */
  const counts = (event: MouseEvent) => event.detail === 0 || pressed.current;
  const run = (action: ContextPreviewAction | undefined) => {
    onClose();
    action?.onSelect();
  };

  return (
    <Portal>
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="fixed inset-0 z-[150] flex animate-[fade-in_150ms_ease-out] flex-col items-center justify-center bg-black/25 px-4 pb-[calc(16px+env(safe-area-inset-bottom))] pt-[calc(16px+env(safe-area-inset-top))] backdrop-blur-md"
        onPointerDown={() => {
          pressed.current = true;
        }}
        onClick={(event) => {
          if (counts(event)) onClose();
        }}
        onContextMenu={(event) => event.preventDefault()}
      >
        <div className="flex w-full max-w-[540px] flex-col items-start gap-2.5">
          <div
            ref={preview}
            role="button"
            tabIndex={0}
            aria-label={tapAction?.label}
            // Like iOS, the preview is a bit lighter than the page in the dark appearance
            className="relative max-h-[65dvh] w-full cursor-pointer select-none overflow-hidden rounded-[14px] bg-grouped text-start text-foreground shadow-[0_8px_40px_rgba(0,0,0,0.25)] [-webkit-touch-callout:none] dark:[--cell-bg:#2c2c2e] dark:[--grouped-bg:#1c1c1e]"
            onClick={(event) => {
              event.stopPropagation();
              if (counts(event)) run(tapAction);
            }}
            onKeyDown={(event) => {
              if (event.key !== "Enter" && event.key !== " ") return;
              event.preventDefault();
              run(tapAction);
            }}
          >
            {children}
            {cutOff && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-grouped" aria-hidden />
            )}
          </div>
          <div
            role="menu"
            className="min-w-[250px] overflow-hidden rounded-[14px] bg-[rgba(250,250,250,0.97)] shadow-[0_8px_40px_rgba(0,0,0,0.2)] dark:bg-[rgba(44,44,46,0.97)]"
          >
            {actions.map((action, index) => (
              <button
                key={action.label}
                type="button"
                role="menuitem"
                className={`flex w-full items-center gap-3 px-4 py-3 text-start text-body text-foreground hover:bg-field/20 active:bg-field/40 ${
                  index > 0 ? "border-t border-separator" : ""
                }`}
                onClick={(event) => {
                  event.stopPropagation();
                  if (counts(event)) run(action);
                }}
              >
                <span className="flex-1">{action.label}</span>
                {action.icon && <action.icon size={19} aria-hidden />}
              </button>
            ))}
          </div>
        </div>
      </div>
    </Portal>
  );
}
