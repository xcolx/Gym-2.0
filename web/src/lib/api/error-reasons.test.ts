import { readFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { setAppLanguageForTesting } from "@/lib/i18n";

import { type ErrorParams, reasonMessage } from "./error-reasons";

/** The values of ErrorReason in backend/app/core/errors.py */
function backendReasons(): string[] {
  const source = readFileSync(join(__dirname, "../../../../backend/app/core/errors.py"), "utf8");
  const start = source.indexOf("class ErrorReason");
  const end = source.indexOf("\nclass ", start + 1);
  return [...source.slice(start, end).matchAll(/\n {4}[A-Z_]+ = "(\w+)"/g)].map((match) => match[1]);
}

/** A value for every param a reason has */
const PARAMS: ErrorParams = {
  max: 25, min: 8, count: 2, days: 28, seconds: 30, provider: "Apple", period: "hour", setting: "language", metric: "reps",
};

describe("error reasons", () => {
  afterEach(() => setAppLanguageForTesting(null));

  it("all have a text", () => {
    const reasons = backendReasons();
    expect(reasons.length).toBeGreaterThan(100);
    expect(reasons.filter((reason) => reasonMessage(reason, PARAMS) === null)).toEqual([]);
  });

  it("are shown in the language of the app with their params", () => {
    setAppLanguageForTesting("de");
    expect(reasonMessage("incorrect_password")).toBe("Falsches Passwort.");
    expect(reasonMessage("server_unreachable")).toBe("Der Server konnte nicht erreicht werden.");
    expect(reasonMessage("server_timeout")).toBe("Der Server hat nicht rechtzeitig geantwortet.");
    expect(reasonMessage("password_length", PARAMS)).toBe("Das Passwort muss zwischen 8 und 25 Zeichen lang sein.");
    expect(reasonMessage("ai_rate_limit", { count: 10, period: "hour", seconds: 3600 })).toBe(
      "Du kannst Gym-AI pro Stunde 10 Nachrichten senden.",
    );
  });

  it("describe the AI rate limit like the backend", () => {
    const message = (count: number, period: string, seconds: number) => reasonMessage("ai_rate_limit", { count, period, seconds });
    expect(message(1, "seconds", 30)).toBe("You can send one message to Gym-AI every 30 seconds.");
    expect(message(10, "hour", 3600)).toBe("You can send 10 messages to Gym-AI per hour.");
    expect(message(1, "week", 604800)).toBeNull();
  });

  it("are null without their params, so that the detail is shown", () => {
    expect(reasonMessage("group_name_too_long")).toBeNull();
    expect(reasonMessage("group_name_too_long", { max: "25" })).toBeNull();
  });
});
