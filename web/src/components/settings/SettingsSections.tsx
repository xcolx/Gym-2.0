"use client";

import {
  ArrowUpRight,
  Bell,
  BookA,
  CalendarSync,
  ChevronRight,
  ChartNoAxesColumn,
  ChevronsUpDown,
  CircleDot,
  Code,
  Contrast,
  Download,
  Dumbbell,
  FileText,
  GalleryVerticalEnd,
  Hand,
  Languages,
  Mail,
  MessageCircle,
  MessageCircleQuestionMark,
  Palette,
  PersonStanding,
  RefreshCw,
  Ruler,
  ScrollText,
  ShieldCheck,
  Timer,
  UserPlus,
  UsersRound,
  Weight,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";

import { Alert, MessageAlert } from "@/components/ui/Alert";
import { AppColorSegmentedPicker } from "@/components/ui/AppColorSegmentedPicker";
import { FormRow, FormSection, LinkRow, PressableRow, SettingsLabel } from "@/components/ui/Form";
import { Menu } from "@/components/ui/Menu";
import { ProfileIcon } from "@/components/ui/ProfileIcon";
import { Spinner, Stepper, Switch } from "@/components/ui/controls";
import { errorMessage } from "@/lib/api";
import { formatNumber, kilogramsFromEnteredWeight, weightFromKilograms, weightSymbol } from "@/lib/domain/units";
import { LICENSES_ROUTE, localizedPath, PRIVACY_ROUTE, TERMS_ROUTE } from "@/lib/auth/routes";
import { useSession } from "@/lib/auth/session";
import { syncStatusLabel } from "@/lib/domain/sync-status";
import { DEFAULT_TRAINING_CYCLE_DAYS, MAX_TRAINING_CYCLE_DAYS, MIN_TRAINING_CYCLE_DAYS } from "@/lib/domain/workout";
import { ASKS_TO_POST_KEY } from "@/lib/domain/post";
import { promptInstall, useInstallPrompt } from "@/lib/pwa/install-prompt";
import { disablePush, enablePush, loadPushState, usePushState, type PushState } from "@/lib/pwa/push";
import {
  setAutoPost,
  setBodyweight,
  setDataLanguage,
  setDistanceUnit,
  setNotifyFriendRequests,
  setNotifyFriendWorkouts,
  setNotifyMessages,
  setNotifyWorkoutReminders,
  setSchemeColor,
  setShareStats,
  setShareWorkouts,
  setTrainingCycleDays,
  setWeightUnit,
} from "@/lib/repo/user";
import { useCurrentPlateSet, useUnpushedChangeCount, type UserSettingsValues } from "@/lib/repo/hooks";
import { DEFAULT_PLATE_SET_NAME } from "@/lib/domain/plate-calculator";
import { APP_THEMES } from "@/lib/theme";
import { sync, useSyncProblems, useSyncState } from "@/lib/sync";
import { useAppTheme } from "@/lib/use-app-theme";
import { useLocalStorage } from "@/lib/use-local-storage";
import { useOnline } from "@/lib/use-online";
import { UnitSystem, type ShareStats, type User } from "@/types/models";
import { appLanguage, type Language, LANGUAGE_NAMES, LANGUAGES, setLanguage, storedLanguage, t } from "@/lib/i18n";
import { withLatinDigits } from "@/lib/domain/format";

export const ACCOUNT_ROUTE = "/settings/account";
export const SYNC_ROUTE = "/settings/sync";
export const PLATE_SETS_ROUTE = "/settings/plate-sets";
const BLOCKED_USERS_ROUTE = "/settings/blocked-users";

// MARK: - Account

/** AccountProfileLink of AccountSettingsView.swift: the card at the top with the profile image, which opens the account */
export function AccountCard({ user }: { user: User }) {
  return (
    <FormSection>
      <Link href={ACCOUNT_ROUTE} className="flex items-center gap-3.5 px-4 py-3 hover:bg-field/15 active:bg-field/40">
        {/* Not a button of its own: the whole card opens the account */}
        <span className="pointer-events-none">
          <ProfileIcon hash={user.profileIconUrl} size={60} color={user.schemeColor} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-title3 font-semibold">{user.username}</span>
          <span className="text-subheadline text-secondary-label">{t`Account, password and data`}</span>
        </span>
        <ChevronRight size={18} strokeWidth={2.5} className="rtl:-scale-x-100 -me-1 shrink-0 text-tab-inactive/70" aria-hidden />
      </Link>
    </FormSection>
  );
}

// MARK: - Training

/** The training section of SettingsView.swift: the bodyweight and the units */
export function TrainingSection({ settings }: { settings: UserSettingsValues }) {
  return (
    <FormSection
      header={t`Training`}
      footer={t`Your bodyweight is used as the weight of bodyweight exercises. The barbell is the bar and the plates the plate calculator loads.`}
    >
      <BodyweightRow settings={settings} />
      <UnitRow
        title={t`Weight`}
        icon={Weight}
        metric="kg"
        imperial="lbs"
        value={settings.weightUnit}
        onChange={(unit) => void setWeightUnit(unit)}
      />
      <PlateSetRow />
      <UnitRow
        title={t`Distance`}
        icon={Ruler}
        metric="m"
        imperial="ft"
        value={settings.distanceUnit}
        onChange={(unit) => void setDistanceUnit(unit)}
      />
    </FormSection>
  );
}

/** PlateSetLink of PlateSetsView.swift: the bar and plates of the plate calculator */
function PlateSetRow() {
  const plateSet = useCurrentPlateSet();
  return (
    <LinkRow
      href={PLATE_SETS_ROUTE}
      label={<SettingsLabel icon={CircleDot} title={t`Barbell`} />}
      value={plateSet === undefined ? "" : (plateSet?.name ?? DEFAULT_PLATE_SET_NAME)}
    />
  );
}

/**
 * trainingCycleSection of SettingsView.swift: the days in which the user trains every muscle once, which Home shows.
 * Below the training section, with the explanation as its footer.
 */
export function TrainingCycleSection({ settings }: { settings: UserSettingsValues }) {
  return (
    <FormSection footer={TRAINING_CYCLE_FOOTER}>
      <TrainingCycleRow days={settings.trainingCycleDays} />
    </FormSection>
  );
}

/** The stepper of the training cycle, also on the last page of the tutorial (Onboarding.tsx) */
export function TrainingCycleRow({ days }: { days: number }) {
  return (
    <FormRow className="py-1.5">
      {/* The days go below the title if they don't fit next to it, e.g. in German on a small phone */}
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3">
        <SettingsLabel icon={CalendarSync} title={t`Training cycle`} />
        <span className="ms-auto whitespace-nowrap text-secondary-label tabular-nums" aria-live="polite">
          {t`${days} days`}
        </span>
      </span>
      <Stepper
        label={t`Training cycle`}
        value={days}
        min={MIN_TRAINING_CYCLE_DAYS}
        max={MAX_TRAINING_CYCLE_DAYS}
        onChange={(next) => void setTrainingCycleDays(next)}
      />
    </FormRow>
  );
}

const TRAINING_CYCLE_FOOTER =
  t`The days in which you train all your muscles once. Home shows the muscles you trained in this time, so the body fills up again with every workout of your cycle. The default is ${DEFAULT_TRAINING_CYCLE_DAYS} days.`;

/** BodyweightRow of SettingsView.swift: in the unit of the user, saved while typing if valid */
function BodyweightRow({ settings }: { settings: UserSettingsValues }) {
  const unit = settings.weightUnit;
  // What the user typed, null while not editing: the stored value is shown then (also after a pull)
  const [draft, setDraft] = useState<string | null>(null);
  const stored = settings.bodyweight === null ? "" : formatNumber(weightFromKilograms(settings.bodyweight, unit), 1);
  const text = draft ?? stored;

  // The server takes 0 < kg < 1000
  const value = Number(text.replace(",", "."));
  const kilograms = kilogramsFromEnteredWeight(value, unit);
  const isValid = text === "" || (/\d/.test(text) && Number.isFinite(value) && kilograms > 0 && kilograms < 1000);

  const change = (entered: string) => {
    const next = withLatinDigits(entered);
    const normalized = next.replace(",", ".");
    if (!/^\d*\.?\d*$/.test(normalized)) return;
    setDraft(next);
    const nextKilograms = kilogramsFromEnteredWeight(Number(normalized), unit);
    if (normalized !== "" && normalized !== "." && nextKilograms > 0 && nextKilograms < 1000) void setBodyweight(nextKilograms);
  };

  return (
    <FormRow className="flex-col items-stretch gap-1" rowClassName="focus-ring-within rounded-[20px]">
      <span className="flex items-center gap-3">
        <label htmlFor="bodyweight" className="flex-1">
          <SettingsLabel icon={PersonStanding} title={t`Bodyweight`} />
        </label>
        <input
          id="bodyweight"
          aria-label={t`Bodyweight in ${weightSymbol(unit)}`}
          value={text}
          placeholder="–"
          onChange={(event) => change(event.target.value)}
          onBlur={() => setDraft(null)}
          inputMode="decimal"
          className={`w-20 bg-transparent text-end outline-none placeholder:text-[var(--placeholder)] ${isValid ? "" : "text-[#ff3b30]"}`}
        />
        <span className="text-secondary-label">{weightSymbol(unit)}</span>
      </span>
      {!isValid && (
        <span className="text-footnote text-[#ff3b30]">
          {t`Enter a weight between 0 and ${formatNumber(weightFromKilograms(1000, unit), 0)} ${weightSymbol(unit)}.`}
        </span>
      )}
    </FormRow>
  );
}

/** A unit in the app color picker, also on the last page of the tutorial (Onboarding.tsx) */
export function UnitRow({
  title,
  icon,
  metric,
  imperial,
  value,
  onChange,
}: {
  title: string;
  icon: LucideIcon;
  metric: string;
  imperial: string;
  value: UnitSystem;
  onChange: (unit: UnitSystem) => void;
}) {
  return (
    <FormRow className="py-1.5">
      <span className="flex-1">
        <SettingsLabel icon={icon} title={title} />
      </span>
      <AppColorSegmentedPicker
        label={title}
        options={[UnitSystem.metric, UnitSystem.imperial]}
        selection={value}
        title={(unit) => (unit === UnitSystem.metric ? metric : imperial)}
        onChange={onChange}
        className="w-[120px]"
      />
    </FormRow>
  );
}

// MARK: - Appearance

/** A choice of colors that work as the app color (AppColorSwatches of SettingsView.swift) */
const APP_COLOR_PRESETS = ["#FF0000", "#FF9500", "#FFCC00", "#34C759", "#00C7BE", "#007AFF", "#5856D6", "#AF52DE", "#FF2D55"];

/**
 * The appearance section of SettingsView.swift: the app color, which can only be changed once the first sync loaded
 * the current user, and the theme, which is only stored on this device and can always be changed
 */
export function AppearanceSection({ settings }: { settings: UserSettingsValues }) {
  const [theme, setTheme] = useAppTheme();
  return (
    <FormSection header={t`Appearance`}>
      <fieldset disabled={!settings.isAvailable} className={`min-w-0 ${settings.isAvailable ? "" : "opacity-40"}`}>
        <FormRow className="flex-col items-stretch gap-3 py-3.5">
          <SettingsLabel icon={Palette} title={t`App color`} />
          <AppColorSwatches color={settings.schemeColor} />
        </FormRow>
      </fieldset>
      <FormRow className="py-1.5">
        <span className="flex-1">
          <SettingsLabel icon={Contrast} title={t`Theme`} />
        </span>
        <AppColorSegmentedPicker
          label={t`Theme`}
          options={APP_THEMES.map((option) => option.value)}
          selection={theme}
          title={(value) => APP_THEMES.find((option) => option.value === value)?.title ?? value}
          onChange={setTheme}
          className="w-[190px]"
        />
      </FormRow>
    </FormSection>
  );
}

// MARK: - Language

/**
 * The language section of SettingsView.swift: the language of the app, stored on this device, and the language of the
 * exercise catalog, stored on the server like the other settings
 */
export function LanguageSection({ settings }: { settings: UserSettingsValues }) {
  return (
    <FormSection
      header={t`Language`}
      footer={t`The app language is the language of the app, its notifications and emails. The exercise language is the language of the names and descriptions of the exercises, muscles and equipment, e.g. English if you know them from the gym in English.`}
    >
      <AppLanguageRow />
      <fieldset disabled={!settings.isAvailable} className={`min-w-0 ${settings.isAvailable ? "" : "opacity-40"}`}>
        <DataLanguageRow language={settings.dataLanguage} />
      </fieldset>
    </FormSection>
  );
}

/**
 * AppLanguagePicker of SettingsView.swift. Stored on this device, picking one reloads the page in it (lib/i18n), after
 * `onChange`. Also in the tutorial (Onboarding.tsx).
 */
export function AppLanguageRow({ onChange }: { onChange?: () => void }) {
  const stored = storedLanguage();
  const current = stored ? LANGUAGE_NAMES[stored] : t`System`;
  const options: { label: string; language: Language | null }[] = [
    { label: t`System`, language: null },
    ...LANGUAGES.map((language) => ({ label: LANGUAGE_NAMES[language], language })),
  ];
  return (
    <FormRow className="py-1.5">
      <span className="flex-1">
        <SettingsLabel icon={Languages} title={t`App language`} />
      </span>
      <Menu
        label={t`App language, ${current}`}
        items={options.map(({ label, language }) => ({
          label,
          checked: language === stored,
          onSelect: () => {
            if (language === stored) return;
            onChange?.();
            setLanguage(language);
          },
        }))}
      >
        <span className="flex items-center gap-1 py-1.5 text-secondary-label">
          {current}
          <ChevronsUpDown size={14} aria-hidden />
        </span>
      </Menu>
    </FormRow>
  );
}

/**
 * DataLanguagePicker of SettingsView.swift. A change is pushed by the sync, which then loads the exercises, muscles and
 * equipment again in it: started right away, so they don't stay in the old language until the next pull. Also in the
 * tutorial (Onboarding.tsx).
 */
export function DataLanguageRow({ language }: { language: string }) {
  const current = LANGUAGE_NAMES[language as Language] ?? language;
  return (
    <FormRow className="py-1.5">
      <span className="flex-1">
        <SettingsLabel icon={BookA} title={t`Exercise language`} />
      </span>
      <Menu
        label={t`Exercise language, ${current}`}
        items={LANGUAGES.map((option) => ({
          label: LANGUAGE_NAMES[option],
          checked: option === language,
          onSelect: () => {
            if (option !== language) void setDataLanguage(option).then(() => sync());
          },
        }))}
      >
        <span className="flex items-center gap-1 py-1.5 text-secondary-label">
          {current}
          <ChevronsUpDown size={14} aria-hidden />
        </span>
      </Menu>
    </FormRow>
  );
}

/**
 * The presets and the color picker of the browser for any other color, with a ring around the chosen one. Also on the
 * last page of the tutorial (Onboarding.tsx).
 */
export function AppColorSwatches({ color }: { color: string }) {
  const selected = color.toUpperCase();
  const isCustom = !APP_COLOR_PRESETS.includes(selected);
  const ring = "ring-2 ring-foreground/80 ring-inset";
  return (
    <div role="radiogroup" aria-label={t`App color`} className="flex justify-between">
      {APP_COLOR_PRESETS.map((hex) => (
        <button
          key={hex}
          type="button"
          role="radio"
          aria-checked={hex === selected}
          aria-label={hex}
          onClick={() => void setSchemeColor(hex)}
          className={`flex size-8 items-center justify-center rounded-full transition-transform hover:scale-110 ${hex === selected ? ring : ""}`}
        >
          <span className="size-[26px] rounded-full" style={{ backgroundColor: hex }} />
        </button>
      ))}
      {/* Any other color, with a ring like the selected presets while one is chosen */}
      <label
        className={`relative flex size-8 cursor-pointer items-center justify-center rounded-full transition-transform hover:scale-110 ${isCustom ? ring : ""}`}
        title={t`Other color`}
      >
        <span
          className="size-[26px] rounded-full p-[3px]"
          style={{ background: "conic-gradient(red, yellow, lime, cyan, blue, magenta, red)" }}
        >
          <span className="block size-full rounded-full border-2 border-cell" style={{ background: isCustom ? color : "var(--cell-bg)" }} />
        </span>
        <input
          type="color"
          aria-label={t`Other color`}
          value={color.toLowerCase()}
          onChange={(event) => void setSchemeColor(event.target.value)}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
      </label>
    </div>
  );
}

// MARK: - Privacy and data

/**
 * The privacy section of SettingsView.swift: the blocked users, whether the friends are told when the user works out,
 * who can see the user's stats and the state of the sync
 */
export function PrivacySection({
  blockedUsersCount,
  settings,
}: {
  blockedUsersCount: number;
  settings: UserSettingsValues;
}) {
  const disabled = !settings.isAvailable;
  const [asksToPost, setAsksToPost] = useLocalStorage(ASKS_TO_POST_KEY, "true");
  return (
    <FormSection
      header={t`Privacy and data`}
      footer={t`Your friends get a notification once you've been training for 5 minutes, unless they turned it off. Your stats are the totals of your workouts and how they grew, without the workouts themselves. Only your friends see the workouts you post, with their muscles, notes and exercises.`}
    >
      {disabled ? (
        <FormRow className="opacity-40">
          <span className="flex-1">
            <SettingsLabel icon={Hand} title={t`Blocked users`} />
          </span>
          <span className="text-secondary-label">{blockedUsersCount}</span>
        </FormRow>
      ) : (
        <LinkRow
          href={BLOCKED_USERS_ROUTE}
          label={<SettingsLabel icon={Hand} title={t`Blocked users`} />}
          value={String(blockedUsersCount)}
        />
      )}
      <PreferenceRow
        icon={UsersRound}
        title={t`Tell friends when I work out`}
        checked={settings.shareWorkouts}
        disabled={disabled}
        onChange={setShareWorkouts}
      />
      <ShareStatsRow shareStats={settings.shareStats} disabled={disabled} />
      <PreferenceRow
        icon={GalleryVerticalEnd}
        title={t`Post workouts automatically`}
        checked={settings.autoPost}
        disabled={disabled}
        onChange={setAutoPost}
      />
      {/* Only stored on the device, "Never" turns it off */}
      {!settings.autoPost && (
        <PreferenceRow
          icon={MessageCircleQuestionMark}
          title={t`Ask to post after a workout`}
          checked={asksToPost === "true"}
          disabled={disabled}
          onChange={async (on) => setAsksToPost(String(on))}
        />
      )}
      <LinkRow href={SYNC_ROUTE} label={<SettingsLabel icon={RefreshCw} title={t`Sync`} />} value={<SyncStatusText withProblems />} />
    </FormSection>
  );
}

const SHARE_STATS_TITLES: Record<ShareStats, string> = {
  no_one: t`No one`,
  friends: t`Friends`,
  everyone: t`Everyone`,
};

/** Who can see the totals of the user's workouts in their profile */
function ShareStatsRow({ shareStats, disabled }: { shareStats: ShareStats; disabled: boolean }) {
  const current = SHARE_STATS_TITLES[shareStats];
  return (
    <fieldset disabled={disabled} className="min-w-0 disabled:opacity-40">
      <FormRow className="py-1.5">
        <span className="min-w-0 flex-1">
          <SettingsLabel icon={ChartNoAxesColumn} title={t`Who can see your stats`} />
        </span>
        <Menu
          label={t`Who can see your stats, ${current}`}
          items={(Object.keys(SHARE_STATS_TITLES) as ShareStats[]).map((option) => ({
            label: SHARE_STATS_TITLES[option],
            checked: option === shareStats,
            onSelect: () => void setShareStats(option),
          }))}
        >
          <span className="flex items-center gap-1 py-1.5 text-secondary-label">
            {current}
            <ChevronsUpDown size={14} aria-hidden />
          </span>
        </Menu>
      </FormRow>
    </fieldset>
  );
}

/**
 * The state of the sync (see `syncStatusLabel`), the failure and (`withProblems`) the number of problems in red.
 * `countsChanges`: "3 not uploaded" instead of "Up to date" while changes aren't on the server (false where a row
 * shows the number already).
 */
export function SyncStatusText({ withProblems = false, countsChanges = true }: { withProblems?: boolean; countsChanges?: boolean }) {
  const { state } = useSyncState();
  const problems = useSyncProblems();
  const online = useOnline();
  const session = useSession();
  const unpushedChanges = useUnpushedChangeCount();
  if (withProblems && problems.length > 0) {
    return <span className="text-[#ff3b30]">{t`${problems.length} problems`}</span>;
  }
  const label = syncStatusLabel({
    state,
    online,
    sessionConfirmed: session.status === "signedIn",
    unpushedChanges: countsChanges ? unpushedChanges : 0,
  });
  return label.isError ? <span className="text-[#ff3b30]">{label.text}</span> : <>{label.text}</>;
}

// MARK: - Notifications

const NOTIFICATIONS_FOOTER =
  t`Friend requests include accepted ones, chat messages the groups you're added to. You can also mute a single chat in its info. Friends working out: when a friend has been training for 5 minutes and you haven't started a workout that day, at most 3 a day. Workout reminders: when your workout hasn't changed for 20 minutes, in case you forgot to end it.`;

function notificationsFooter(state: PushState): string {
  switch (state) {
    case "unsupported":
      return t`This browser can't show notifications. On an iPhone, add Gym 2.0 to your home screen and open it from there.`;
    case "denied":
      return t`Notifications are blocked for this site. Allow them in the settings of your browser.`;
    default:
      return NOTIFICATIONS_FOOTER;
  }
}

/** A switch of a setting stored on the current user, which can only be changed once the first sync loaded it */
function PreferenceRow({
  icon,
  title,
  checked,
  disabled,
  onChange,
}: {
  icon: LucideIcon;
  title: string;
  checked: boolean;
  disabled: boolean;
  onChange: (on: boolean) => Promise<void>;
}) {
  return (
    <FormRow className={disabled ? "opacity-40" : undefined}>
      <span className="min-w-0 flex-1">
        <SettingsLabel icon={icon} title={title} />
      </span>
      <Switch label={title} checked={checked} disabled={disabled} onChange={(on) => void onChange(on)} />
    </FormRow>
  );
}

/**
 * notificationsSection of SettingsView.swift. The iOS app opens its notification settings in the Settings app, the web
 * app can subscribe and unsubscribe itself, so it's a switch. A blocked permission can only be changed in the browser.
 * Below it, which notifications the user gets, on all devices.
 */
export function NotificationsSection({ settings }: { settings: UserSettingsValues }) {
  const state = usePushState();
  const [isChanging, setIsChanging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void loadPushState();
  }, []);

  const change = async (on: boolean) => {
    setIsChanging(true);
    try {
      await (on ? enablePush() : disablePush());
    } catch (caught) {
      setError(errorMessage(caught));
      await loadPushState();
    } finally {
      setIsChanging(false);
    }
  };

  return (
    <FormSection footer={notificationsFooter(state)}>
      <FormRow>
        <span className="min-w-0 flex-1">
          <SettingsLabel icon={Bell} title={t`Notifications`} />
        </span>
        {isChanging && <Spinner />}
        <Switch
          label={t`Notifications`}
          checked={state === "on"}
          disabled={isChanging || (state !== "on" && state !== "off")}
          onChange={(on) => void change(on)}
        />
      </FormRow>
      <PreferenceRow
        icon={UserPlus}
        title={t`Friend requests`}
        checked={settings.notifyFriendRequests}
        disabled={!settings.isAvailable}
        onChange={setNotifyFriendRequests}
      />
      <PreferenceRow
        icon={MessageCircle}
        title={t`Chat messages`}
        checked={settings.notifyMessages}
        disabled={!settings.isAvailable}
        onChange={setNotifyMessages}
      />
      <PreferenceRow
        icon={Dumbbell}
        title={t`Friends working out`}
        checked={settings.notifyFriendWorkouts}
        disabled={!settings.isAvailable}
        onChange={setNotifyFriendWorkouts}
      />
      <PreferenceRow
        icon={Timer}
        title={t`Workout reminders`}
        checked={settings.notifyWorkoutReminders}
        disabled={!settings.isAvailable}
        onChange={setNotifyWorkoutReminders}
      />
      <MessageAlert title={t`Something went wrong`} message={error} onClose={() => setError(null)} />
    </FormSection>
  );
}

// MARK: - Install (web only)

/** Android: installs the web app on the home screen, while the browser offers it */
export function InstallSection() {
  const { canInstall } = useInstallPrompt();
  if (!canInstall) return null;
  return (
    <FormSection footer={t`Adds Gym 2.0 to your home screen. It opens like an app and works offline.`}>
      <PressableRow onClick={() => void promptInstall()}>
        <SettingsLabel icon={Download} title={t`Install app`} />
      </PressableRow>
    </FormSection>
  );
}

// MARK: - About

const DEVELOPER_EMAIL = "gym2@colinrueegg.com";
const SOURCE_CODE_URL = "https://github.com/xcolx/Gym-2.0";

/**
 * AboutSection of SettingsView.swift. The email and the source code leave the app, so they ask first. The legal pages
 * are part of the web app and open in a tab of their own, since they have no tab bar to come back with.
 */
export function AboutSection() {
  const [pendingUrl, setPendingUrl] = useState<string | null>(null);
  const openInTab = (url: string) => window.open(url, "_blank", "noopener,noreferrer");
  return (
    <>
      <FormSection header={t`About`}>
        <ExternalRow icon={Mail} title={t`Contact and feedback`} onClick={() => setPendingUrl(`mailto:${DEVELOPER_EMAIL}`)} />
        <ExternalRow icon={Code} title={t`Source code`} onClick={() => setPendingUrl(SOURCE_CODE_URL)} />
        <ExternalRow icon={FileText} title={t`Terms of use`} onClick={() => openInTab(localizedPath(TERMS_ROUTE, appLanguage()))} />
        <ExternalRow icon={ShieldCheck} title={t`Privacy policy`} onClick={() => openInTab(localizedPath(PRIVACY_ROUTE, appLanguage()))} />
        {/* Web only: the iOS app contains no third-party packages */}
        <ExternalRow icon={ScrollText} title={t`Third-party licenses`} onClick={() => openInTab(localizedPath(LICENSES_ROUTE, appLanguage()))} />
      </FormSection>
      <Alert
        open={pendingUrl !== null}
        title={t`Leave Gym 2.0?`}
        message={
          pendingUrl?.startsWith("mailto:")
            ? t`This opens your mail app to write an email to ${DEVELOPER_EMAIL}.`
            : t`This opens the page in a new tab.`
        }
        onClose={() => setPendingUrl(null)}
        buttons={[
          {
            label: t`Open`,
            isDefault: true,
            onSelect: () => {
              if (!pendingUrl) return;
              if (pendingUrl.startsWith("mailto:")) window.location.href = pendingUrl;
              else openInTab(pendingUrl);
            },
          },
          { label: t`Cancel`, role: "cancel" },
        ]}
      />
    </>
  );
}

/** LinkRow of SettingsView.swift: a row that opens something outside of the settings, with an arrow */
function ExternalRow({ icon, title, onClick }: { icon: LucideIcon; title: ReactNode; onClick: () => void }) {
  return (
    <PressableRow onClick={onClick}>
      <span className="flex-1">
        <SettingsLabel icon={icon} title={title} />
      </span>
      <ArrowUpRight size={16} strokeWidth={2.5} className="rtl:-scale-x-100 shrink-0 text-tab-inactive/70" aria-hidden />
    </PressableRow>
  );
}
