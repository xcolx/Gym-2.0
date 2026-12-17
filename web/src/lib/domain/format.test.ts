import { describe, expect, it } from "vitest";

import { formatDaySeparator } from "./chat-feature";
import { appLocale, firstWeekday, formatMonthYear } from "./format";

describe("appLocale", () => {
  it("is the language of the app with the region of the browser, like Locale.current on iOS", () => {
    expect(appLocale(["de-CH", "de"], "en")).toBe("en-CH");
    expect(appLocale(["de"], "en")).toBe("en-DE");
    expect(appLocale(["en-US"], "en")).toBe("en-US");
    expect(appLocale([], "en")).toBe("en");
    expect(appLocale(["de-CH"], "de")).toBe("de-CH");
    expect(appLocale(["en-US"], "de")).toBe("de-US");
  });

  it("names days and months in German for German texts", () => {
    expect(formatMonthYear(new Date(2026, 9, 15), appLocale(["de-CH"], "de"))).toBe("Oktober 2026");
  });

  it("names days and months in English and keeps the first weekday of the region", () => {
    expect(formatDaySeparator(new Date(2026, 9, 15), appLocale(["de-DE"]))).toBe("Thursday, 15 October");
    expect(firstWeekday(appLocale(["de-DE"]))).toBe(1);
    expect(firstWeekday(appLocale(["en-US"]))).toBe(0);
  });
});

describe("formatMonthYear", () => {
  it("writes the month out with the year", () => {
    expect(formatMonthYear(new Date(2026, 10, 5), "en-US")).toBe("November 2026");
  });
});
