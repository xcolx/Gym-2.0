"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { errorMessage, postApi, type PostAuthor, type PostDTO } from "@/lib/api";
import { withCongratulated } from "@/lib/domain/post";
import { t } from "@/lib/i18n";
import { NotFoundError, removePost, unpushedRemovedPostIds } from "@/lib/repo";
import { useSyncState } from "@/lib/sync/state";

const PAGE_SIZE = 20;
/** The most the server returns at once */
const MAX_PAGE_SIZE = 50;

export interface Feed {
  /** Null until they were loaded */
  posts: PostDTO[] | null;
  nextCursor: string | null;
  /** Why the last load failed */
  error: string | null;
}

const EMPTY: Feed = { posts: null, nextCursor: null, error: null };

/** Without the own posts that were taken back but aren't pushed yet */
async function visiblePosts(posts: PostDTO[], author: PostAuthor): Promise<PostDTO[]> {
  if (author !== "me") return posts;
  const removed = await unpushedRemovedPostIds();
  return posts.filter((post) => !removed.has(post.workoutId));
}

/** Port of FeedViewModel.swift: the posts below Home. Only loaded online and never stored. */
export function useFeed() {
  const [author, setAuthor] = useState<PostAuthor>("friends");
  const [feeds, setFeeds] = useState<Record<PostAuthor, Feed>>({ friends: EMPTY, me: EMPTY });
  const [actionError, setActionError] = useState<string | null>(null);
  const feed = feeds[author];

  const latest = useRef(feeds);
  useEffect(() => {
    latest.current = feeds;
  });
  /** The congrats being sent */
  const busyIds = useRef(new Set<number>());
  const loadingCursor = useRef<string | null>(null);

  const change = useCallback((author: PostAuthor, update: (feed: Feed) => Feed) => {
    setFeeds((feeds) => ({ ...feeds, [author]: update(feeds[author]) }));
  }, []);

  /** Loads the newest posts again, about as many as are shown so the scroll position stays */
  const refresh = useCallback(async (author: PostAuthor) => {
    const limit = Math.min(Math.max(latest.current[author].posts?.length ?? 0, PAGE_SIZE), MAX_PAGE_SIZE);
    try {
      const page = await postApi.posts(author, null, limit);
      const posts = await visiblePosts(page.posts, author);
      change(author, () => ({ posts, nextCursor: page.nextCursor, error: null }));
    } catch (error) {
      change(author, (feed) => ({ ...feed, error: errorMessage(error) }));
    }
  }, [change]);

  // An own post shows up once the sync pushed it
  const { lastSyncDate } = useSyncState();
  const lastSync = author === "me" ? lastSyncDate?.getTime() : undefined;
  useEffect(() => {
    // Loaded once the page is shown, and again whenever it's opened again
    const load = () => {
      if (document.visibilityState === "visible") void refresh(author);
    };
    load();
    document.addEventListener("visibilitychange", load);
    return () => document.removeEventListener("visibilitychange", load);
  }, [author, lastSync, refresh]);

  /** Called when the end of the posts is shown */
  const loadMore = useCallback(async () => {
    const cursor = latest.current[author].nextCursor;
    if (cursor === null || loadingCursor.current === cursor) return;
    loadingCursor.current = cursor;
    try {
      const page = await postApi.posts(author, cursor, PAGE_SIZE);
      const posts = await visiblePosts(page.posts, author);
      change(author, (feed) => {
        // Loaded again in the meantime
        if (feed.nextCursor !== cursor) return feed;
        const known = new Set(feed.posts?.map((post) => post.workoutId));
        return {
          posts: [...(feed.posts ?? []), ...posts.filter((post) => !known.has(post.workoutId))],
          nextCursor: page.nextCursor,
          error: null,
        };
      });
    } catch (error) {
      change(author, (feed) => ({ ...feed, error: errorMessage(error) }));
    } finally {
      loadingCursor.current = null;
    }
  }, [author, change]);

  /** After an error: the next posts if there are more, otherwise all again */
  const retry = () => (feed.posts !== null && feed.nextCursor !== null ? loadMore() : refresh(author));

  const updatePost = useCallback((id: number, update: (post: PostDTO) => PostDTO) => {
    const updated = (feed: Feed): Feed => ({
      ...feed,
      posts: feed.posts?.map((post) => (post.workoutId === id ? update(post) : post)) ?? null,
    });
    setFeeds((feeds) => ({ friends: updated(feeds.friends), me: updated(feeds.me) }));
  }, []);

  /** Lights up the biceps right away, undone if the server refuses it */
  const toggleCongrats = async ({ workoutId, congratulated }: PostDTO) => {
    if (busyIds.current.has(workoutId)) return;
    busyIds.current.add(workoutId);
    updatePost(workoutId, (post) => withCongratulated(post, !congratulated));
    try {
      await postApi.setCongratulated(!congratulated, workoutId);
    } catch (error) {
      updatePost(workoutId, (post) => withCongratulated(post, congratulated));
      setActionError(errorMessage(error));
    } finally {
      busyIds.current.delete(workoutId);
    }
  };

  const setCommentCount = useCallback(
    (workoutId: number, comments: number) => updatePost(workoutId, (post) => ({ ...post, comments })),
    [updatePost],
  );

  /** Takes an own post back. The workout stays, the sync pushes that it isn't posted anymore. */
  const remove = async ({ workoutId }: PostDTO) => {
    try {
      await removePost(workoutId);
      change("me", (feed) => ({ ...feed, posts: feed.posts?.filter((post) => post.workoutId !== workoutId) ?? null }));
    } catch (error) {
      setActionError(error instanceof NotFoundError ? t`This workout doesn't exist anymore.` : errorMessage(error));
    }
  };

  return {
    author,
    setAuthor,
    feed,
    loadMore,
    retry,
    toggleCongrats,
    setCommentCount,
    remove,
    actionError,
    closeActionError: () => setActionError(null),
  };
}
