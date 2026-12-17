//
//  APIError.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 04.10.2026.
//

import Foundation

enum APIError: LocalizedError {
    /// The request never reached the server (offline, timeout, server down).
    case transport(URLError)
    /// The session cookie is missing, expired or was invalidated. The stored token has already been removed.
    case unauthorized(message: String)
    /// The server answered with an error status. `code` is the backend's error class name, e.g. "EmailVerificationError".
    case server(status: Int, code: String?, message: String)
    /// The user sent too many requests of a kind the backend limits per user (429 with a `retry_after`, e.g.
    /// "AIRateLimitError"). `message` explains the limit, the request can be sent again after `retryAfter` seconds.
    case rateLimited(code: String?, message: String, retryAfter: TimeInterval)
    /// The backend retired the API version of this app (410), it only works again after an update. Not a `.server`
    /// error, so that the sync doesn't treat it as a rejected change and keeps the local changes.
    case updateRequired(message: String)
    /// The response body didn't match the expected type.
    case decoding(Error)
    case invalidResponse

    var errorDescription: String? {
        switch self {
        case .transport:
            return String(localized: "Could not reach the server. Please check your internet connection.")
        case .unauthorized(let message), .server(_, _, let message), .rateLimited(_, let message, _), .updateRequired(let message):
            return message
        case .decoding, .invalidResponse:
            return String(localized: "Received an unexpected response from the server.")
        }
    }

    var status: Int? {
        switch self {
        case .unauthorized: return 401
        case .server(let status, _, _): return status
        case .rateLimited: return 429
        case .updateRequired: return 410
        default: return nil
        }
    }
}

/// The error bodies the backend sends:
/// - app errors: {"error": "EmailVerificationError", "detail": "...", "reason": "...", "params": {"max": 25}}
/// - HTTPException: {"detail": "..."}, the session errors (401) with a "reason"
/// - validation errors (422): {"error": "RequestValidationError", "detail": [{"msg": "...", ...}], "reason": "..."}
/// - rate limits (429): {"error": "Rate limit exceeded: 5 per 1 minute", "reason": "too_many_requests"}
/// - rate limits per user (429): {"error": "AIRateLimitError", "detail": "...", "reason": "...", "retry_after": 30}
/// - retired API versions (410): {"error": "ApiVersionRetiredError", "detail": "...", "reason": "..."}
/// The "reason" (and its "params") is shown in the language of the app (APIErrorReason), the English "detail" for a
/// reason this version doesn't know.
struct APIErrorBody: Decodable {
    let error: String?
    let detail: Detail?
    /// Why the request failed, e.g. "incorrect_password" (ErrorReason in backend/app/core/errors.py)
    let reason: String?
    /// The values of the text of the reason, e.g. ["max": 25]
    let params: [String: Param]?
    /// Seconds until a request over a limit per user can be sent again
    let retryAfter: Int?

    enum Param: Decodable, Equatable {
        case int(Int)
        case double(Double)
        case bool(Bool)
        case text(String)

        init(from decoder: Decoder) throws {
            let container = try decoder.singleValueContainer()
            if let value = try? container.decode(Int.self) {
                self = .int(value)
            } else if let value = try? container.decode(Double.self) {
                self = .double(value)
            } else if let value = try? container.decode(Bool.self) {
                self = .bool(value)
            } else {
                self = .text(try container.decode(String.self))
            }
        }

        var int: Int? {
            if case .int(let value) = self { value } else { nil }
        }

        var text: String? {
            if case .text(let value) = self { value } else { nil }
        }
    }

    enum Detail: Decodable {
        case message(String)
        case validation([ValidationIssue])

        init(from decoder: Decoder) throws {
            let container = try decoder.singleValueContainer()
            if let message = try? container.decode(String.self) {
                self = .message(message)
            } else {
                self = .validation(try container.decode([ValidationIssue].self))
            }
        }
    }

    struct ValidationIssue: Decodable {
        let msg: String
    }

    var message: String? {
        if let reason, let message = APIErrorReason.message(for: reason, params: params ?? [:]) {
            return message
        }
        switch detail {
        case .message(let message):
            return message
        case .validation(let issues):
            // Pydantic prefixes custom validator messages with "Value error, "
            return issues.map { $0.msg.replacingOccurrences(of: "Value error, ", with: "") }.joined(separator: "\n")
        case nil:
            return error
        }
    }

    /// The backend's error class name. Rate limit responses put their message into `error` instead.
    var code: String? {
        detail == nil ? nil : error
    }
}
