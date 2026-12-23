"use client";

import {
  ChartLine,
  CircleDot,
  CirclePlus,
  ClipboardList,
  Dumbbell,
  FileDown,
  Flag,
  Globe,
  Grid3x3,
  Hand,
  History,
  LibraryBig,
  MessagesSquare,
  MonitorSmartphone,
  NotebookPen,
  Palette,
  PersonStanding,
  Plus,
  RotateCcw,
  Ruler,
  Sparkles,
  SquarePen,
  UsersRound,
  Weight,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { MuscleCoverageGauge } from "@/components/home/MuscleCoverageGauge";
import {
  AppColorSwatches,
  AppLanguageRow,
  DataLanguageRow,
  TrainingCycleRow,
  UnitRow,
} from "@/components/settings/SettingsSections";
import { FormRow, FormSection, SettingsLabel } from "@/components/ui/Form";
import { HighlightedBody } from "@/components/ui/HighlightedBody";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { musclesWorked } from "@/lib/domain/workout-setup";
import { inlineSign, t } from "@/lib/i18n";
import { useExercises, useMuscles, useUserSettings } from "@/lib/repo/hooks";
import { setDistanceUnit, setWeightUnit } from "@/lib/repo/user";
import type { Exercise } from "@/types/models";

// MARK: - Pages

type Feature = {
  /** A symbol, or the path of an image, e.g. the avatar of the Gym-AI */
  icon: LucideIcon | string;
  title: string;
  text: string;
};

type OnboardingPage = {
  id: "welcome" | "workouts" | "trackingSets" | "exercises" | "progress" | "social" | "language" | "personalize";
  title: string;
  subtitle: string;
  features: Feature[];
};

// The texts of OnboardingView.swift, translated in its String Catalog
const PAGES: OnboardingPage[] = [
  {
    id: "welcome",
    title: t`Welcome to Gym 2.0`,
    subtitle: t`A free workout tracker without ads. Here's a quick look at what it can do.`,
    features: [
      { icon: WifiOff, title: t`Works offline`, text: t`Track your workouts anywhere. They sync once you're back online.` },
      {
        icon: MonitorSmartphone,
        title: t`On your iPhone and the web`,
        text: t`Sign in at gym2.app with the same account to use it in the browser.`,
      },
    ],
  },
  {
    id: "workouts",
    title: t`Start a workout`,
    subtitle: t`Everything starts in the Workout tab.`,
    features: [
      { icon: Plus, title: t`Free workout`, text: t`Pick your exercises and add more as you go.` },
      {
        icon: Sparkles,
        title: t`Suggested`,
        text: t`Get a workout for the muscles you haven't trained this week, for the time and equipment you have.`,
      },
      { icon: ClipboardList, title: t`Workout schemes`, text: t`Save the workouts you do often and start them with one tap.` },
      { icon: RotateCcw, title: t`Repeat a workout`, text: t`Start one of your past workouts again from the statistics.` },
    ],
  },
  {
    id: "trackingSets",
    title: t`Track your sets`,
    subtitle: t`During a workout you go through your exercises one by one.`,
    features: [
      { icon: SquarePen, title: t`Weight and reps`, text: t`Log every set as you do it.` },
      { icon: History, title: t`History`, text: t`See what you did the last times you trained the exercise.` },
      { icon: CircleDot, title: t`Plate calculator`, text: t`See which plates to put on the barbell.` },
      { icon: Flag, title: t`End the workout`, text: t`See the muscles you trained and celebrate what you've done.` },
    ],
  },
  {
    id: "exercises",
    title: t`Exercise library`,
    subtitle: t`Find out how an exercise is done and which muscles it trains.`,
    features: [
      { icon: PersonStanding, title: t`Muscles`, text: t`The main muscles are shown in red, the secondary ones in orange.` },
      { icon: Hand, title: t`Swipe through the images`, text: t`They play the movement like a flip book.` },
      { icon: NotebookPen, title: t`Notes`, text: t`Keep a note on an exercise, e.g. the settings of a machine.` },
      { icon: CirclePlus, title: t`Your own exercises`, text: t`Create the exercises that aren't in the library yet.` },
    ],
  },
  {
    id: "progress",
    title: t`See your progress`,
    subtitle: t`Home shows how much of your body you trained in your training cycle.`,
    features: [
      {
        icon: ChartLine,
        title: t`Statistics`,
        text: t`Your past workouts, the progress of each exercise and how you split your training.`,
      },
      { icon: Grid3x3, title: t`Activity`, text: t`Every day you trained in the last year at a glance.` },
      {
        icon: FileDown,
        title: t`Import and export`,
        text: t`Bring your workouts along as JSON or CSV files, or take them with you.`,
      },
    ],
  },
  {
    id: "social",
    title: t`Train together`,
    subtitle: t`Chat with your friends and ask the AI about your training.`,
    features: [
      { icon: UsersRound, title: t`Friends`, text: t`Add friends by their username, QR code or link.` },
      { icon: MessagesSquare, title: t`Chats`, text: t`Direct and group chats with photos.` },
      {
        icon: Hand,
        title: t`Working out together`,
        text: t`Your friends get a notification when you work out, unless you turn it off.`,
      },
      { icon: "/images/gym-ai.jpg", title: t`AI chat`, text: t`Ask questions about your training.` },
    ],
  },
  {
    id: "language",
    title: t`Your languages`,
    subtitle: t`The app and its exercises can be in different languages.`,
    features: [],
  },
  {
    id: "personalize",
    title: t`Make it yours`,
    subtitle: t`You can change all of this later in the settings.`,
    features: [],
  },
];

/** The tutorial goes on at the languages after picking an app language reloaded the page, in sessionStorage */
const RESUME_KEY = "gym2.onboarding.resume";

function rememberLanguagePage() {
  try {
    sessionStorage.setItem(RESUME_KEY, "language");
  } catch {
    // storage blocked: the tutorial starts again
  }
}

function initialPageIndex(): number {
  try {
    return Math.max(0, PAGES.findIndex((page) => page.id === sessionStorage.getItem(RESUME_KEY)));
  } catch {
    return 0;
  }
}

/**
 * Port of OnboardingView.swift: the welcome tutorial before the app, a few pages that show the main features and the
 * languages and settings to make the app yours on the last ones. It can be skipped on every page. Shown instead of the app and not on
 * top of it (AppShell). The pages are swiped, scrolled with a trackpad, or opened with Continue, the dots and the arrow
 * keys.
 */
export function Onboarding({ onFinish }: { onFinish: () => void }) {
  const pagerRef = useRef<HTMLDivElement>(null);
  // The page in the middle of the pager, also while it's swiped
  const [initialIndex] = useState(initialPageIndex);
  const [index, setIndex] = useState(initialIndex);
  const isLastPage = index === PAGES.length - 1;

  const show = (page: number) => {
    const pager = pagerRef.current;
    if (!pager || page < 0 || page >= PAGES.length) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    pager.scrollTo({ left: inlineSign() * page * pager.clientWidth, behavior: reducedMotion ? "auto" : "smooth" });
  };

  const updateIndex = () => {
    const pager = pagerRef.current;
    if (pager && pager.clientWidth > 0) setIndex(Math.round((inlineSign() * pager.scrollLeft) / pager.clientWidth));
  };

  useLayoutEffect(() => {
    const pager = pagerRef.current;
    if (pager) pager.scrollLeft = inlineSign() * initialIndex * pager.clientWidth;
    try {
      sessionStorage.removeItem(RESUME_KEY);
    } catch {
      // storage blocked: nothing was remembered
    }
  }, [initialIndex]);

  // The arrow keys turn the pages, but not while a control that uses them has the focus (the segmented pickers)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
      const target = event.target;
      if (target instanceof HTMLElement && target.closest("input, textarea, select, [role=radiogroup], [role=group]")) return;
      event.preventDefault();
      show(index + (event.key === "ArrowRight" ? inlineSign() : -inlineSign()));
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [index]);

  return (
    <div className="flex h-dvh flex-col bg-grouped pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-11 w-full max-w-[500px] shrink-0 items-center justify-end px-6">
        <button
          type="button"
          onClick={onFinish}
          disabled={isLastPage}
          className="font-semibold text-app transition-opacity hover:underline active:opacity-50 disabled:pointer-events-none disabled:opacity-0"
        >
          {t`Skip`}
        </button>
      </div>

      <div
        ref={pagerRef}
        onScroll={updateIndex}
        aria-roledescription="carousel"
        aria-label={t`Tutorial`}
        className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {PAGES.map((page, pageIndex) => (
          <section
            key={page.id}
            aria-roledescription="slide"
            aria-label={t`${pageIndex + 1} of ${PAGES.length}`}
            // only the shown page can be focused and read
            inert={pageIndex !== index}
            className="h-full w-full shrink-0 snap-center snap-always overflow-y-auto"
          >
            <OnboardingPageContent page={page} />
          </section>
        ))}
      </div>

      <div className="mx-auto flex w-full max-w-[500px] shrink-0 flex-col items-center gap-5 px-6 pt-3 pb-[calc(8px+env(safe-area-inset-bottom))]">
        <PageIndicator index={index} onSelect={show} />
        <PrimaryButton onClick={() => (isLastPage ? onFinish() : show(index + 1))}>
          {isLastPage ? t`Get started` : t`Continue`}
        </PrimaryButton>
      </div>
    </div>
  );
}

function OnboardingPageContent({ page }: { page: OnboardingPage }) {
  return (
    <div className="mx-auto flex w-full max-w-[500px] flex-col gap-3 px-6 pt-2 pb-4">
      <div className="mb-2 flex h-[220px] shrink-0 items-center justify-center">
        <OnboardingHero page={page.id} />
      </div>

      <h1 className="text-large-title font-bold">{page.title}</h1>
      <p className="mb-2 text-secondary-label">{page.subtitle}</p>

      {page.id === "language" ? (
        <OnboardingLanguages />
      ) : page.id === "personalize" ? (
        <OnboardingSettings />
      ) : (
        <ul className="card flex flex-col gap-[18px] p-4">
          {page.features.map((feature) => (
            <FeatureRow key={feature.title} feature={feature} />
          ))}
        </ul>
      )}
    </div>
  );
}

function FeatureRow({ feature }: { feature: Feature }) {
  const Icon = feature.icon;
  return (
    <li className="flex items-start gap-3.5">
      {typeof Icon === "string" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={Icon} alt="" className="size-9 shrink-0 rounded-full object-cover" />
      ) : (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-app/15 text-app" aria-hidden>
          <Icon size={18} strokeWidth={2.25} />
        </span>
      )}
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-headline font-semibold">{feature.title}</span>
        <span className="text-subheadline text-secondary-label">{feature.text}</span>
      </span>
    </li>
  );
}

// MARK: - Heroes

const DEMO_EXERCISE_NAMES = ["bench press", "squat"];

/** The first exercise of the library whose English name contains the name, shown in the exercise language */
function demoExercise(exercises: Exercise[], name: string): Exercise | undefined {
  return exercises.find(
    (exercise) =>
      exercise.verified &&
      exercise.primaryMuscleIds.length > 0 &&
      [exercise.name, ...(exercise.otherLanguageNames ?? [])].some((candidate) => candidate.toLowerCase().includes(name)),
  );
}

/**
 * The picture at the top of a page. The pages about exercises and progress show the real body of the app with the
 * muscles of well-known exercises of the library, or a symbol before the first sync loaded them.
 */
function OnboardingHero({ page }: { page: OnboardingPage["id"] }) {
  const exercises = useExercises() ?? [];
  const muscles = useMuscles() ?? [];

  switch (page) {
    case "welcome":
      return (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/icon.png" alt="" width={120} height={120} className="size-[120px] rounded-[27px] shadow-[0_6px_12px_rgba(0,0,0,0.15)] dark:outline dark:outline-white/15"
        />
      );
    case "exercises": {
      const exercise =
        demoExercise(exercises, DEMO_EXERCISE_NAMES[0]) ??
        exercises.find((candidate) => candidate.verified && candidate.primaryMuscleIds.length > 0);
      if (!exercise || muscles.length === 0) return <SymbolHero icon={LibraryBig} />;
      const worked = musclesWorked([exercise], muscles);
      return (
        <div className="flex h-full flex-col items-center gap-2" aria-hidden>
          <HighlightedBody primaryMuscles={worked.primary} secondaryMuscles={worked.secondary} className="min-h-0 flex-1" />
          <span className="text-footnote font-semibold text-secondary-label">{exercise.name}</span>
        </div>
      );
    }
    case "progress": {
      const demo = DEMO_EXERCISE_NAMES.map((name) => demoExercise(exercises, name)).filter(
        (exercise) => exercise !== undefined,
      );
      if (demo.length === 0 || muscles.length === 0) return <SymbolHero icon={ChartLine} />;
      const worked = musclesWorked(demo, muscles);
      return (
        <div className="w-[220px]" aria-hidden>
          <MuscleCoverageGauge percentage={Math.round((worked.primary.length / muscles.length) * 100)}>
            <HighlightedBody primaryMuscles={worked.primary} secondaryMuscles={worked.secondary} className="h-full" />
          </MuscleCoverageGauge>
        </div>
      );
    }
    case "workouts":
      return <SymbolHero icon={Dumbbell} />;
    case "trackingSets":
      return <SymbolHero icon={Weight} />;
    case "social":
      return <SymbolHero icon={MessagesSquare} />;
    case "language":
      return <SymbolHero icon={Globe} />;
    case "personalize":
      return <SymbolHero icon={Palette} />;
  }
}

/** A large symbol on a circle in the app color */
function SymbolHero({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span
      className="flex size-[150px] items-center justify-center rounded-full text-app-foreground shadow-[0_8px_16px_color-mix(in_srgb,var(--app-color)_30%,transparent)]"
      style={{ background: "linear-gradient(to bottom, color-mix(in srgb, var(--app-color) 85%, white), var(--app-color))" }}
      aria-hidden
    >
      <Icon size={64} strokeWidth={2} />
    </span>
  );
}

// MARK: - Languages

/**
 * The two languages of the settings tab, each with what it changes. The app language is stored on this device, the
 * exercise language on the server, so it can only be changed once the first sync loaded the current user.
 */
function OnboardingLanguages() {
  const settings = useUserSettings();
  const isAvailable = settings?.isAvailable ?? false;
  return (
    <div className="flex flex-col gap-4">
      <FormSection
        footer={t`The language of the menus and texts of the app, and of the notifications and emails you get.`}
      >
        <AppLanguageRow onChange={rememberLanguagePage} />
      </FormSection>
      <FormSection
        footer={t`The language of the names and descriptions of the exercises, muscles and equipment. Choose the one you use in the gym, e.g. “Squat” or “Kniebeuge”.`}
      >
        <fieldset disabled={!isAvailable} aria-busy={!isAvailable} className={`min-w-0 ${isAvailable ? "" : "opacity-40"}`}>
          <DataLanguageRow language={settings?.dataLanguage ?? "en"} />
        </fieldset>
      </FormSection>
    </div>
  );
}

// MARK: - Settings

/**
 * The settings of the last page, the same as in the settings tab. They are stored on the server, so they can only be
 * changed once the first sync loaded the current user.
 */
function OnboardingSettings() {
  const settings = useUserSettings();
  const isAvailable = settings?.isAvailable ?? false;
  return (
    <fieldset disabled={!isAvailable} aria-busy={!isAvailable} className={`min-w-0 ${isAvailable ? "" : "opacity-40"}`}>
      <FormSection footer={t`The days in which you train all your muscles once.`}>
        <FormRow className="flex-col items-stretch gap-3 py-3.5">
          <SettingsLabel icon={Palette} title={t`App color`} />
          <AppColorSwatches color={settings?.schemeColor ?? "#FF0000"} />
        </FormRow>
        {settings && (
          <>
            <UnitRow
              title={t`Weight`}
              icon={Weight}
              metric="kg"
              imperial="lbs"
              value={settings.weightUnit}
              onChange={(unit) => void setWeightUnit(unit)}
            />
            <UnitRow
              title={t`Distance`}
              icon={Ruler}
              metric="m"
              imperial="ft"
              value={settings.distanceUnit}
              onChange={(unit) => void setDistanceUnit(unit)}
            />
            <TrainingCycleRow days={settings.trainingCycleDays} />
          </>
        )}
      </FormSection>
    </fieldset>
  );
}

// MARK: - Page indicator

/** The dots below the pages, the current one wider and in the app color. Tapping a dot opens its page. */
function PageIndicator({ index, onSelect }: { index: number; onSelect: (page: number) => void }) {
  return (
    <div className="flex items-center">
      {PAGES.map((page, pageIndex) => {
        const isSelected = pageIndex === index;
        return (
          <button
            key={page.id}
            type="button"
            onClick={() => onSelect(pageIndex)}
            aria-label={t`Page ${pageIndex + 1} of ${PAGES.length}`}
            aria-current={isSelected ? "step" : undefined}
            className="focus-ring rounded-full p-1"
          >
            <span
              className={`block h-2 rounded-full transition-[width,background-color] duration-200 ${
                isSelected ? "w-[22px] bg-app" : "w-2 bg-field"
              }`}
            />
          </button>
        );
      })}
    </div>
  );
}
