"use client";

import { BicepsFlexed, WifiOff, type LucideIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { ActionSheet } from "@/components/ui/ActionSheet";
import { MessageAlert } from "@/components/ui/Alert";
import { AppColorSegmentedPicker } from "@/components/ui/AppColorSegmentedPicker";
import { Spinner } from "@/components/ui/controls";
import type { PostAuthor, PostDTO } from "@/lib/api";
import { t } from "@/lib/i18n";
import type { Muscle } from "@/types/models";
import { CommentsSheet } from "./CommentsSheet";
import { PostCard } from "./PostCard";
import { useFeed } from "./use-feed";

const AUTHORS: readonly PostAuthor[] = ["friends", "me"];

/**
 * Port of FeedView.swift: a picker between the posted workouts of the friends and the own ones, then the posts, the
 * newest first. More are loaded at the end.
 */
export function FeedSection({ muscles }: { muscles: Muscle[] }) {
  const { author, setAuthor, feed, loadMore, retry, toggleCongrats, setCommentCount, remove, actionError, closeActionError } = useFeed();
  const [commentedPost, setCommentedPost] = useState<PostDTO | null>(null);
  const [postToRemove, setPostToRemove] = useState<PostDTO | null>(null);
  const musclesById = useMemo(() => new Map(muscles.map((muscle) => [muscle.serverId, muscle])), [muscles]);
  const musclesOf = (ids: number[]) => ids.flatMap((id) => musclesById.get(id) ?? []);
  const { posts, nextCursor, error } = feed;

  return (
    <section className="flex flex-col gap-4 px-4 pb-6" aria-label={t`Posts`}>
      <AppColorSegmentedPicker
        options={AUTHORS}
        selection={author}
        onChange={setAuthor}
        title={(option) => (option === "friends" ? t`Friends` : t`My posts`)}
        label={t`Posts`}
      />
      {posts?.length === 0 && nextCursor === null && (
        <FeedMessage
          icon={BicepsFlexed}
          text={
            author === "friends"
              ? t`Workouts your friends post appear here.`
              : t`You haven't posted a workout yet. You can post one when you finish it.`
          }
        />
      )}
      {posts?.map((post) => (
        <PostCard
          key={post.workoutId}
          post={post}
          primaryMuscles={musclesOf(post.primaryMuscleIds)}
          secondaryMuscles={musclesOf(post.secondaryMuscleIds)}
          onCongratulate={() => void toggleCongrats(post)}
          onComment={() => setCommentedPost(post)}
          onRemove={author === "me" ? () => setPostToRemove(post) : undefined}
        />
      ))}
      {error !== null ? (
        <FeedMessage icon={WifiOff} text={error} onRetry={() => void retry()} />
      ) : posts === null ? (
        <div className="flex justify-center py-8">
          <Spinner />
        </div>
      ) : (
        nextCursor !== null && <NextPage key={nextCursor} onShow={loadMore} />
      )}

      {commentedPost && (
        <CommentsSheet
          post={commentedPost}
          onClose={() => setCommentedPost(null)}
          onCount={(count) => setCommentCount(commentedPost.workoutId, count)}
        />
      )}
      <ActionSheet
        open={postToRemove !== null}
        title={t`Remove the post?`}
        message={t`Your friends don't see it anymore. The workout stays in your stats.`}
        buttons={[
          {
            label: t`Remove post`,
            destructive: true,
            onSelect: () => {
              if (postToRemove) void remove(postToRemove);
            },
          },
        ]}
        onClose={() => setPostToRemove(null)}
      />
      <MessageAlert title={t`Something went wrong`} message={actionError} onClose={closeActionError} />
    </section>
  );
}

/** Why there are no posts, with a button to load them again after an error */
function FeedMessage({ icon: Icon, text, onRetry }: { icon: LucideIcon; text: string; onRetry?: () => void }) {
  return (
    <div className="card flex flex-col items-center gap-2.5 p-6 text-center text-subheadline text-secondary-label">
      <Icon size={24} aria-hidden />
      <p>{text}</p>
      {onRetry && (
        <button type="button" className="font-medium text-app active:opacity-50" onClick={onRetry}>
          {t`Try again`}
        </button>
      )}
    </div>
  );
}

/** The spinner at the end of the posts, which loads the next ones shortly before it's visible */
function NextPage({ onShow }: { onShow: () => Promise<void> }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => entries.some((entry) => entry.isIntersecting) && void onShow(), {
      rootMargin: "400px",
    });
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [onShow]);
  return (
    <div ref={ref} className="flex justify-center py-4">
      <Spinner />
    </div>
  );
}
