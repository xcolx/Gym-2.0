// The languages of the app and its texts (String(localized:) and the String Catalog of the iOS app).
//
// Texts are written in English as a tagged template, t`Delete ${name}?`, like String(localized:) on iOS. Its key is the
// key of the iOS catalog ("Delete %@?"), so both apps share the translations: messages/ios.json is generated from
// ios/Gym 2.0/Resources/Localizable.xcstrings (npm run messages), messages/web.json has the texts only the web app has.
// A text without a translation stays English. i18n.test.ts fails for texts of the sources without a translation in every language.
//
// The language is chosen once per page load: the one picked in the settings (stored per device), otherwise the first
// language of the browser the app has, otherwise English. Who used the app before it was translated keeps English
// (KEEP_ENGLISH_SCRIPT). Changing it reloads the page, like iOS restarts an app whose
// language changed, so texts computed once (e.g. constants of a module) never mix two languages.
//
// Everything here works without window and localStorage too: the server renders in English (the public pages in the
// language of their URL, with translator or PageLanguage), and the background upload of the service worker
// (lib/pwa/sw-background.ts) imports parts of the sync that use t.

import iosMessages from "./messages/ios.json";
import webMessages from "./messages/web.json";

export const LANGUAGES = ["en", "de", "es", "fr", "ar"] as const;
export type Language = (typeof LANGUAGES)[number];

/** The languages besides English, which have their own URLs of the public pages (/de, /es/exercises) */
export const TRANSLATED_LANGUAGES = LANGUAGES.filter((language) => language !== "en");

/** The name of each language in itself, for the language picker */
export const LANGUAGE_NAMES: Record<Language, string> = { en: "English", de: "Deutsch", es: "Español", fr: "Français", ar: "العربية" };

const RIGHT_TO_LEFT_LANGUAGES: readonly Language[] = ["ar"];

/** The direction a language is written in, `<html dir>`: the layout of the app is mirrored for Arabic */
export function languageDirection(language: Language): "ltr" | "rtl" {
  return RIGHT_TO_LEFT_LANGUAGES.includes(language) ? "rtl" : "ltr";
}

/** 1 if x grows along the line, -1 in Arabic, where it grows against it (swipes, `scrollLeft` of a pager) */
export function inlineSign(language: Language = appLanguage()): 1 | -1 {
  return languageDirection(language) === "rtl" ? -1 : 1;
}

/**
 * The locale of a language with the region of the device ("de-CH"). Arabic always gets the digits 0-9: some of its
 * regions use other ones (٣), which the inputs, the files and the texts formatted without a locale do not have.
 */
export function localeOf(language: Language, region?: string): string {
  const locale = region ? `${language}-${region}` : language;
  return language === "ar" ? `${locale}-u-nu-latn` : locale;
}

/** The language picked in the settings, missing while the app follows the browser */
export const LANGUAGE_KEY = "gym2.language";

/** Set once the first page load of a version with translations decided about the language */
export const LANGUAGE_DECIDED_KEY = "gym2.languageDecided";

/**
 * The app was only in English before it was translated. Who is signed in on this device from then keeps it in English
 * after the update instead of suddenly getting the language of the browser: English is stored like a language picked in
 * the settings, where it can be changed. Everyone else follows the browser. Only decides once per device, before the
 * app reads the language and before a login (root layout, in front of languageScript). "gym2.session" is
 * SESSION_STORAGE_KEY, which lib/auth can't share with the i18n it imports. Like AppLanguage.keepEnglishAfterUpdate on
 * iOS.
 */
export const KEEP_ENGLISH_SCRIPT = `try{if(!localStorage.getItem("${LANGUAGE_DECIDED_KEY}")){if(localStorage.getItem("gym2.session")&&!localStorage.getItem("${LANGUAGE_KEY}"))localStorage.setItem("${LANGUAGE_KEY}","en");localStorage.setItem("${LANGUAGE_DECIDED_KEY}","1")}}catch(e){}`;

/**
 * Sets `<html lang>` and `<html dir>` before the first paint (root layout), like APP_THEME_SCRIPT. The pages with a language of their
 * own keep it (pageLanguageOf): the ones matching `englishOnly` "en", the ones matching `translated` the language of
 * its first group.
 */
export function languageScript(englishOnly: RegExp, translated: RegExp): string {
  return `try{var l=localStorage.getItem("${LANGUAGE_KEY}"),s=${JSON.stringify(LANGUAGES)};if(s.indexOf(l)<0){l="en";var b=navigator.languages||[];for(var i=0;i<b.length;i++){var c=String(b[i]).slice(0,2).toLowerCase();if(s.indexOf(c)>=0){l=c;break}}}var m=location.pathname.match(${translated});if(m)l=m[1];else if(${englishOnly}.test(location.pathname))l="en";var d=document.documentElement;d.lang=l;d.dir=${JSON.stringify(RIGHT_TO_LEFT_LANGUAGES)}.indexOf(l)<0?"ltr":"rtl"}catch(e){}`;
}

export function isLanguage(value: unknown): value is Language {
  return typeof value === "string" && (LANGUAGES as readonly string[]).includes(value);
}

/** The first of the browser's languages the app has, English otherwise */
export function languageOf(languages: readonly string[] | undefined): Language {
  for (const tag of languages ?? []) {
    const code = tag.slice(0, 2).toLowerCase();
    if (isLanguage(code)) return code;
  }
  return "en";
}

/** The language picked in the settings, null if the app follows the browser */
export function storedLanguage(): Language | null {
  try {
    const value = globalThis.localStorage?.getItem(LANGUAGE_KEY);
    return isLanguage(value) ? value : null;
  } catch {
    return null;
  }
}

let currentLanguage: Language | null = null;

/** The server (and the unit tests) render in English with no region: Node has a navigator too */
function isServer(): boolean {
  return typeof window === "undefined" && !("ServiceWorkerGlobalScope" in globalThis);
}

/** The language of the texts, decided once per page load */
export function appLanguage(): Language {
  // The service worker follows the browser, it can't read the stored choice
  currentLanguage ??= isServer() ? "en" : (storedLanguage() ?? languageOf(globalThis.navigator?.languages));
  return currentLanguage;
}

/** Picks the language (null: the browser's) and reloads the page in it */
export function setLanguage(language: Language | null): void {
  try {
    if (language) localStorage.setItem(LANGUAGE_KEY, language);
    else localStorage.removeItem(LANGUAGE_KEY);
  } catch {
    // storage blocked: the page keeps the language of the browser
  }
  window.location.reload();
}

/** For tests: the language of the texts from now on */
export function setAppLanguageForTesting(language: Language | null): void {
  currentLanguage = language;
}

// MARK: - Messages

type Plural = Partial<Record<Intl.LDMLPluralRule, string>>;
type Entry = string | { plural: Plural } | { value: string; substitutions: Record<string, { argNum: number; plural: Plural }> };
type Messages = Partial<Record<Language, Record<string, Entry>>>;

/** The key with every format specifier as %@: "%lld of %lld" and "%@ of %@" are the same text */
export function normalizedKey(key: string): string {
  return key.replace(/%(?:\d+\$)?(?:lld|ld|d|lf|f|@)/g, "%@");
}

let tables: Partial<Record<Language, Map<string, Entry>>> | null = null;

function table(language: Language): Map<string, Entry> {
  if (!tables) {
    tables = {};
    for (const messages of [iosMessages as Messages, webMessages as Messages]) {
      for (const lang of LANGUAGES) {
        const map = (tables[lang] ??= new Map());
        for (const [key, entry] of Object.entries(messages[lang] ?? {})) map.set(normalizedKey(key), entry);
      }
    }
  }
  return tables[language] ?? new Map();
}

function formatArg(arg: unknown, locale: string): string {
  if (typeof arg !== "number") return String(arg);
  // Grouped like the numbers of the iOS texts, but not 4 digits (years)
  return new Intl.NumberFormat(locale, { useGrouping: "min2", maximumFractionDigits: 2 } as Intl.NumberFormatOptions).format(arg);
}

const pluralRules = new Map<string, Intl.PluralRules>();

function pluralForm(plural: Plural, count: unknown, language: Language): string {
  const value = typeof count === "number" ? count : Number(count);
  let rules = pluralRules.get(language);
  if (!rules) pluralRules.set(language, (rules = new Intl.PluralRules(language)));
  return plural[rules.select(Number.isFinite(value) ? value : 0)] ?? plural.other ?? "";
}

/** Fills the format specifiers of a translation (%@, %lld, positional %2$@, %%, %#@name@ of a substitution) */
function fill(value: string, args: readonly unknown[], language: Language, locale: string, entry?: Entry): string {
  let next = 0;
  return value.replace(/%(?:(\d+)\$)?(#@(\w+)@|lld|ld|d|lf|f|@|%)/g, (_, position: string | undefined, spec: string, name: string | undefined) => {
    if (spec === "%") return "%";
    const index = position ? Number(position) - 1 : next++;
    const arg = args[index];
    if (name && entry && typeof entry === "object" && "substitutions" in entry) {
      const substitution = entry.substitutions[name];
      if (!substitution) return "";
      const count = args[substitution.argNum - 1];
      return pluralForm(substitution.plural, count, language).replace(/%arg/g, formatArg(count, locale));
    }
    return formatArg(arg, locale);
  });
}

/** The locale of formatted numbers: the language with the region of the browser, e.g. "de-CH" */
function numberLocale(language: Language): string {
  if (isServer()) return localeOf(language);
  try {
    const preferred = globalThis.navigator?.languages?.[0];
    const region = preferred ? new Intl.Locale(preferred).maximize().region : undefined;
    return localeOf(language, region);
  } catch {
    return localeOf(language);
  }
}

/**
 * The translation of the text written in English, `` t`Remove ${username} from the group?` ``. Numbers are formatted
 * for the language and pick the plural form of the translation.
 */
export function t(strings: TemplateStringsArray, ...args: (string | number)[]): string {
  return translate(templateKey(strings), args);
}

/** A `t` of a fixed language, e.g. of the language of a page (lib/i18n/page-language.tsx) */
export type Translate = typeof t;

/**
 * `t` in a language, for the pages with a language of their own (the public pages, /de/exercises, rendered on the
 * server), which can't use the language of the app. Name it `t` (`const t = translator(language)`), so that
 * i18n.test.ts finds its texts.
 */
export function translator(language: Language): Translate {
  return (strings, ...args) => translate(templateKey(strings), args, language);
}

function templateKey(strings: TemplateStringsArray): string {
  return strings.map((part) => part.replace(/%/g, "%%")).join("%@");
}

/** The translation of a key in the format of the iOS catalog, with the values of its format specifiers */
export function translate(key: string, args: readonly (string | number)[] = [], language: Language = appLanguage()): string {
  const normalized = normalizedKey(key);
  const entry = table(language).get(normalized) ?? (language === "en" ? undefined : table("en").get(normalized));
  const locale = numberLocale(language);
  if (entry === undefined) return fill(key, args, language, locale);
  if (typeof entry === "string") return fill(entry, args, language, locale);
  if ("plural" in entry) return fill(pluralForm(entry.plural, args.find((arg) => typeof arg === "number") ?? args[0], language), args, language, locale);
  return fill(entry.value, args, language, locale, entry);
}

/** Whether the language has its own text for the key (English: always, the key is the text) */
export function hasTranslation(key: string, language: Language): boolean {
  return language === "en" || table(language).has(normalizedKey(key));
}
