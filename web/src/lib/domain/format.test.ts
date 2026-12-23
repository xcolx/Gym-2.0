import { describe, expect, it } from "vitest";

import { formatDaySeparator } from "./chat-feature";
import { appLocale, firstWeekday, formatMonthYear, leftToRight } from "./format";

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

describe("leftToRight", () => {
  it("keeps a value and its unit together in Arabic only", () => {
    expect(leftToRight("2 h 5 min", "ar")).toBe("\u20662 h 5 min\u2069");
    expect(leftToRight("2 h 5 min", "de")).toBe("2 h 5 min");
  });
});

describe("formatMonthYear", () => {
  it("writes the month out with the year", () => {
    expect(formatMonthYear(new Date(2026, 10, 5), "en-US")).toBe("November 2026");
  });
});
