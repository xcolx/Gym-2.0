"use client";

import { BellOff } from "lucide-react";
import { useState } from "react";

import { FormRow, FormSection, SettingsLabel } from "@/components/ui/Form";
import { Spinner, Switch } from "@/components/ui/controls";
import { errorMessage } from "@/lib/api";
import { setChatMuted } from "@/lib/chat/actions";
import type { Chat } from "@/types/models";
import { t } from "@/lib/i18n";

/** The mute toggle of ChatInfoView: no push notifications of the chat's new messages */
export function MuteSection({ chat, onError }: { chat: Chat; onError: (message: string) => void }) {
  const [isChanging, setIsChanging] = useState(false);

  const change = async (muted: boolean) => {
    setIsChanging(true);
    try {
      await setChatMuted(chat.serverId, muted);
    } catch (caught) {
      onError(errorMessage(caught));
    } finally {
      setIsChanging(false);
    }
  };

  return (
    <FormSection footer={t`You won't get notifications of new messages in this chat.`}>
      <FormRow>
        <span className="flex-1">
          <SettingsLabel icon={BellOff} title={t`Mute`} />
        </span>
        {isChanging && <Spinner />}
        <Switch label={t`Mute`} checked={chat.muted ?? false} disabled={isChanging} onChange={(muted) => void change(muted)} />
      </FormRow>
    </FormSection>
  );
}
