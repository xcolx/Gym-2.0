import { afterEach, describe, expect, it } from "vitest";

import { hasTranslation, inlineSign, languageDirection, languageOf, LANGUAGES, localeOf, normalizedKey, setAppLanguageForTesting, t, TRANSLATED_LANGUAGES, translate, translator } from ".";
import webMessages from "./messages/web.json";
import { sourceKeys } from "./source-keys";

afterEach(() => setAppLanguageForTesting(null));

describe("t", () => {
  it("is the English text without a translation", () => {
    expect(t`Delete workout`).toBe("Delete workout");
    expect(t`A text nobody translated, ${3} times`).toBe("A text nobody translated, 3 times");
  });

  it("translates into a fixed language with translator, whatever the app language", () => {
    setAppLanguageForTesting("en");
    const german = translator("de");
    expect(german`Delete workout`).toBe("Training löschen");
    expect(translator("en")`Delete workout`).toBe("Delete workout");
    setAppLanguageForTesting("de");
    expect(translator("en")`Delete workout`).toBe("Delete workout");
  });

  it("translates with the key of the iOS catalog", () => {
    setAppLanguageForTesting("de");
    expect(t`Delete workout`).toBe("Training löschen");
    const username = "anna";
    expect(t`Remove ${username} from the group?`).toBe("anna aus der Gruppe entfernen?");
  });

  it("picks the plural form of the count", () => {
    expect(t`${1} sets`).toBe("1 set");
    expect(t`${3} sets`).toBe("3 sets");
    setAppLanguageForTesting("de");
    expect(t`${1} sets`).toBe("1 Satz");
    expect(t`${0} sets`).toBe("0 Sätze");
    setAppLanguageForTesting("es");
    expect(t`${1} sets`).toBe("1 serie");
    expect(t`${0} sets`).toBe("0 series");
    // Spanish has the plural category "many" for millions, which has no text of its own
    expect(t`${1_000_000} sets`).toBe("1.000.000 series");
    // French uses the singular for 0 too
    setAppLanguageForTesting("fr");
    expect(t`${0} sets`).toBe("0 série");
    expect(t`${3} sets`).toBe("3 séries");
    // Arabic has a form of its own for 1, 2, 3-10 and 11-99
    setAppLanguageForTesting("ar");
    expect([1, 2, 3, 11, 100].map((count) => t`${count} sets`)).toEqual([
      "مجموعة واحدة",
      "مجموعتان",
      "3 مجموعات",
      "11 مجموعة",
      "100 مجموعة",
    ]);
  });

  it("fills positional values and the plural of a substitution", () => {
    expect(t`${1} of ${1} exercises have sets`).toBe("1 of 1 exercise has sets");
    expect(t`${2} of ${3} exercises have sets`).toBe("2 of 3 exercises have sets");
    setAppLanguageForTesting("de");
    expect(t`${2} of ${3} exercises have sets`).toBe("2 von 3 Übungen haben Sätze");
    setAppLanguageForTesting("es");
    expect(t`${1} of ${1} exercises have sets`).toBe("1 de 1 ejercicio tiene series");
    expect(t`${2} of ${3} exercises have sets`).toBe("2 de 3 ejercicios tienen series");
    setAppLanguageForTesting("de");
    expect(t`${"Monday"} seems to be your favorite day to work out: ${2} of your ${2} workouts (${"100"}%) took place on a ${"Monday"}.`).toBe(
      "Monday scheint dein Lieblingstag fürs Training zu sein: An einem Monday hast du 2 von 2 Trainings (100 %) gemacht.",
    );
  });

  it("keeps a percent sign of the text", () => {
    expect(t`${"50"}%`).toBe("50%");
    setAppLanguageForTesting("de");
    expect(translate("%lld%%", [50])).toBe("50 %");
  });

  it("groups large numbers, not years", () => {
    expect(t`The name can be at most ${12345} characters long.`).toBe("The name can be at most 12,345 characters long.");
    expect(t`Training since ${2026}`).toBe("Training since 2026");
  });
});

describe("languageOf", () => {
  it("is the first language of the browser the app has", () => {
    expect(languageOf(["it-CH", "de-CH", "en"])).toBe("de");
    expect(languageOf(["fr-CH", "de-CH", "en"])).toBe("fr");
    expect(languageOf(["es-MX", "en"])).toBe("es");
    expect(languageOf(["en-US", "de"])).toBe("en");
    expect(languageOf(["it"])).toBe("en");
    expect(languageOf(undefined)).toBe("en");
  });
});

describe("Arabic", () => {
  it("is written from right to left", () => {
    expect(LANGUAGES.filter((language) => languageDirection(language) === "rtl")).toEqual(["ar"]);
    expect([inlineSign("ar"), inlineSign("en")]).toEqual([-1, 1]);
  });

  it("has the digits 0-9 in every region", () => {
    for (const region of [undefined, "EG", "SA", "CH"]) {
      expect(new Intl.NumberFormat(localeOf("ar", region)).format(1234.5)).toBe("1,234.5");
    }
    expect(localeOf("de", "CH")).toBe("de-CH");
  });
});

describe("normalizedKey", () => {
  it("treats every format specifier the same", () => {
    expect(normalizedKey("%1$lld of %2$@ (%lf%%)")).toBe("%@ of %@ (%@%%)");
  });
});

describe("the texts of the sources", () => {
  const keys = sourceKeys(`${process.cwd()}/src`);

  it("are found", () => {
    expect(keys.length).toBeGreaterThan(1000);
  });

  it.each(TRANSLATED_LANGUAGES)("all have a translation in %s (messages/web.json for the texts only the web app has)", (language) => {
    const missing = keys.filter(({ key }) => !hasTranslation(key, language)).map(({ key, file, line }) => `${file}:${line} ${key}`);
    expect(missing).toEqual([]);
  });
});

describe("messages/web.json", () => {
  const specifiers = (text: string) => normalizedKey(text).match(/%@/g)?.length ?? 0;

  it.each(TRANSLATED_LANGUAGES)("has the values of the key in every translation in %s", (language) => {
    const wrong = Object.entries<string | { plural: Record<string, string> }>(webMessages[language]).filter(([key, value]) => {
      // "one" and "two" can say the number as a word, e.g. "يومان" (two days)
      const values =
        typeof value === "string"
          ? [value]
          : Object.entries(value.plural).flatMap(([form, text]) => (["one", "two"].includes(form) && !specifiers(text) ? [] : [text]));
      return values.some((text) => specifiers(text) !== specifiers(key));
    });
    expect(wrong).toEqual([]);
  });
});
