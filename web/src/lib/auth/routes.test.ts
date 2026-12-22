import { describe, expect, it } from "vitest";

import { isOpenRoute, localizedPath, pageLanguageOf } from "./routes";

describe("public pages in a language", () => {
  it("take their language from the URL", () => {
    expect(pageLanguageOf("/")).toBe("en");
    expect(pageLanguageOf("/exercises")).toBe("en");
    expect(pageLanguageOf("/exercises/12-squat")).toBe("en");
    expect(pageLanguageOf("/de")).toBe("de");
    expect(pageLanguageOf("/de/exercises")).toBe("de");
    expect(pageLanguageOf("/de/exercises/12-kniebeuge")).toBe("de");
  });

  it("include the legal pages and the licences", () => {
    expect(pageLanguageOf("/privacy")).toBe("en");
    expect(pageLanguageOf("/tos")).toBe("en");
    expect(pageLanguageOf("/licenses")).toBe("en");
    expect(pageLanguageOf("/de/privacy")).toBe("de");
    expect(pageLanguageOf("/es/tos")).toBe("es");
    expect(pageLanguageOf("/fr/licenses")).toBe("fr");
    expect(pageLanguageOf("/de/privacy/x")).toBeNull();
  });

  it("leave the app in the app language", () => {
    expect(pageLanguageOf("/home")).toBeNull();
    expect(pageLanguageOf("/verify-email")).toBeNull();
    expect(pageLanguageOf("/en")).toBeNull();
    expect(pageLanguageOf("/dex")).toBeNull();
  });

  it("can be opened by everyone", () => {
    expect(isOpenRoute("/de")).toBe(true);
    expect(isOpenRoute("/de/exercises/12-kniebeuge")).toBe(true);
    expect(isOpenRoute("/verify-email")).toBe(true);
    expect(isOpenRoute("/home")).toBe(false);
  });

  it("have English without a prefix", () => {
    expect(localizedPath("/", "en")).toBe("/");
    expect(localizedPath("/exercises/12-squat", "en")).toBe("/exercises/12-squat");
    expect(localizedPath("/", "de")).toBe("/de");
    expect(localizedPath("/exercises", "de")).toBe("/de/exercises");
  });
});
