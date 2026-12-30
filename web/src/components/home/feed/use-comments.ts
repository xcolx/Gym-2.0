"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { errorMessage, isApiError, postApi, type CommentDTO, type PostDTO } from "@/lib/api";
import { characterCount } from "@/lib/domain/format";
import { MAX_COMMENT_LENGTH } from "@/lib/domain/post";
import { newUUID } from "@/lib/uuid";

/** Port of CommentsViewModel.swift: the comments on a post. Writing and deleting them needs a connection. */
export function useComments(post: PostDTO, onCount: (count: number) => void) {
  const { workoutId } = post;
  /** Oldest first, null until they were loaded */
  const [comments, setComments] = useState<CommentDTO[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [isSending, setIsSending] = useState(false);
  /** Of the comment in the field, which may have been sent without a response. Another text is another comment. */
  const sent = useRef<{ content: string; clientUuid: string } | null>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      setComments(await postApi.comments(workoutId));
    } catch (error) {
      setLoadError(errorMessage(error));
    }
  }, [workoutId]);
  useEffect(() => {
    // after the effect, so it doesn't render twice
    const timer = setTimeout(() => void load());
    return () => clearTimeout(timer);
  }, [load]);

  // Tells the feed the number whenever it changes
  const count = comments?.length;
  const latestOnCount = useRef(onCount);
  useEffect(() => {
    latestOnCount.current = onCount;
  });
  useEffect(() => {
    if (count !== undefined) latestOnCount.current(count);
  }, [count]);

  const content = text.trim();
  const canSend = !isSending && content !== "" && characterCount(content) <= MAX_COMMENT_LENGTH;

  /** The text stays in the field if it couldn't be sent */
  const send = async () => {
    if (!canSend) return;
    if (sent.current?.content !== content) sent.current = { content, clientUuid: newUUID() };
    setIsSending(true);
    try {
      const comment = await postApi.addComment(sent.current, workoutId);
      sent.current = null;
      setText((current) => (current === text ? "" : current));
      setComments((comments) => [...(comments ?? []).filter(({ id }) => id !== comment.id), comment]);
    } catch (error) {
      setActionError(errorMessage(error));
    } finally {
      setIsSending(false);
    }
  };

  const remove = async ({ id }: CommentDTO) => {
    try {
      await postApi.deleteComment(id, workoutId);
    } catch (error) {
      // Already deleted, e.g. by the user of the post
      if (!isApiError(error) || error.status !== 404) {
        setActionError(errorMessage(error));
        return;
      }
    }
    setComments((comments) => comments?.filter((comment) => comment.id !== id) ?? null);
  };

  return {
    comments,
    loadError,
    load,
    text,
    setText,
    canSend,
    isSending,
    send,
    remove,
    actionError,
    closeActionError: () => setActionError(null),
  };
}
