"use client";

import { Hand, Image as ImageIcon, MapPin, Plus } from "lucide-react";
import { useRef } from "react";

import { Spinner } from "@/components/ui/controls";
import { Menu } from "@/components/ui/Menu";
import { MessageField } from "@/components/chat/messages";
import { t } from "@/lib/i18n";

/**
 * The bar below the messages of ChatView: the + menu (a photo or the current position) and the rounded field with the
 * send button, or why nothing can be sent to the chat (e.g. a blocked or removed friend)
 */
export function ChatComposer({
  blockedReason,
  text,
  onChangeText,
  isPending,
  canSend,
  isSending,
  isSendingPhoto,
  isLocating,
  canSendLocation,
  onSend,
  onPickPhoto,
  onSendLocation,
}: {
  blockedReason: string | null;
  text: string;
  onChangeText: (text: string) => void;
  isPending: boolean;
  canSend: boolean;
  isSending: boolean;
  isSendingPhoto: boolean;
  /** The current position is being determined */
  isLocating: boolean;
  /** False while a position waits to be sent: a chat holds one at a time */
  canSendLocation: boolean;
  onSend: () => void;
  onPickPhoto: (file: File) => void;
  onSendLocation: () => void;
}) {
  const photoInput = useRef<HTMLInputElement>(null);

  if (blockedReason) {
    return (
      <p className="flex shrink-0 items-center justify-center gap-1.5 border-t border-separator/60 bg-bar p-4 text-center text-footnote text-secondary-label backdrop-blur-xl">
        <Hand size={14} className="shrink-0 fill-current" aria-hidden />
        {blockedReason}
      </p>
    );
  }
  return (
    <div className="flex shrink-0 items-end gap-2 border-t border-separator/60 bg-bar px-4 py-2 backdrop-blur-xl">
      {isSendingPhoto || isLocating ? (
        <span
          role="status"
          aria-label={isLocating ? t`Determining your position` : t`Sending photo`}
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-cell"
        >
          <Spinner size={18} />
        </span>
      ) : (
        <Menu
          label={t`Attach`}
          className="shrink-0"
          items={[
            { label: t`Photo`, icon: ImageIcon, onSelect: () => photoInput.current?.click() },
            { label: t`Current Position`, icon: MapPin, disabled: !canSendLocation, onSelect: onSendLocation },
          ]}
        >
          <span className="flex size-9 items-center justify-center rounded-full bg-cell transition-[scale,opacity] active:scale-90 active:opacity-70">
            <Plus size={20} strokeWidth={2.5} aria-hidden />
          </span>
        </Menu>
      )}
      <input
        ref={photoInput}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onPickPhoto(file);
        }}
      />
      <MessageField
        value={text}
        placeholder={t`Message`}
        aria-label={t`Message`}
        // Not while it's being sent: a disabled field loses the focus, which closes the keyboard on every send
        disabled={isPending && !isSending}
        onChange={(event) => onChangeText(event.target.value)}
        canSend={canSend}
        isSending={isSending}
        onSend={onSend}
      />
    </div>
  );
}
