"use client";

import { Check, Copy, Share } from "lucide-react";
import { useEffect, useState } from "react";

import { FormRow, FormSection } from "@/components/ui/Form";
import { Spinner } from "@/components/ui/controls";
import { Sheet, SheetButton } from "@/components/ui/overlay";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { ProfileIcon } from "@/components/ui/ProfileIcon";
import { shareText } from "@/components/stats/share";
import { DEFAULT_APP_COLOR } from "@/lib/app-color";
import { friendInviteText, friendLink } from "@/lib/domain/friend-link";
import { useCurrentUser } from "@/lib/repo";
import { t } from "@/lib/i18n";

import { QrCodeImage } from "./QrCodeImage";

/**
 * Port of MyQRCodeView.swift: the QR code of the user's friend link to show to others, the link to copy and the
 * share button
 */
export function MyQrCodeSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const user = useCurrentUser();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async (username: string) => {
    try {
      await navigator.clipboard.writeText(friendInviteText(username));
      setCopied(true);
    } catch {
      // e.g. without the permission: nothing is copied
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={t`My QR code`} grouped trailing={<SheetButton bold onClick={onClose}>{t`Done`}</SheetButton>}>
      {user ? (
        // Without scrolling: the QR code is 300 px and only shrinks on screens too short for everything
        <div className="flex h-full flex-col gap-5 px-4 pt-2">
          <div className="flex min-h-0 flex-col items-center gap-4">
            <div className="flex shrink-0 items-center gap-3">
              <ProfileIcon hash={user.profileIconUrl} size={44} color={user.schemeColor} imageHash={user.profileImageUrl} />
              <span className="text-title3 font-semibold">{user.username}</span>
            </div>
            <div className="flex h-[300px] min-h-0 w-full max-w-[300px] justify-center">
              <QrCodeImage
                text={friendLink(user.username)}
                color={user.schemeColor ?? DEFAULT_APP_COLOR}
                label={t`QR code of ${user.username}`}
                className="h-full w-full drop-shadow-[0_4px_12px_rgba(0,0,0,0.12)]"
              />
            </div>
            <p className="shrink-0 text-center text-subheadline text-secondary-label">
              {t`Show this code to others so they can find you.`}
            </p>
          </div>

          <div className="mt-auto flex shrink-0 flex-col gap-5">
            <FormSection header={t`Your link`} footer={t`Send the link to someone who isn't next to you.`}>
              <FormRow>
                <span className="min-w-0 flex-1 truncate select-all text-secondary-label">{friendLink(user.username)}</span>
                <button
                  type="button"
                  className="flex shrink-0 items-center gap-1 font-medium text-app active:opacity-50"
                  onClick={() => void copy(user.username)}
                >
                  {copied ? <Check size={17} aria-hidden /> : <Copy size={17} aria-hidden />}
                  {copied ? t`Copied` : t`Copy link`}
                </button>
              </FormRow>
            </FormSection>

            <PrimaryButton
              className="gap-2"
              onClick={async () => {
                // Without a share sheet (most desktop browsers) the text is copied instead
                if ((await shareText(friendInviteText(user.username))) === "copied") setCopied(true);
              }}
            >
              <Share size={19} strokeWidth={2.25} aria-hidden />
              {t`Share`}
            </PrimaryButton>
          </div>
        </div>
      ) : (
        <div className="flex h-full items-center justify-center">
          <Spinner />
        </div>
      )}
    </Sheet>
  );
}
