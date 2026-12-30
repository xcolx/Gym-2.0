//
//  FeedViewModelsTests.swift
//  Gym 2.0Tests
//
//  Created by Colin Rüegg on 30.12.2026.
//
//  The posts on Home with their congrats and comments, and when an ended workout is posted
//

import Foundation
import SwiftData
import Testing
@testable import Gym_2_0

@MainActor
@Suite struct FeedViewModelsTests {

    let store: TestStore
    let service = FakePostService()

    init() throws {
        store = try TestStore()
    }

    func feedModel() -> FeedViewModel {
        FeedViewModel(postService: service, workouts: WorkoutRepository(context: store.context))
    }

    func ids(_ model: FeedViewModel) -> [Int]? {
        model.feed.posts?.map(\.id)
    }

    // MARK: - FeedViewModel

    @Test func startsWithThePostsOfTheFriendsAndLoadsTheNextPages() async {
        service.pages = [
            nil: PostListDTO(posts: [postDTO(workoutId: 5), postDTO(workoutId: 4)], nextCursor: "a"),
            // the 4 moved to the next page, since a newer one was posted
            "a": PostListDTO(posts: [postDTO(workoutId: 4), postDTO(workoutId: 3)], nextCursor: nil),
        ]
        let model = feedModel()
        #expect(model.author == .friends)
        #expect(model.feed.posts == nil)

        await model.refresh()
        #expect(ids(model) == [5, 4])
        await model.loadMore()
        #expect(ids(model) == [5, 4, 3])
        #expect(model.feed.nextCursor == nil)
        await model.loadMore()

        #expect(service.loads.map(\.cursor) == [nil, "a"])
        #expect(service.loads.allSatisfy { $0.author == .friends })
    }

    @Test func keepsTheOwnPostsApart() async {
        service.pages = [nil: PostListDTO(posts: [postDTO(workoutId: 5)], nextCursor: nil)]
        let model = feedModel()
        await model.refresh()

        model.author = .me
        #expect(model.feed.posts == nil)
        await model.refresh()

        #expect(service.loads.map(\.author) == [.friends, .me])
    }

    @Test func keepsThePostsWhenLoadingThemAgainFails() async {
        service.pages = [nil: PostListDTO(posts: [postDTO(workoutId: 5)], nextCursor: nil)]
        let model = feedModel()
        await model.refresh()

        service.failure = serverError(500)
        await model.refresh()
        #expect(ids(model) == [5])
        #expect(model.feed.error != nil)

        service.failure = nil
        await model.retry()
        #expect(model.feed.error == nil)
    }

    @Test func lightsUpTheCongratsAndUndoesItAfterAnError() async {
        service.pages = [nil: PostListDTO(posts: [postDTO(workoutId: 5, congrats: 2)], nextCursor: nil)]
        let model = feedModel()
        await model.refresh()

        await model.toggleCongrats(model.feed.posts![0])
        #expect(model.feed.posts![0].congratulated)
        #expect(model.feed.posts![0].congrats == 3)

        service.failure = serverError(404, code: "post_not_found")
        await model.toggleCongrats(model.feed.posts![0])
        #expect(model.feed.posts![0].congratulated)
        #expect(model.feed.posts![0].congrats == 3)
        #expect(model.errorMessage != nil)
        #expect(service.congrats.map(\.congratulated) == [true, false])
    }

    @Test func takesAnOwnPostBackAndHidesItUntilThatIsPushed() async {
        let workout = store.workout(serverId: 5)
        workout.post = true
        service.pages = [nil: PostListDTO(posts: [postDTO(workoutId: 5, userId: 1), postDTO(workoutId: 4, userId: 1)], nextCursor: nil)]
        let model = feedModel()
        model.author = .me
        await model.refresh()

        model.remove(model.feed.posts![0])

        #expect(workout.post == false)
        #expect(workout.syncState == .updated)
        #expect(ids(model) == [4])
        // the server still returns it
        await model.refresh()
        #expect(ids(model) == [4])

        // posted again on another device
        workout.syncState = .synced
        await model.refresh()
        #expect(ids(model) == [5, 4])
    }

    // MARK: - CommentsViewModel

    @Test func addsATrimmedCommentAndTellsTheCount() async {
        service.storedComments = [commentDTO(id: 1)]
        var count = 0
        let model = CommentsViewModel(post: postDTO(workoutId: 5), currentUserId: 1, postService: service) { count = $0 }
        await model.load()
        #expect(count == 1)

        model.text = "   "
        #expect(!model.canSend)
        model.text = " Strong! \n"
        await model.send()

        #expect(service.added.map(\.content) == ["Strong!"])
        #expect(model.comments?.map(\.content) == ["Nice", "Strong!"])
        #expect(model.text.isEmpty)
        #expect(count == 2)
    }

    @Test func sendsACommentAgainWithTheSameUUIDAfterAnError() async {
        let model = CommentsViewModel(post: postDTO(workoutId: 5), currentUserId: 1, postService: service) { _ in }
        model.text = "Strong!"
        service.failure = serverError(500)
        await model.send()
        #expect(model.text == "Strong!")
        #expect(model.errorMessage != nil)

        service.failure = nil
        await model.send()
        model.text = "Strong!"
        await model.send()

        #expect(service.added.count == 3)
        #expect(service.added[0].clientUuid == service.added[1].clientUuid)
        #expect(service.added[1].clientUuid != service.added[2].clientUuid)
    }

    @Test func limitsTheLengthLikeTheServer() {
        let model = CommentsViewModel(post: postDTO(workoutId: 5), currentUserId: 1, postService: service) { _ in }
        model.text = String(repeating: "a", count: NewComment.maxLength)
        #expect(model.canSend)
        model.text += "a"
        #expect(!model.canSend)
    }

    @Test func deletesOwnCommentsAndAllOnAnOwnPost() async {
        service.storedComments = [commentDTO(id: 1, userId: 2), commentDTO(id: 2, userId: 1)]
        let friendsPost = CommentsViewModel(post: postDTO(workoutId: 5), currentUserId: 1, postService: service) { _ in }
        #expect(service.storedComments.map(friendsPost.canDelete) == [false, true])

        var count = 0
        let ownPost = CommentsViewModel(post: postDTO(workoutId: 5, userId: 1), currentUserId: 1, postService: service) { count = $0 }
        #expect(service.storedComments.map(ownPost.canDelete) == [true, true])
        await ownPost.load()
        // already deleted on another device
        service.failure = serverError(404, code: "comment_not_found")
        await ownPost.delete(service.storedComments[0])
        #expect(ownPost.comments?.map(\.id) == [2])
        #expect(count == 1)
        #expect(ownPost.errorMessage == nil)
    }

    // MARK: - PostPrompt

    @Test func asksUnlessTheWorkoutsArePostedAutomaticallyOrNeverWasPicked() {
        let workout = store.workout()
        #expect(PostPrompt.decision(for: workout, autoPost: false, asks: true) == .ask)
        #expect(PostPrompt.decision(for: workout, autoPost: false, asks: false) == .nothing)
        #expect(PostPrompt.decision(for: workout, autoPost: true, asks: true) == .post)
        // the setting counts more than "Never" on this device
        #expect(PostPrompt.decision(for: workout, autoPost: true, asks: false) == .post)

        workout.post = false
        #expect(PostPrompt.decision(for: workout, autoPost: false, asks: true) == .ask)
        // a posted workout that was continued
        workout.post = true
        #expect(PostPrompt.decision(for: workout, autoPost: false, asks: true) == .nothing)
    }
}
