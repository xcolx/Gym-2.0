// The page data and background upload handlers of the service worker (scripts/sw/worker.js), run with a fake worker
// scope

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { imageHashOf } from "../../../scripts/sw/routes.mjs";
import { userIdOfBackgroundPushTag } from "./background-sync";

type Event = { waitUntil: (promise: Promise<unknown>) => void; respondWith: (response: Promise<Response>) => void } & Record<
  string,
  unknown
>;
type Listener = (event: Event) => void;

const workerSource = readFileSync(join(__dirname, "../../../scripts/sw/worker.js"), "utf8");

let listeners: Record<string, Listener>;
let navigator: { onLine: boolean };
const background = {
  userIdOfBackgroundPushTag,
  backgroundPush: vi.fn(async (userId: number) => (userId > 0 ? "pushed" : "nothingToPush")),
};

beforeEach(() => {
  vi.useFakeTimers();
  listeners = {};
  navigator = { onLine: true };
  background.backgroundPush.mockClear();
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  const scope = {
    addEventListener: (type: string, listener: Listener) => (listeners[type] = listener),
    location: { origin: "https://gym.test" },
    navigator,
  };
  const manifest = { version: "test", assets: [], pages: [], lazy: { version: "test", urls: [] } };
  new Function("self", "MANIFEST", "imageHashOf", "gym2Background", workerSource)(scope, manifest, imageHashOf, background);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** The response the worker answers with, undefined if it leaves the request to the browser */
function fetchEvent(path: string, headers: Record<string, string> = {}): Promise<Response> | undefined {
  let response: Promise<Response> | undefined;
  listeners.fetch({
    request: { method: "GET", url: `https://gym.test${path}`, mode: "cors", headers: new Headers(headers) },
    respondWith: (promise) => (response = promise),
    waitUntil: () => {},
  });
  return response;
}

describe("page data (React Server Components payloads)", () => {
  it("passes them through while the server answers", async () => {
    const answer = new Response("payload");
    vi.stubGlobal("fetch", vi.fn(async () => answer));
    expect(await fetchEvent("/stats?_rsc=abc")).toBe(answer);
    expect(await fetchEvent("/workout/active/1", { RSC: "1" })).toBe(answer);
  });

  it("fails right away offline, so Next.js opens the precached page", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    navigator.onLine = false;
    const response = await fetchEvent("/stats?_rsc=abc");
    expect(response?.type).toBe("error");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("fails after 3 seconds on a connection that doesn't answer", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_request: unknown, init: { signal: AbortSignal }) =>
          new Promise((_resolve, reject) => init.signal.addEventListener("abort", () => reject(new Error("aborted")))),
      ),
    );
    let response: Response | undefined;
    void fetchEvent("/stats?_rsc=abc")?.then((answer) => (response = answer));
    await vi.advanceTimersByTimeAsync(2_999);
    expect(response).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    expect(response?.type).toBe("error");
  });

  it("leaves other requests alone", () => {
    expect(fetchEvent("/api/v1/users/me")).toBeUndefined();
    expect(fetchEvent("/unknown.txt")).toBeUndefined();
  });
});

describe("background upload", () => {
  async function sync(tag: string, lastChance = false): Promise<unknown> {
    let done: Promise<unknown> | undefined;
    listeners.sync({ tag, lastChance, waitUntil: (promise) => (done = promise), respondWith: () => {} });
    return done;
  }

  it("uploads the changes of the user of the tag", async () => {
    await sync("gym2-push-42");
    expect(background.backgroundPush).toHaveBeenCalledExactlyOnceWith(42);
  });

  it("ignores other tags", async () => {
    expect(await sync("something-else")).toBeUndefined();
    expect(background.backgroundPush).not.toHaveBeenCalled();
  });

  it("fails so the browser tries again, except for the last try", async () => {
    background.backgroundPush.mockRejectedValueOnce(new Error("offline"));
    await expect(sync("gym2-push-42")).rejects.toThrow("offline");
    background.backgroundPush.mockRejectedValueOnce(new Error("offline"));
    await expect(sync("gym2-push-42", true)).resolves.toBeUndefined();
  });
});
