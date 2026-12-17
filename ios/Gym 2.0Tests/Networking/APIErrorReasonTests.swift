import Foundation
import Testing
@testable import Gym_2_0

struct APIErrorReasonTests {
    /// The values of ErrorReason in backend/app/core/errors.py
    static func backendReasons() throws -> [String] {
        let root = URL(fileURLWithPath: #filePath)
            .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
        let source = try String(contentsOf: root.appending(path: "backend/app/core/errors.py"), encoding: .utf8)
        let start = try #require(source.range(of: "class ErrorReason"))
        let end = try #require(source.range(of: "\nclass ", range: start.upperBound..<source.endIndex))
        return source[start.upperBound..<end.lowerBound]
            .matches(of: /\n    [A-Z_]+ = "(\w+)"/)
            .map { String($0.output.1) }
    }

    /// A value for every param a reason has
    static let params: [String: APIErrorBody.Param] = [
        "max": .int(25), "min": .int(8), "count": .int(2), "days": .int(28), "seconds": .int(30),
        "provider": .text("Apple"), "period": .text("hour"), "setting": .text("language"), "metric": .text("reps"),
    ]

    @Test func everyReasonOfTheBackendHasAText() throws {
        let reasons = try Self.backendReasons()
        #expect(reasons.count > 100)
        let missing = reasons.filter { APIErrorReason.message(for: $0, params: Self.params) == nil }
        #expect(missing == [])
    }

    @Test func fillsTheParams() {
        #expect(APIErrorReason.message(for: "password_length", params: Self.params)
            == String(localized: "The password must have between \(8) and \(25) characters."))
        #expect(APIErrorReason.message(for: "login_provider_unavailable", params: Self.params)
            == String(localized: "Logging in with \("Apple") is not available yet."))
    }

    @Test func describesTheAIRateLimitLikeTheBackend() {
        func message(_ count: Int, _ period: String, _ seconds: Int) -> String? {
            APIErrorReason.message(
                for: "ai_rate_limit", params: ["count": .int(count), "period": .text(period), "seconds": .int(seconds)]
            )
        }
        #expect(message(1, "seconds", 30) == "You can send one message to Gym-AI every 30 seconds.")
        #expect(message(10, "hour", 3600) == "You can send 10 messages to Gym-AI per hour.")
        #expect(message(50, "day", 86400) == "You can send 50 messages to Gym-AI per day.")
        #expect(message(1, "week", 604800) == nil)
    }
}
