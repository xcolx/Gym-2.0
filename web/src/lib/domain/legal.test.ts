import { describe, expect, it } from "vitest";

import { outdatedDocuments } from "./legal";

const documents = { tosUpdatedAt: "2026-11-17T00:00:00+00:00", privacyUpdatedAt: "2026-12-11T00:00:00+00:00" };

describe("outdatedDocuments", () => {
  it("is null once both were accepted after their last update", () => {
    const user = { acceptedTos: "2026-11-17T00:00:00+00:00", acceptedPrivacy: "2026-12-11T08:30:00.123456+00:00" };
    expect(outdatedDocuments(documents, user)).toBeNull();
  });

  it("names only the document that was updated since", () => {
    const acceptedAt = "2026-12-01T10:00:00+00:00";
    expect(outdatedDocuments(documents, { acceptedTos: acceptedAt, acceptedPrivacy: acceptedAt })).toEqual({
      tos: false,
      privacy: true,
    });
  });

  it("needs both if no acceptance is recorded", () => {
    expect(outdatedDocuments(documents, { acceptedTos: null, acceptedPrivacy: null })).toEqual({ tos: true, privacy: true });
  });

  it("compares the times, not their text", () => {
    // 23:30 UTC the day before
    const user = { acceptedTos: "2026-11-17T00:30:00+01:00", acceptedPrivacy: "2026-12-12T00:00:00+00:00" };
    expect(outdatedDocuments(documents, user)).toEqual({ tos: true, privacy: false });
  });
});
