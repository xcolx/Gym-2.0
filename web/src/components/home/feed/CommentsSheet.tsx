"use client";

import { CircleAlert, Copy, Ellipsis, MessageCircle, Trash2, WifiOff } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { MessageField } from "@/components/chat/messages";
import { ReportDialog, type ReportTarget } from "@/components/chat/ReportDialog";
import { MessageAlert } from "@/components/ui/Alert";
import { ContentUnavailable } from "@/components/ui/ContentUnavailable";
import { Spinner } from "@/components/ui/controls";
import { Menu, type MenuItem } from "@/components/ui/Menu";
import { afterOverlayClose, Sheet, SheetButton } from "@/components/ui/overlay";
import { ProfileIcon } from "@/components/ui/ProfileIcon";
import type { CommentDTO, PostDTO } from "@/lib/api";
import { formatRelativeNamed } from "@/lib/domain/relative-date";
import { profileHref } from "@/lib/domain/user-profile";
import { t } from "@/lib/i18n";
import { useCurrentUser } from "@/lib/repo/hooks";
import { useComments } from "./use-comments";

/** Port of CommentsView.swift: the comments on a post with a field to write one */
export function CommentsSheet({ post, onClose, onCount }: { post: PostDTO; onClose: () => void; onCount: (count: number) => void }) {
  const { comments, loadError, load, text, setText, canSend, isSending, send, remove, actionError, closeActionError } = useComments(post, onCount);
  const router = useRouter();
  const currentUserId = useCurrentUser()?.serverId;
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);

  // Starts at the newest comment and shows a new one
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastId = comments?.at(-1)?.id;
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [lastId]);

  const menuItems = (comment: CommentDTO): MenuItem[] => {
    const isOwn = comment.user.id === currentUserId;
    return [
      { label: t`Copy`, icon: Copy, onSelect: () => void navigator.clipboard?.writeText(comment.content).catch(() => {}) },
      // The own comments and all on an own post
      ...(isOwn || post.user.id === currentUserId
        ? [{ label: t`Delete`, icon: Trash2, destructive: true, onSelect: () => void remove(comment) }]
        : []),
      ...(isOwn
        ? []
        : [
            {
              label: t`Report…`,
              icon: CircleAlert,
              destructive: true,
              onSelect: () => setReportTarget({ kind: "user", id: comment.user.id, username: comment.user.username }),
            },
          ]),
    ];
  };

  return (
    <Sheet open onClose={onClose} label={t`Comments`} grouped>
      <div className="relative flex h-11 shrink-0 items-center justify-end px-4">
        <h2 className="absolute inset-x-24 truncate text-center text-headline font-semibold">{t`Comments`}</h2>
        <SheetButton bold className="z-10" onClick={onClose}>
          {t`Done`}
        </SheetButton>
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {comments === null ? (
          loadError === null ? (
            <div className="flex justify-center py-10">
              <Spinner />
            </div>
          ) : (
            <ContentUnavailable icon={WifiOff} title={t`Something went wrong`} description={loadError}>
              <button type="button" className="text-app active:opacity-50" onClick={() => void load()}>
                {t`Try again`}
              </button>
            </ContentUnavailable>
          )
        ) : comments.length === 0 ? (
          <ContentUnavailable icon={MessageCircle} title={t`No comments yet`} />
        ) : (
          <ul className="flex flex-col gap-4 p-4">
            {comments.map((comment) => {
              const { user } = comment;
              // The own profile isn't opened
              const href = user.id === currentUserId ? undefined : profileHref(user.id, { kind: "home" });
              const onNavigate = (event: { preventDefault: () => void }) => {
                // The history entry of the sheet has to be gone first
                event.preventDefault();
                onClose();
                if (href) afterOverlayClose(() => router.push(href));
              };
              return (
                <li key={comment.id} className="flex items-start gap-2.5">
                  <ProfileIcon
                    hash={user.profileIconUrl}
                    imageHash={user.profileImageUrl}
                    size={34}
                    color={user.schemeColor}
                    href={href}
                    onNavigate={onNavigate}
                    label={href && t`Profile of ${user.username}`}
                  />
                  <div className="min-w-0 flex-1 text-subheadline">
                    <p className="flex items-baseline gap-1.5">
                      {href ? (
                        <Link href={href} prefetch={false} onNavigate={onNavigate} className="truncate font-semibold active:opacity-70">
                          {user.username}
                        </Link>
                      ) : (
                        <span className="truncate font-semibold">{user.username}</span>
                      )}
                      <span className="shrink-0 text-caption1 text-secondary-label">{formatRelativeNamed(new Date(comment.createdAt))}</span>
                    </p>
                    <p className="whitespace-pre-line [overflow-wrap:anywhere]">{comment.content}</p>
                  </div>
                  <Menu label={t`More`} items={menuItems(comment)}>
                    <span className="flex size-8 items-center justify-center text-secondary-label">
                      <Ellipsis size={17} aria-hidden />
                    </span>
                  </Menu>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="flex shrink-0 border-t border-separator/60 bg-bar px-4 pb-[calc(8px+env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl">
        <MessageField
          value={text}
          placeholder={t`Add a comment`}
          aria-label={t`Add a comment`}
          onChange={(event) => setText(event.target.value)}
          canSend={canSend}
          isSending={isSending}
          onSend={() => void send()}
        />
      </div>

      <ReportDialog target={reportTarget} onClose={() => setReportTarget(null)} />
      <MessageAlert title={t`Something went wrong`} message={actionError} onClose={closeActionError} />
    </Sheet>
  );
}
