"use client";

import { CircleAlert } from "lucide-react";

import { LocationCard } from "@/components/chat/LocationCard";
import { Spinner } from "@/components/ui/controls";
import type { Coordinates } from "@/lib/domain/location";
import { t } from "@/lib/i18n";

/**
 * The text or position that couldn't be sent yet, e.g. offline. It's sent again by every sync until the server
 * accepts it.
 */
export function PendingMessage({
  text,
  location,
  isSending,
  onRetry,
}: {
  text?: string;
  location?: Coordinates;
  isSending: boolean;
  onRetry: () => void;
}) {
  return (
    <div className="flex flex-col items-end gap-1 ps-[60px] pt-2.5">
      {location ? (
        <div className="rounded-[18px] bg-app/45 text-app-foreground">
          <LocationCard location={location} isOwn />
        </div>
      ) : (
        <p dir="auto" className="whitespace-pre-wrap break-words rounded-[18px] bg-app/45 px-3 py-2 text-app-foreground [overflow-wrap:anywhere]">
          {text}
        </p>
      )}
      <div className="flex items-center gap-1.5 px-1.5 text-caption1 text-secondary-label">
        {isSending ? (
          <>
            <Spinner size={12} />
            {t`Sending…`}
          </>
        ) : (
          <>
            <CircleAlert size={14} className="shrink-0 fill-[#ff3b30] text-background" aria-hidden />
            {t`Not sent, it's sent when you're online`}
            <button type="button" className="font-semibold text-app active:opacity-50" onClick={onRetry}>
              {t`Retry`}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
