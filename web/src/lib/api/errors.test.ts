import { describe, expect, it } from "vitest";

import { keysToCamelCase, keysToSnakeCase } from "./case";
import { ApiError, isRejection, parseErrorBody, parseRetryAfter } from "./errors";

describe("key conversion", () => {
  it("converts responses to camelCase", () => {
    expect(keysToCamelCase({ client_uuid: "x", members: [{ user_id: 1, last_read_message_id: 2 }], public: true })).toEqual({
      clientUuid: "x",
      members: [{ userId: 1, lastReadMessageId: 2 }],
      public: true,
    });
  });

  it("converts requests to snake_case and leaves out nulls like Swift's Encodable", () => {
    const date = new Date(Date.UTC(2026, 9, 15, 8, 30));
    expect(
      keysToSnakeCase({ clientUuid: "x", inProgress: false, reps: null, name: undefined, date, exercises: [{ exerciseId: 1 }] }),
    ).toEqual({ client_uuid: "x", in_progress: false, date: "2026-10-15T08:30:00.000Z", exercises: [{ exercise_id: 1 }] });
  });
});

describe("error bodies", () => {
  it("reads app errors, HTTP exceptions, validation errors and rate limits", () => {
    expect(parseErrorBody({ error: "EmailVerificationError", detail: "Verify first" })).toEqual({
      message: "Verify first",
      code: "EmailVerificationError",
    });
    expect(parseErrorBody({ detail: "Not authenticated" })).toEqual({ message: "Not authenticated", code: null });
    expect(parseErrorBody({ detail: [{ msg: "Value error, Bad name" }, { msg: "Too long" }] })).toEqual({
      message: "Bad name\nToo long",
      code: null,
    });
    expect(parseErrorBody({ error: "Rate limit exceeded: 5 per 1 minute" })).toEqual({
      message: "Rate limit exceeded: 5 per 1 minute",
      code: null,
    });
    expect(parseErrorBody("<html>")).toEqual({ message: null, code: null });
  });

  it("shows the reason in the language of the app instead of the detail", () => {
    expect(parseErrorBody({ error: "PermissionDeniedError", detail: "Wrong.", reason: "incorrect_password" })).toEqual({
      message: "Incorrect password.",
      code: "PermissionDeniedError",
    });
    expect(parseErrorBody({ detail: "Long.", reason: "group_name_too_long", params: { max: 25 } }).message).toBe(
      "The group name can have at most 25 characters.",
    );
    expect(parseErrorBody({ error: "Rate limit exceeded: 5 per 1 minute", reason: "too_many_requests" })).toEqual({
      message: "Too many requests. Please wait a moment and try again.",
      code: null,
    });
    // A reason of a newer backend, or one without its params, shows the detail
    expect(parseErrorBody({ detail: "Something new.", reason: "something_new" }).message).toBe("Something new.");
    expect(parseErrorBody({ detail: "Long.", reason: "group_name_too_long" }).message).toBe("Long.");
  });

  it("treats 4xx except timeouts and rate limits as rejections", () => {
    expect(isRejection(new ApiError("server", { status: 400 }))).toBe(true);
    expect(isRejection(new ApiError("server", { status: 404 }))).toBe(true);
    expect(isRejection(new ApiError("server", { status: 408 }))).toBe(false);
    expect(isRejection(new ApiError("server", { status: 429 }))).toBe(false);
    expect(isRejection(new ApiError("server", { status: 500 }))).toBe(false);
    expect(isRejection(new ApiError("transport"))).toBe(false);
    expect(isRejection(new ApiError("updateRequired"))).toBe(false);
    expect(new ApiError("updateRequired").status).toBe(410);
  });
});

describe("parseRetryAfter", () => {
  it("reads seconds and HTTP dates", () => {
    const now = Date.parse("2026-12-04T10:00:00Z");
    expect(parseRetryAfter("30", now)).toBe(30);
    expect(parseRetryAfter("Fri, 04 Dec 2026 10:01:30 GMT", now)).toBe(90);
    expect(parseRetryAfter("Fri, 04 Dec 2026 09:59:00 GMT", now)).toBe(0);
    expect(parseRetryAfter(null, now)).toBeNull();
    expect(parseRetryAfter("soon", now)).toBeNull();
  });
});
