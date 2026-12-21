import { t } from "@/lib/i18n";

import { type ErrorParams, reasonMessage } from "./error-reasons";

// Port of ios/Gym 2.0/Core/Networking/APIError.swift

type ApiErrorKind =
  /** The request never reached the server (offline, timeout, server or proxy down). */
  | "transport"
  /** The session cookie is missing, expired or was invalidated (401). The session store logs the user out. */
  | "unauthorized"
  /** The server answered with an error status. `code` is the backend's error class name, e.g. "EmailVerificationError". */
  | "server"
  /**
   * The backend retired the API version of this app (410), it only works again after an update. Not a `server` error,
   * so that the sync doesn't treat it as a rejected change and keeps the local changes.
   */
  | "updateRequired"
  /** The response body wasn't the expected JSON. */
  | "decoding"
  | "invalidResponse";

const DEFAULT_MESSAGES: Partial<Record<ApiErrorKind, string>> = {
  transport: t`Could not reach the server. Please check your internet connection.`,
  decoding: t`Received an unexpected response from the server.`,
  invalidResponse: t`Received an unexpected response from the server.`,
};

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  /** The HTTP status, null for transport, decoding and invalid response errors */
  readonly status: number | null;
  /** The backend's error class name (e.g. "ExerciseNotFoundError"), only for `server` errors */
  readonly code: string | null;
  /** For a rate limit (429) that says it: in how many seconds the request can be sent again (Retry-After) */
  readonly retryAfter: number | null;

  constructor(
    kind: ApiErrorKind,
    options: { message?: string; status?: number | null; code?: string | null; retryAfter?: number | null; cause?: unknown } = {},
  ) {
    super(options.message ?? DEFAULT_MESSAGES[kind] ?? t`Something went wrong.`, { cause: options.cause });
    this.name = "ApiError";
    this.kind = kind;
    this.status = options.status ?? (kind === "unauthorized" ? 401 : kind === "updateRequired" ? 410 : null);
    this.code = options.code ?? null;
    this.retryAfter = options.retryAfter ?? null;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/** The HTTP status of an ApiError, null otherwise */
export function errorStatus(error: unknown): number | null {
  return isApiError(error) ? error.status : null;
}

/**
 * A 4xx the server will answer the same way again (`Error.isRejection` in SyncService.swift). Timeouts and rate
 * limits are worth retrying later, transport errors anyway.
 */
export function isRejection(error: unknown): boolean {
  if (!isApiError(error) || error.kind !== "server" || error.status === null) return false;
  return error.status >= 400 && error.status < 500 && error.status !== 408 && error.status !== 429;
}

/** A message for the user for any error */
export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return t`Something went wrong.`;
}

/**
 * The error bodies the backend sends (APIErrorBody in Swift):
 * - app errors: {"error": "EmailVerificationError", "detail": "...", "reason": "...", "params": {"max": 25}}
 * - HTTPException: {"detail": "..."}, the session errors (401) with a "reason"
 * - validation errors (422): {"error": "RequestValidationError", "detail": [{"msg": "...", ...}], "reason": "..."}
 * - rate limits (429): {"error": "Rate limit exceeded: 5 per 1 minute", "reason": "too_many_requests"}
 * - AI rate limits (429): {"error": "AIRateLimitError", "detail": "...", "reason": "...", "retry_after": 30} and a
 *   Retry-After header
 * - retired API versions (410): {"error": "ApiVersionRetiredError", "detail": "...", "reason": "..."}
 * The "reason" (and its "params") is shown in the language of the app (reasonMessage), the English "detail" for a
 * reason this version doesn't know.
 */
interface ApiErrorBody {
  error?: string | null;
  detail?: string | { msg: string }[] | null;
  reason?: string | null;
  params?: ErrorParams | null;
}

export function parseErrorBody(body: unknown): { message: string | null; code: string | null } {
  if (!body || typeof body !== "object") return { message: null, code: null };
  const { error, detail, reason, params } = body as ApiErrorBody;
  const errorText = typeof error === "string" ? error : null;
  // Rate limit responses put their message into `error`, there is no code then
  const code = typeof detail === "string" || Array.isArray(detail) ? errorText : null;
  const reasonText = typeof reason === "string" ? reasonMessage(reason, params ?? {}) : null;
  return { message: reasonText ?? detailMessage(detail) ?? (code === null ? errorText : null), code };
}

function detailMessage(detail: ApiErrorBody["detail"]): string | null {
  if (typeof detail === "string") return detail;
  if (!Array.isArray(detail)) return null;
  // Pydantic prefixes custom validator messages with "Value error, "
  const message = detail
    .map((issue) => (typeof issue?.msg === "string" ? issue.msg.replaceAll("Value error, ", "") : ""))
    .filter(Boolean)
    .join("\n");
  return message || null;
}

const STATUS_TEXTS: Record<number, string> = {
  400: t`Bad Request`,
  401: t`Unauthorized`,
  403: t`Forbidden`,
  404: t`Not Found`,
  408: t`Request Timeout`,
  409: t`Conflict`,
  410: t`Gone`,
  413: t`Payload Too Large`,
  422: t`Unprocessable Content`,
  429: t`Too Many Requests`,
  500: t`Internal Server Error`,
  502: t`Bad Gateway`,
  503: t`Service Unavailable`,
  504: t`Gateway Timeout`,
};

/**
 * The seconds of a Retry-After header, which is a number of seconds or an HTTP date. Null without a usable one.
 * `now` is the time (ms since the epoch) the response arrived.
 */
export function parseRetryAfter(value: string | null, now = Date.now()): number | null {
  if (value === null || value.trim() === "") return null;
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  const date = Date.parse(trimmed);
  return Number.isNaN(date) ? null : Math.max(0, Math.ceil((date - now) / 1000));
}

/** Like HTTPURLResponse.localizedString(forStatusCode:).capitalized */
export function statusText(status: number): string {
  return STATUS_TEXTS[status] ?? t`HTTP Error ${status}`;
}
