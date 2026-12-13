// The code the service worker runs besides scripts/sw/worker.js: bundled by scripts/generate-sw.mjs into public/sw.js
// as the global `gym2Background`. Everything it imports must work without window, document and localStorage.

export { userIdOfBackgroundPushTag } from "./background-sync";
export { backgroundPush } from "@/lib/sync/background-push";
