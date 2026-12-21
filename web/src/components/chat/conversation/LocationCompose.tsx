"use client";

import { ExternalLink, MapPin } from "lucide-react";

import { useMapsUrl } from "@/components/chat/LocationCard";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Sheet, SheetButton } from "@/components/ui/overlay";
import { formatCoordinates, type Coordinates } from "@/lib/domain/location";
import { t } from "@/lib/i18n";

/**
 * LocationComposeView of ChatView.swift: the user's current position before it's sent. iOS shows it on a map, the web
 * shows the coordinates with a link to check them in a maps app.
 */
export function LocationCompose({
  location,
  onCancel,
  onSend,
}: {
  location: Coordinates;
  onCancel: () => void;
  onSend: () => void;
}) {
  const url = useMapsUrl(location);
  return (
    <Sheet open onClose={onCancel} title={t`Current Position`} leading={<SheetButton onClick={onCancel}>{t`Cancel`}</SheetButton>}>
      <div className="flex flex-col items-center gap-4 px-6 pb-8 pt-10 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-app/15 text-app">
          <MapPin size={32} aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <p className="text-headline font-semibold">{t`Send your current position?`}</p>
          <p className="text-subheadline tabular-nums text-secondary-label">{formatCoordinates(location)}</p>
        </div>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 text-body text-app active:opacity-50"
        >
          {t`Open in Maps`}
          <ExternalLink size={16} aria-hidden />
        </a>
        <PrimaryButton className="mt-4" onClick={onSend}>
          {t`Send Position`}
        </PrimaryButton>
      </div>
    </Sheet>
  );
}
