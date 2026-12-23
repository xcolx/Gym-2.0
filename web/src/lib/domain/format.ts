// Port of ios/Gym 2.0/Core/Utilities/DateFormatting.swift and small helpers shared by the domain ports.

import { appLanguage, languageDirection, localeOf, type Language } from "@/lib/i18n";

const pad2 = (n: number) => String(n).padStart(2, "0");

let cachedAppLocale: string | null = null;

/**
 * The locale of formatted dates and numbers, like `Locale.current` in the iOS app: the language of the app with the
 * region of the device (e.g. "en-CH" for English texts in a browser in German (Switzerland)), so the names of days and
 * months are in the language of the texts, while the order, the clock and the first weekday follow the region.
 */
export function appLocale(
  languages: readonly string[] | undefined = globalThis.navigator?.languages,
  language: Language = appLanguage(),
): string {
  const useCache = languages === globalThis.navigator?.languages && language === appLanguage();
  if (useCache && cachedAppLocale) return cachedAppLocale;
  let result = localeOf(language);
  try {
    const preferred = languages?.[0];
    if (preferred) {
      const locale = new Intl.Locale(preferred);
      const region = locale.region ?? locale.maximize().region;
      result = localeOf(language, region);
    }
  } catch {
    // an invalid language tag
  }
  if (useCache) cachedAppLocale = result;
  return result;
}

/** e.g. "15.10.26" (dd.MM.yy), in the local time zone */
export function formatDate(date: Date): string {
  return `${pad2(date.getDate())}.${pad2(date.getMonth() + 1)}.${pad2(date.getFullYear() % 100)}`;
}

/** e.g. "November 2026" (`.dateTime.month(.wide).year()`) */
export function formatMonthYear(date: Date, locale: string = appLocale()): string {
  return date.toLocaleDateString(locale, { month: "long", year: "numeric" });
}

/** e.g. "08:05" (HH:mm), in the local time zone */
export function timeFromDate(date: Date): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

/**
 * Digits and separators of an Arabic keyboard as the ones the inputs read: "٨٠٫٥" is "80.5". Persian digits are
 * included, some Arabic keyboards enter them.
 */
export function withLatinDigits(text: string): string {
  return text
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/٫/g, ".");
}

/** Swift's `Double.rounded()`: to the nearest integer, halfway cases away from zero (Math.round rounds -2.5 to -2). */
export function roundHalfAwayFromZero(value: number): number {
  return Math.sign(value) * Math.round(Math.abs(value));
}

/**
 * The first day of the week as a JS weekday (0 = Sunday ... 6 = Saturday), like `Calendar.current.firstWeekday` on
 * iOS. Taken from the locale where the browser knows it, Monday otherwise.
 */
export function firstWeekday(locale: string = appLocale()): number {
  try {
    const intlLocale = new Intl.Locale(locale) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number };
      weekInfo?: { firstDay: number };
    };
    const info = intlLocale.getWeekInfo?.() ?? intlLocale.weekInfo;
    // Intl uses 1 = Monday ... 7 = Sunday
    if (info) return info.firstDay % 7;
  } catch {
    // Unknown locale or no Intl.Locale
  }
  return 1;
}

/** Midnight at the start of the week that contains `date`, in the local time zone. */
export function startOfWeek(date: Date, weekStartsOn: number = firstWeekday()): Date {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() - weekStartsOn + 7) % 7));
  return start;
}

/** The number of characters as the server counts them (unicode scalars, an emoji can be several), for the limits */
export function characterCount(text: string): number {
  return Array.from(text).length;
}

/**
 * `String.prefix(unicodeScalars:)` of the iOS app: the longest beginning of whole characters (grapheme clusters) with
 * at most `maxCount` unicode scalars, the way the server counts its limits
 */
export function prefixUnicodeScalars(text: string, maxCount: number): string {
  if (characterCount(text) <= maxCount) return text;
  const Segmenter = (Intl as { Segmenter?: typeof Intl.Segmenter }).Segmenter;
  const characters = Segmenter
    ? Array.from(new Segmenter(undefined, { granularity: "grapheme" }).segment(text), (segment) => segment.segment)
    : Array.from(text);
  let result = "";
  let count = 0;
  for (const character of characters) {
    count += characterCount(character);
    if (count > maxCount) break;
    result += character;
  }
  return result;
}

/** Swift's `String.prefix(_:)`: the first `count` characters (grapheme clusters, an emoji with skin tone is one) */
export function prefixCharacters(text: string, count: number): string {
  const Segmenter = (Intl as { Segmenter?: typeof Intl.Segmenter }).Segmenter;
  const characters = Segmenter
    ? Array.from(new Segmenter(undefined, { granularity: "grapheme" }).segment(text), (segment) => segment.segment)
    : Array.from(text);
  return characters.length <= count ? text : characters.slice(0, count).join("");
}

/**
 * Keeps a value with a Latin unit together in Arabic: "2 h 5 min" would be shown as "h 5 min 2" there. Isolated with
 * invisible characters, nothing is added in the other languages.
 */
export function leftToRight(text: string, language: Language = appLanguage()): string {
  return languageDirection(language) === "rtl" ? `\u2066${text}\u2069` : text;
}
