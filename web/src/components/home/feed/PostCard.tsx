"use client";

import { Ellipsis, MessageCircle, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { HighlightedBody } from "@/components/ui/HighlightedBody";
import { Menu } from "@/components/ui/Menu";
import { ProfileIcon } from "@/components/ui/ProfileIcon";
import type { PostDTO } from "@/lib/api";
import { appLocale } from "@/lib/domain/format";
import { collapsedExercises } from "@/lib/domain/post";
import { formatDuration } from "@/lib/domain/stats";
import { profileHref } from "@/lib/domain/user-profile";
import { t } from "@/lib/i18n";
import type { Muscle } from "@/types/models";

const ACTION = "flex h-9 items-center gap-1.5 rounded-full px-3.5 text-subheadline font-medium tabular-nums transition-[background-color,box-shadow] active:opacity-70";

const formatPostDate = (date: string) => new Date(date).toLocaleString(appLocale(), { dateStyle: "medium", timeStyle: "short" });

/**
 * Port of PostView.swift, a posted workout: who did it, the body with its muscles, the notes and the exercises, with
 * the congrats and the comments below. `onRemove` takes the post back, only for the own posts.
 */
export function PostCard({
  post,
  primaryMuscles,
  secondaryMuscles,
  onCongratulate,
  onComment,
  onRemove,
}: {
  post: PostDTO;
  primaryMuscles: Muscle[];
  secondaryMuscles: Muscle[];
  onCongratulate: () => void;
  onComment: () => void;
  onRemove?: () => void;
}) {
  const [showsAllExercises, setShowsAllExercises] = useState(false);
  const { user, congratulated } = post;
  const collapsed = collapsedExercises(post.exercises);
  const exercises = showsAllExercises ? post.exercises : collapsed.shown;
  // The own profile isn't opened
  const href = onRemove ? undefined : profileHref(user.id, { kind: "home" });

  return (
    <article className="card flex flex-col gap-3.5 p-4" aria-label={`${user.username}, ${post.name}`}>
      <header className="flex items-center gap-2.5">
        <ProfileIcon
          hash={user.profileIconUrl}
          imageHash={user.profileImageUrl}
          size={42}
          color={user.schemeColor}
          href={href}
          label={href && t`Profile of ${user.username}`}
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-headline font-semibold">
            {href ? (
              <Link href={href} prefetch={false} className="active:opacity-70">
                {user.username}
              </Link>
            ) : (
              user.username
            )}
          </p>
          <p className="text-caption1 text-secondary-label">
            {formatPostDate(post.date)} · {formatDuration(post.duration)}
          </p>
        </div>
        {onRemove && (
          <Menu label={t`More`} items={[{ label: t`Remove post`, icon: Trash2, destructive: true, onSelect: onRemove }]}>
            <span className="flex size-9 items-center justify-center text-secondary-label">
              <Ellipsis size={20} aria-hidden />
            </span>
          </Menu>
        )}
      </header>

      <h3 className="text-title3 font-bold [overflow-wrap:anywhere]">{post.name}</h3>

      {primaryMuscles.length + secondaryMuscles.length > 0 && (
        <div className="flex h-[210px] justify-center">
          <HighlightedBody primaryMuscles={primaryMuscles} secondaryMuscles={secondaryMuscles} className="h-full" />
        </div>
      )}

      {post.notes && <p className="whitespace-pre-line text-subheadline [overflow-wrap:anywhere]">{post.notes}</p>}

      {exercises.length > 0 && (
        <div className="flex flex-col items-start gap-2 text-subheadline">
          <ul className="flex w-full flex-col gap-2">
            {exercises.map((exercise, index) => (
              <li key={index} className="flex gap-2.5">
                <span className="min-w-0 flex-1 truncate">{exercise.name}</span>
                <span className="shrink-0 text-secondary-label">{t`${exercise.sets} sets`}</span>
              </li>
            ))}
          </ul>
          {!showsAllExercises && collapsed.hidden > 0 && (
            <button type="button" className="text-app active:opacity-50" onClick={() => setShowsAllExercises(true)}>
              {t`Show ${collapsed.hidden} more exercises`}
            </button>
          )}
        </div>
      )}

      <footer className="flex gap-2.5 border-t border-separator pt-3.5">
        <button
          type="button"
          aria-label={t`Congratulate`}
          aria-pressed={congratulated}
          onClick={onCongratulate}
          className={`${ACTION} ${congratulated ? "bg-app/20 shadow-[inset_0_0_0_1.5px_var(--app-color)]" : "bg-field/40"}`}
        >
          {/* gray until it's pressed */}
          <span
            aria-hidden
            className={`transition-[scale,filter,opacity] duration-300 ease-[cubic-bezier(0.34,1.8,0.64,1)] motion-reduce:transition-none ${
              congratulated ? "scale-115" : "opacity-55 grayscale"
            }`}
          >
            💪
          </span>
          {post.congrats > 0 && <span>{post.congrats}</span>}
        </button>
        <button type="button" aria-label={t`Comments`} onClick={onComment} className={`${ACTION} bg-field/40`}>
          <MessageCircle size={17} aria-hidden />
          {post.comments > 0 && <span>{post.comments}</span>}
        </button>
      </footer>
    </article>
  );
}
