"use client";

import { Spinner } from "@/components/ui/controls";
import { FormSection } from "@/components/ui/Form";
import { t } from "@/lib/i18n";

/** The way back from the account, the sync and the blocked users to the settings */
export const SETTINGS_BACK = { href: "/settings", label: t`Settings` } as const;

/** The way back from the username, email and password to the account */
export const ACCOUNT_BACK = { href: "/settings/account", label: t`Account` } as const;

/** The way back from the sync problems to the sync */
export const SYNC_BACK = { href: "/settings/sync", label: t`Sync` } as const;

/** SaveButton of AccountSettingsView.swift: a section with "Save" and a spinner while saving. Submits its form. */
export function SaveButton({ isSaving, disabled, onClick }: { isSaving: boolean; disabled: boolean; onClick?: () => void }) {
  return (
    <FormSection>
      <button
        type={onClick ? "button" : "submit"}
        disabled={disabled}
        onClick={onClick}
        className="block w-full ps-4 text-start active:bg-field/40 disabled:active:bg-transparent"
      >
        <span className={`flex min-h-11 items-center gap-3 py-2.5 pe-4 text-app ${disabled && !isSaving ? "opacity-40" : ""}`}>
          <span className="flex-1">{t`Save`}</span>
          {isSaving && <Spinner />}
        </span>
      </button>
    </FormSection>
  );
}
