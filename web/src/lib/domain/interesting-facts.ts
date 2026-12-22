// Port of ios/Gym 2.0/Core/Domain/InterestingFacts.swift

import type { Equipment, MuscleGroup, UnitSystem, WorkoutWithExercises } from "@/types/models";
import { t } from "@/lib/i18n";
import { BODYWEIGHT_EQUIPMENT_NAMES, englishNameOf } from "./exercise";
import { appLocale, firstWeekday } from "./format";
import { formatDuration, summaryOfWorkouts } from "./stats";
import { exerciseStatsRows, shownExerciseStatsRows } from "./stats-overview";
import { formatDistance, formatNumber, formatVolume } from "./units";
import { totalReps, volume } from "./workout-exercise";

interface InterestingFact {
  /** Unique, can be used as key */
  title: string;
  text: string;
}

// Reference values the facts compare with
const TIKTOK_SECONDS = 42.7;
const ELEPHANT_KILOGRAMS = 6000;
export const BLUE_WHALE_KILOGRAMS = 150_000;
const MARATHON_METERS = 42_195;
const TITANIC_MINUTES = 194; // 3 h 14 min
const RECOMMENDED_MINUTES_PER_WEEK = 150; // WHO, moderate activity
const LEGS_MUSCLE_GROUP_NAME = "Legs";

const DAY_MS = 24 * 60 * 60 * 1000;

interface InterestingFactsInput {
  /** The finished workouts */
  workouts: readonly WorkoutWithExercises[];
  /** All equipment, to find the bodyweight exercises (body and pull up bar) */
  equipment: readonly Equipment[];
  /** All muscle groups, to find the leg exercises */
  muscleGroups: readonly MuscleGroup[];
  /** When the user created the account, null if unknown */
  memberSince: Date | null;
  weightUnit: UnitSystem;
  distanceUnit: UnitSystem;
  now?: Date;
  /** First day of the week, 0 = Sunday. Defaults to the one of the locale. */
  weekStartsOn?: number;
  /** For the weekday names and the grouping separators, defaults to the browser's */
  locale?: string;
}

export function interestingFacts(input: InterestingFactsInput): InterestingFact[] {
  const { workouts, weightUnit, distanceUnit, locale } = input;
  const now = input.now ?? new Date();
  const weekStartsOn = input.weekStartsOn ?? firstWeekday(locale);
  const count = (value: number) => formatCount(value, locale);
  const countOf = (value: number, singular: string, plural: string) => formatCountOf(value, singular, plural, locale);

  const summary = summaryOfWorkouts(workouts);
  const workoutExercises = workouts.flatMap((workout) => workout.workoutExercises);

  const bodyEquipmentIds = new Set(
    input.equipment.filter((item) => BODYWEIGHT_EQUIPMENT_NAMES.has(englishNameOf(item))).map((item) => item.serverId),
  );
  const legsMuscleGroupIds = new Set(
    input.muscleGroups.filter((group) => englishNameOf(group) === LEGS_MUSCLE_GROUP_NAME).map((group) => group.serverId),
  );
  const bodyExercises = workoutExercises.filter((we) => bodyEquipmentIds.has(we.exercise?.equipmentId ?? -1));
  const legExercises = workoutExercises.filter((we) => legsMuscleGroupIds.has(we.exercise?.muscleGroupId ?? -1));

  const facts: InterestingFact[] = [];

  // Let's watch Tik Tok
  const tikToks = (summary.duration * 60) / TIKTOK_SECONDS;
  facts.push({
    title: t`Let's watch Tik Tok`,
    text: t`You have worked out a total time of ${formatDuration(summary.duration)}. The average TikTok video is 42.7 seconds long. That means if you had decided not to work out every single time, you could have watched about ${count(tikToks)} TikTok videos. But would these videos have made you stronger?`,
  });

  // Stay in Bed
  facts.push({
    title: t`Stay in Bed`,
    text: t`Every day you can decide to get up and do something productive like a workout or just stay in bed. Till now you have decided a total of ${workouts.length} times that you want to do a workout. Keep up the good work!`,
  });

  // Move your body
  const bodyReps = bodyExercises.reduce((sum, we) => sum + totalReps(we), 0);
  const bodyVolume = bodyExercises.reduce((sum, we) => sum + volume(we), 0);
  if (bodyReps > 0) {
    let text = t`No machine, no barbell, just you: with bodyweight exercises you have moved your own body ${countOf(bodyReps, t`time`, t`times`)}.`;
    if (bodyVolume > 0) {
      text += ` ${t`That adds up to ${formatVolume(bodyVolume, weightUnit)} of you.`}`;
    }
    text += ` ${t`Your body is the only equipment you always have with you!`}`;
    facts.push({ title: t`Move your body`, text });
  } else {
    facts.push({
      title: t`Move your body`,
      text: t`You haven't moved your own bodyweight yet. Push ups, squats or pull ups need little to no equipment, so you can do them almost everywhere. Give them a try!`,
    });
  }

  // Strong Legs
  const legVolume = legExercises.reduce((sum, we) => sum + volume(we), 0);
  if (legVolume > 0) {
    const elephants = legVolume / ELEPHANT_KILOGRAMS;
    facts.push({
      title: t`Strong Legs`,
      text: t`With your legs you have pressed a total of ${formatVolume(legVolume, weightUnit)}. An elephant weighs about 6 tons on average, so you have pressed about ${countOf(elephants, t`elephant`, t`elephants`)}. Never skip leg day!`,
    });
  } else {
    facts.push({
      title: t`Strong Legs`,
      text: t`An elephant weighs about 6 tons. You haven't pressed a single one with your legs yet, because there is no weighted leg exercise in your workouts. Time for leg day!`,
    });
  }

  // Heavy Lifter
  if (summary.volume > 0) {
    const share = summary.volume / BLUE_WHALE_KILOGRAMS;
    const comparison =
      share < 1
        ? t`That is ${count(share * 100)}% of a blue whale, the heaviest animal on earth, which weighs up to 150 tons.`
        : t`A blue whale, the heaviest animal on earth, weighs up to 150 tons. You have lifted about ${count(share)} of them!`;
    facts.push({
      title: t`Heavy Lifter`,
      text: `${t`In all your workouts together you have lifted ${formatVolume(summary.volume, weightUnit)}.`} ${comparison}`,
    });
  }

  // Marathon
  if (summary.distance.total > 0) {
    const marathons = summary.distance.total / MARATHON_METERS;
    const comparison =
      marathons < 1
        ? t`That is ${count(marathons * 100)}% of a marathon (42.195 km).`
        : t`That is about ${countOf(marathons, t`marathon`, t`marathons`)} (42.195 km each).`;
    facts.push({
      title: t`Marathon`,
      text: `${t`You have covered a distance of ${formatDistance(summary.distance.total, distanceUnit)} in your workouts.`} ${comparison}`,
    });
  }

  // Movie Night
  const longest = workouts.length > 0 ? Math.max(...workouts.map((workout) => workout.duration)) : null;
  if (longest !== null && longest > 0) {
    const titanics = longest / TITANIC_MINUTES;
    const comparison =
      longest <= TITANIC_MINUTES
        ? t`In that time you could have watched ${count(titanics * 100)}% of Titanic (3 h 14 min), one of the longest blockbusters.`
        : t`That is even longer than Titanic (3 h 14 min), one of the longest blockbusters. Now that's dedication!`;
    facts.push({
      title: t`Movie Night`,
      text: `${t`Your longest workout lasted ${formatDuration(longest)}.`} ${comparison}`,
    });
  }

  // Favorite Day
  if (workouts.length > 0) {
    const workoutsPerWeekday = new Array<number>(7).fill(0);
    for (const workout of workouts) {
      workoutsPerWeekday[workout.date.getDay()] += 1;
    }
    // first day of the week of the user first, so a tie picks the earlier day
    const weekdays = Array.from({ length: 7 }, (_, i) => (i + weekStartsOn) % 7);
    const most = Math.max(...workoutsPerWeekday);
    const favorite = weekdays.find((day) => workoutsPerWeekday[day] === most) ?? 0;
    const percent = (most / workouts.length) * 100;
    const dayName = weekdayName(favorite, locale);
    facts.push({
      title: t`Favorite Day`,
      text: t`${dayName} seems to be your favorite day to work out: ${most} of your ${workouts.length} workouts (${count(percent)}%) took place on a ${dayName}.`,
    });
  }

  // Early Bird / Night Owl
  const earlyWorkouts = workouts.filter((workout) => workout.date.getHours() < 8).length;
  const lateWorkouts = workouts.filter((workout) => workout.date.getHours() >= 21).length;
  if (earlyWorkouts > 0 && earlyWorkouts >= lateWorkouts) {
    facts.push({
      title: t`Early Bird`,
      text: t`${earlyWorkouts} of your workouts started before 8 am, while most people were still asleep. The early bird catches the gains!`,
    });
  } else if (lateWorkouts > 0) {
    facts.push({
      title: t`Night Owl`,
      text: t`${lateWorkouts} of your workouts started at 9 pm or later, when others were already on the couch. Who needs sleep anyway?`,
    });
  }

  // Weekly Average, only after a full week, otherwise a single workout would give a huge average
  const dates = [input.memberSince, ...workouts.map((workout) => workout.date)].filter((date): date is Date => !!date);
  if (dates.length > 0) {
    const firstDate = new Date(Math.min(...dates.map((date) => date.getTime())));
    const days = Math.floor((now.getTime() - firstDate.getTime()) / DAY_MS);
    if (days >= 7) {
      const minutesPerWeek = summary.duration / (days / 7);
      const average = t`Since you started tracking with Gym 2.0 you have trained ${formatDuration(Math.round(minutesPerWeek))} per week on average. The WHO recommends at least 150 minutes of physical activity per week.`;
      if (minutesPerWeek >= RECOMMENDED_MINUTES_PER_WEEK) {
        facts.push({
          title: t`Above the Recommendation`,
          text: `${average} ${t`You beat that with your workouts alone. Keep up the good work!`}`,
        });
      } else {
        facts.push({
          title: t`Room to Grow`,
          text: `${average} ${t`Every walk or bike ride counts too, so keep moving and stand out from the crowd!`}`,
        });
      }
    }
  }

  // Bronze / Silver / Gold Medal: the 3 most done exercises as a countdown, ranked like "Most done" in the exercise stats
  const medals = [
    { title: t`Gold Medal`, closing: t`A true favorite!` },
    { title: t`Silver Medal`, closing: t`Only one step away from the top!` },
    { title: t`Bronze Medal`, closing: t`That's still a place on the podium!` },
  ];
  const mostDone = shownExerciseStatsRows(exerciseStatsRows(workouts), "Most done", "").slice(0, medals.length);
  for (let index = mostDone.length - 1; index >= 0; index--) {
    const { exercise, workoutCount } = mostDone[index];
    const percent = (workoutCount / workouts.length) * 100;
    facts.push({
      title: medals[index].title,
      text: `${t`Did you know that your number ${index + 1} most done exercise is ${exercise.name}?`} ${t`You did it in ${workoutCount} of your ${workouts.length} workouts (${count(percent)}%).`} ${medals[index].closing}`,
    });
  }

  return facts;
}

/** The name of a JS weekday (0 = Sunday), e.g. "Monday" */
function weekdayName(weekday: number, locale: string = appLocale()): string {
  // 4 January 1970 was a Sunday
  return new Intl.DateTimeFormat(locale, { weekday: "long" }).format(new Date(1970, 0, 4 + weekday));
}

/** One decimal below 10 (without a trailing 0), rounded with grouping separators above, e.g. "0.4", "2", "1,234" */
export function formatCount(value: number, locale: string = appLocale()): string {
  if (!Number.isFinite(value) || value >= 1e15) return "0";
  if (value < 10) return formatNumber(value, 1);
  return Math.round(value).toLocaleString(locale);
}

/** e.g. "1 elephant" or "2.5 elephants", decided by the rounded number that is shown */
export function formatCountOf(value: number, singular: string, plural: string, locale?: string): string {
  const count = formatCount(value, locale);
  return `${count} ${count === "1" ? singular : plural}`;
}
