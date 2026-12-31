"use client";

import { useRef, type PointerEvent } from "react";

const LONG_PRESS_MS = 500;
/** A finger that moves further scrolls the list instead */
const LONG_PRESS_TOLERANCE_PX = 10;

/**
 * Opens a menu with a long press or the context menu event. Android's Chrome fires `contextmenu` on a long press,
 * Safari on iOS doesn't, so touches also get a timer; the menu opens once per press. A tap right after the long
 * press (e.g. on the photo of a message) is ignored.
 */
export function useLongPressMenu(open: () => void) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const opened = useRef(false);

  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    start.current = null;
  };
  const openOnce = () => {
    if (opened.current) return;
    opened.current = true;
    cancel();
    open();
  };

  return {
    onPointerDown: (event: PointerEvent) => {
      opened.current = false;
      cancel();
      if (event.pointerType === "mouse") return;
      start.current = { x: event.clientX, y: event.clientY };
      timer.current = setTimeout(openOnce, LONG_PRESS_MS);
    },
    onPointerMove: (event: PointerEvent) => {
      if (!start.current) return;
      if (Math.hypot(event.clientX - start.current.x, event.clientY - start.current.y) > LONG_PRESS_TOLERANCE_PX) cancel();
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onContextMenu: (event: React.MouseEvent) => {
      event.preventDefault();
      openOnce();
    },
    onClickCapture: (event: React.MouseEvent) => {
      // Enter on a link or button (detail 0) isn't the tap of the long press
      if (!opened.current || event.detail === 0) return;
      event.preventDefault();
      event.stopPropagation();
    },
  };
}
