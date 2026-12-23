"use client";

import { MapPin } from "lucide-react";

import { formatCoordinates, mapsUrl, type Coordinates } from "@/lib/domain/location";
import { t } from "@/lib/i18n";

/** The link that opens the position in Apple Maps or Google Maps (`mapsUrl`) */
export function useMapsUrl(location: Coordinates): string {
  return mapsUrl(location, typeof navigator === "undefined" ? "" : navigator.userAgent);
}

/**
 * The content of a location message: a pin with the coordinates, which opens the position in a maps app. The iOS app
 * shows a map instead (LocationMessageView.swift); the web has no maps without loading them from another origin.
 */
export function LocationCard({ location, isOwn }: { location: Coordinates; isOwn: boolean }) {
  const url = useMapsUrl(location);
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t`Location ${formatCoordinates(location)}, open in Maps`}
      className="flex items-center gap-2.5 py-2 ps-2 pe-3.5 active:opacity-70"
    >
      <span
        className={`flex size-9 shrink-0 items-center justify-center rounded-full ${
          isOwn ? "bg-app-foreground/20" : "bg-app/15 text-app"
        }`}
      >
        <MapPin size={20} aria-hidden />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="font-semibold">{t`Location`}</span>
        <span className={`text-caption1 tabular-nums ${isOwn ? "opacity-80" : "text-secondary-label"}`}>
          {formatCoordinates(location)}
        </span>
      </span>
    </a>
  );
}
