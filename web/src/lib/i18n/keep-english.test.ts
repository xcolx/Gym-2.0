import { afterEach, describe, expect, it, vi } from "vitest";

import { SESSION_STORAGE_KEY } from "@/lib/auth/session";

import { KEEP_ENGLISH_SCRIPT, LANGUAGE_KEY } from ".";

afterEach(() => vi.unstubAllGlobals());

/** A device with the stored values, `load` runs the script like a page load */
function device(stored: Record<string, string>) {
  const values = new Map(Object.entries(stored));
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  });
  return { values, load: () => new Function(KEEP_ENGLISH_SCRIPT)() };
}

const SESSION = { [SESSION_STORAGE_KEY]: '{"userId":5}' };

describe("KEEP_ENGLISH_SCRIPT", () => {
  it("keeps English for a user signed in from before the translations", () => {
    const { values, load } = device(SESSION);
    load();
    expect(values.get(LANGUAGE_KEY)).toBe("en");
  });

  it("lets a new user follow the browser, also after the login", () => {
    const { values, load } = device({});
    load();
    values.set(SESSION_STORAGE_KEY, SESSION[SESSION_STORAGE_KEY]);
    load();
    expect(values.has(LANGUAGE_KEY)).toBe(false);
  });

  it("keeps a picked language", () => {
    const { values, load } = device({ ...SESSION, [LANGUAGE_KEY]: "de" });
    load();
    expect(values.get(LANGUAGE_KEY)).toBe("de");
  });

  it("doesn't take back the choice to follow the browser", () => {
    const { values, load } = device(SESSION);
    load();
    values.delete(LANGUAGE_KEY);
    load();
    expect(values.has(LANGUAGE_KEY)).toBe(false);
  });

  it("does nothing if the storage is blocked", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
    });
    expect(() => new Function(KEEP_ENGLISH_SCRIPT)()).not.toThrow();
  });
});
