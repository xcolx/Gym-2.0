import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { LAST_UPDATED as PRIVACY_LAST_UPDATED } from "./PrivacyPolicy";
import { LAST_UPDATED as TERMS_LAST_UPDATED } from "./TermsOfUse";

const backend = readFileSync(resolve(__dirname, "../../../../backend/app/core/legal.py"), "utf8");

/** The date of a constant like `TOS_UPDATED_AT = datetime(2026, 11, 17, 11, tzinfo=UTC)`, as the documents state it */
function backendDate(constant: string): string {
  const match = new RegExp(`^${constant} = datetime\\((\\d+), (\\d+), (\\d+)`, "m").exec(backend);
  if (!match) throw new Error(`${constant} not found in backend/app/core/legal.py`);
  const [year, month, day] = match.slice(1).map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-US", {
    dateStyle: "long",
    timeZone: "UTC",
  });
}

// Users are only asked to accept a new version if the backend knows its date
describe("the dates of the legal documents", () => {
  it("match the ones of the backend", () => {
    expect(backendDate("TOS_UPDATED_AT")).toBe(TERMS_LAST_UPDATED);
    expect(backendDate("PRIVACY_UPDATED_AT")).toBe(PRIVACY_LAST_UPDATED);
  });
});
