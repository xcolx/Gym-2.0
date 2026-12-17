"use client";

import { AccountSections } from "@/components/settings/AccountSection";
import { SETTINGS_BACK } from "@/components/settings/SaveButton";
import { FormPage } from "@/components/ui/Form";
import { useCurrentUser } from "@/lib/repo/hooks";
import { t } from "@/lib/i18n";

/** Port of AccountView (AccountSettingsView.swift) */
export default function AccountPage() {
  const user = useCurrentUser();
  return (
    <FormPage title={t`Account`} inline back={SETTINGS_BACK}>
      {user && <AccountSections user={user} />}
    </FormPage>
  );
}
