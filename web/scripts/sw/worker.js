// Written to public/sw.js by scripts/generate-sw.mjs, with the MANIFEST of the build, the functions of routes.mjs and
// the bundle of src/lib/pwa/sw-background.ts (`gym2Background`) in front of this code. See "PWA" in ARCHITECTURE.md.

/* global MANIFEST, findPage, fillTemplate, normalizePathname, imageHashOf, IMAGE_CACHE, CACHED_AT_HEADER, gym2Background */

const PRECACHE = `gym2-precache-${MANIFEST.version}`;
const LAZY_CACHE = `gym2-assets-${MANIFEST.lazy.version}`;

const assetUrls = new Set(MANIFEST.assets);
const lazyUrls = new Set(MANIFEST.lazy.urls);

// MARK: - Install

self.addEventListener("install", (event) => {
  event.waitUntil(precache());
});

async function precache() {
  const cache = await caches.open(PRECACHE);
  await Promise.all([
    ...MANIFEST.assets.map((url) => precacheAsset(cache, url)),
    ...MANIFEST.pages.map((page) => precachePage(cache, page)),
    precacheNotFound(cache),
  ]);
}

/** Files of /_next/static never change under the same URL, so they're taken from the previous version if possible */
async function precacheAsset(cache, url) {
  if (url.startsWith("/_next/static/")) {
    const previous = await caches.match(url, { ignoreVary: true });
    if (previous) return cache.put(url, previous);
  }
  const response = await fetch(url, { cache: "reload", credentials: "same-origin" });
  if (!response.ok) throw new Error(`Precaching ${url} failed: ${response.status}`);
  await cache.put(url, response);
}

async function precachePage(cache, page) {
  const response = await fetch(page.url, { cache: "reload", credentials: "same-origin" });
  if (!response.ok) {
    // A template can be refused by the page (e.g. notFound() for unknown values): that route doesn't work offline
    if (page.params.length > 0) return console.warn(`Precaching ${page.url} failed: ${response.status}`);
    throw new Error(`Precaching ${page.url} failed: ${response.status}`);
  }
  // A redirected response can't answer a navigation, a redirect to the same target can
  await cache.put(page.url, response.redirected ? Response.redirect(response.url, 307) : response);
}

async function precacheNotFound(cache) {
  try {
    const response = await fetch(MANIFEST.notFound, { cache: "reload", credentials: "same-origin" });
    if (response.status === 404) await cache.put(MANIFEST.notFound, response);
  } catch {
    // Only used for unknown pages offline
  }
}

// MARK: - Activate

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith("gym2-") && name !== PRECACHE && name !== LAZY_CACHE && name !== IMAGE_CACHE)
          .map((name) => caches.delete(name)),
      );
      // Pages are answered from the precache, so no request is started for them. Earlier versions enabled the preload:
      // its request fails offline, and nothing may depend on how the browser treats a failed preload.
      await self.registration.navigationPreload?.disable().catch(() => undefined);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
  // Sent by the page after it loaded: loads the large files that aren't needed to start the app
  if (event.data?.type === "CACHE_LAZY_ASSETS") event.waitUntil(cacheLazyAssets());
});

async function cacheLazyAssets() {
  const cache = await caches.open(LAZY_CACHE);
  for (const url of MANIFEST.lazy.urls) {
    if (await cache.match(url)) continue;
    try {
      const response = await fetch(url, { credentials: "same-origin" });
      if (response.ok) await cache.put(url, response);
    } catch {
      return; // offline, tried again with the next page load
    }
  }
}

// MARK: - Fetch

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (imageHashOf(url.pathname)) {
    event.respondWith(cachedImage(request, url.pathname));
    return;
  }
  // The rest of the backend: never cached by the worker
  if (url.pathname === "/api" || url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(navigation(request, url));
  } else if (assetUrls.has(url.pathname)) {
    // By path: Next.js adds a hash as query to the links of the icons
    event.respondWith(precached(request, url.pathname));
  } else if (lazyUrls.has(url.pathname)) {
    event.respondWith(lazyAsset(request, url.pathname));
  } else if (isPageData(request, url)) {
    event.respondWith(pageData(request));
  }
  // Everything else (unknown files) goes to the network as usual
});

/** How long a client-side navigation waits for the server before Next.js opens the precached page instead */
const PAGE_DATA_TIMEOUT_MS = 3_000;

/** The React Server Components payload of a client-side navigation or a prefetch (`RSC: 1`, `?_rsc=...`) */
function isPageData(request, url) {
  return request.headers.get("RSC") === "1" || url.searchParams.has("_rsc");
}

/**
 * The payloads come from the server (the pages with an id in the URL are rendered on demand). When one fails, Next.js
 * falls back to a full navigation, which the precache answers at once. So it fails right away offline, and after
 * PAGE_DATA_TIMEOUT_MS on a connection that doesn't answer (one bar, a captive portal), instead of waiting until the
 * browser gives up.
 */
async function pageData(request) {
  if (self.navigator.onLine === false) return Response.error();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PAGE_DATA_TIMEOUT_MS);
  try {
    return await fetch(request, { signal: controller.signal });
  } catch {
    return Response.error();
  } finally {
    clearTimeout(timer);
  }
}

async function precached(request, pathname) {
  const cached = await caches.match(pathname, { cacheName: PRECACHE, ignoreVary: true });
  return cached ?? fetch(request);
}

async function lazyAsset(request, pathname) {
  const cache = await caches.open(LAZY_CACHE);
  const cached = await cache.match(pathname);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) await cache.put(pathname, response.clone());
  return response;
}

/** Cache first: an image never changes under its hash. Only successful image responses are kept. */
async function cachedImage(request, pathname) {
  const cache = await caches.open(IMAGE_CACHE);
  const cached = await cache.match(pathname);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok && (response.headers.get("content-type") ?? "").startsWith("image/")) {
    const headers = new Headers(response.headers);
    headers.set(CACHED_AT_HEADER, String(Date.now()));
    const body = await response.clone().blob();
    await cache.put(pathname, new Response(body, { status: response.status, statusText: response.statusText, headers }));
  }
  return response;
}

/**
 * Cache first, like the files of the build: the precached page belongs to the precached chunks, opens without waiting
 * for a slow connection and doesn't depend on the network at all. A new deployment arrives as a new worker (see
 * "Updates" in ARCHITECTURE.md). Only what isn't a page of the app (or wasn't precached) goes to the server.
 */
async function navigation(request, url) {
  const page = await precachedPage(url);
  if (page) return page;
  try {
    return await fetch(request);
  } catch (error) {
    const notFound = await caches.match(MANIFEST.notFound, { cacheName: PRECACHE, ignoreVary: true });
    if (notFound) return notFound;
    throw error;
  }
}

/** The precached HTML of the page or a template filled with the values of the URL, undefined if there is none */
async function precachedPage(url) {
  const found = findPage(normalizePathname(url.pathname), MANIFEST.pages);
  if (!found) return undefined;
  const cache = await caches.open(PRECACHE);
  const cached = await cache.match(found.page.url, { ignoreVary: true });
  if (!cached || found.page.params.length === 0) return cached;
  // The body is text now: the headers of the transfer don't describe it anymore
  const headers = new Headers(cached.headers);
  for (const name of ["content-length", "content-encoding", "etag"]) headers.delete(name);
  return new Response(fillTemplate(await cached.text(), found.values), { status: cached.status, headers });
}

// MARK: - Background upload (lib/pwa/background-sync.ts, lib/sync/background-push.ts)

// Registered by a page that was hidden with changes that aren't on the server. The browser fires it once it has a
// connection, also with no page open, and fires it again later (a few times) when the promise rejects.
self.addEventListener("sync", (event) => {
  const userId = gym2Background.userIdOfBackgroundPushTag(event.tag);
  if (userId === null) return;
  event.waitUntil(
    gym2Background.backgroundPush(userId).then(
      (result) => console.info(`[sync] Background upload of ${event.tag}: ${result}`),
      (error) => {
        console.error(`[sync] Background upload of ${event.tag} failed`, error);
        // Without a last try left the changes wait for the next start of the app
        if (!event.lastChance) throw error;
      },
    ),
  );
});

// MARK: - Push notifications (lib/pwa/push.ts, PushService.swift)

// The payload of the backend: kind, title, body, badge (the unread messages), thread (`chat-<id>` or `friends`, a newer
// notification of the same thread replaces the older one) and chat_id, message_id or user_id.
self.addEventListener("push", (event) => {
  event.waitUntil(showPushNotification(event.data));
});

async function showPushNotification(data) {
  let payload = {};
  try {
    payload = data?.json() ?? {};
  } catch {
    // Not from the backend, shown with the defaults
  }
  const url = notificationUrl(payload);
  const tag = typeof payload.thread === "string" ? payload.thread : "gym2";
  if (Number.isInteger(payload.badge)) await self.navigator.setAppBadge?.(payload.badge).catch(() => undefined);
  await self.registration.showNotification(typeof payload.title === "string" ? payload.title : "Gym 2.0", {
    body: typeof payload.body === "string" ? payload.body : "",
    tag,
    renotify: true,
    icon: "/icons/icon-192.png",
    data: { url },
  });
  // The chat is open in the window the user is looking at, it shows the message already. Every push has to show a
  // notification (browsers end the subscription otherwise), so it is closed right away instead.
  const windows = await self.clients.matchAll({ type: "window" });
  if (windows.some((client) => client.focused && new URL(client.url).pathname === url)) {
    for (const notification of await self.registration.getNotifications({ tag })) notification.close();
  }
}

/**
 * The page a notification opens: its chat, the friends of a friend request, Home for a friend working out, the workout
 * of the reminder to end it (the workout tab opens it, see app/workout/page.tsx) or the chats
 */
function notificationUrl(payload) {
  if (Number.isInteger(payload.chat_id)) return `/chat/${payload.chat_id}`;
  if (payload.kind === "friend_request" || payload.kind === "friend_accepted") return "/chat/friends";
  if (payload.kind === "friend_workout") return "/home";
  if (payload.kind === "workout_reminder" && Number.isInteger(payload.workout_id)) return `/workout?reminded=${payload.workout_id}`;
  return "/chat";
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url;
  event.waitUntil(openNotification(typeof url === "string" ? url : "/chat"));
});

/** In a window of the app that is open already (it navigates itself, see PushNotifications.tsx), otherwise a new one */
async function openNotification(url) {
  const windows = await self.clients.matchAll({ type: "window" });
  const client = windows.find((window) => window.focused) ?? windows[0];
  if (!client) {
    await self.clients.openWindow(url);
    return;
  }
  await client.focus();
  client.postMessage({ type: "OPEN_URL", url });
}
