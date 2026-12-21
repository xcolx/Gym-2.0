"use client";

import { LogoutSection } from "@/components/settings/AccountSection";
import { FormPage } from "@/components/ui/Form";
import {
  AboutSection,
  AccountCard,
  AppearanceSection,
  InstallSection,
  LanguageSection,
  NotificationsSection,
  PrivacySection,
  TrainingCycleSection,
  TrainingSection,
} from "@/components/settings/SettingsSections";
import { useBlockedUsers, useCurrentUser, useUserSettings } from "@/lib/repo/hooks";
import { t } from "@/lib/i18n";

/** Port of SettingsView.swift (without the import of the old iOS data, which only exists on iOS) */
export default function SettingsPage() {
  const settings = useUserSettings();
  const user = useCurrentUser();
  const blockedUsers = useBlockedUsers();

  if (!settings || user === undefined || !blockedUsers) return null;

  return (
    <FormPage title={t`Settings`}>
      {user && <AccountCard user={user} />}
      {/* Can only be changed once the first sync loaded the current user */}
      <fieldset disabled={!settings.isAvailable} className={`contents ${settings.isAvailable ? "" : "[&_section]:opacity-60"}`}>
        <TrainingSection settings={settings} />
        <TrainingCycleSection settings={settings} />
      </fieldset>
      <NotificationsSection settings={settings} />
      <AppearanceSection settings={settings} />
      <LanguageSection settings={settings} />
      <PrivacySection blockedUsersCount={blockedUsers.length} settings={settings} />
      <InstallSection />
      <AboutSection />
      {user && <LogoutSection />}
    </FormPage>
  );
}
