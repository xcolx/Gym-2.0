"use client";

import type { LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { inlineSign } from "@/lib/i18n";

const ACTION_W = 96;
/** A finger that moves further swipes the row or scrolls the list */
const TOLERANCE_PX = 8;

/**
 * A row with one trailing action (`.swipeActions` on iOS): swiping the row to the left (to the right in Arabic) reveals
 * the button. A tap on the row or a press anywhere else hides it again. A swipe doesn't tap the row.
 */
export function SwipeAction({
  label,
  icon: Icon,
  disabled = false,
  onSelect,
  children,
}: {
  label: string;
  icon: LucideIcon;
  /** Ignores the finger, e.g. while a long press of it shows a menu */
  disabled?: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  // The offsets are along the line, negative towards its start
  const [offset, setOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number; base: number; horizontal: boolean | null } | null>(null);
  const swiped = useRef(false);
  const isOpen = offset !== 0;
  const inline = inlineSign();

  useEffect(() => {
    if (!isOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOffset(0);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [isOpen]);

  const end = (newOffset: number) => {
    start.current = null;
    setIsDragging(false);
    setOffset(newOffset);
  };

  return (
    <div ref={root} className="relative overflow-hidden">
      {isOpen && (
        <button
          type="button"
          className="absolute inset-y-0 inset-e-0 flex flex-col items-center justify-center gap-1 bg-[#5856d6] px-1 text-center text-caption1 font-medium text-white active:brightness-90"
          style={{ width: Math.max(ACTION_W, -offset) }}
          onClick={() => {
            setOffset(0);
            onSelect();
          }}
        >
          <Icon size={20} aria-hidden />
          {label}
        </button>
      )}
      <div
        className={`relative touch-pan-y bg-cell ${isDragging ? "" : "transition-transform duration-200"}`}
        // No transform while closed, it would make the row a containing block of its own
        style={isOpen ? { transform: `translateX(${offset * inline}px)` } : undefined}
        onPointerDown={(event) => {
          swiped.current = false;
          start.current = event.button === 0 ? { x: event.clientX, y: event.clientY, base: offset, horizontal: null } : null;
        }}
        onPointerMove={(event) => {
          const from = start.current;
          if (!from || disabled) return;
          const dx = (event.clientX - from.x) * inline;
          const dy = event.clientY - from.y;
          if (from.horizontal === null && Math.hypot(dx, dy) > TOLERANCE_PX) {
            from.horizontal = Math.abs(dx) > Math.abs(dy);
            if (from.horizontal) event.currentTarget.setPointerCapture(event.pointerId);
          }
          if (!from.horizontal) return;
          swiped.current = true;
          setIsDragging(true);
          setOffset(Math.min(0, from.base + dx));
        }}
        onPointerUp={() => {
          if (start.current?.horizontal) {
            end(offset < -ACTION_W / 2 ? -ACTION_W : 0);
          } else {
            // a tap on the open row only closes it
            if (isOpen) swiped.current = true;
            end(0);
          }
        }}
        onPointerCancel={() => end(0)}
        onClickCapture={(event) => {
          if (!swiped.current) return;
          swiped.current = false;
          event.stopPropagation();
          event.preventDefault();
        }}
        // A mouse would drag the link of the row
        onDragStart={(event) => event.preventDefault()}
      >
        {children}
      </div>
    </div>
  );
}
