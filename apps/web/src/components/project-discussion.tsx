"use client";

import { PROJECT_COMMENT_MAX_LENGTH, type ProjectComment, type ProjectCommentsPage } from "@arrakis/contracts";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { SESSION_EXPIRED, SignInAgain, useSignIn, useViewer } from "./viewer";

function arrangeComments(comments: ProjectComment[]) {
  const byParent = new Map<string | null, ProjectComment[]>();
  const loaded = new Set(comments.map((comment) => comment.id));
  for (const comment of comments) {
    // Parents are assigned earlier IDs. Treat any inconsistent older row as a root.
    const parent = comment.parentId && loaded.has(comment.parentId) && Number(comment.parentId) < Number(comment.id)
      ? comment.parentId : null;
    const children = byParent.get(parent) ?? [];
    children.push(comment);
    byParent.set(parent, children);
  }
  const stack = (byParent.get(null) ?? []).map((comment) => ({ comment, depth: 0 })).reverse();
  const ordered: typeof stack = [];
  while (stack.length) {
    const item = stack.pop()!;
    ordered.push(item);
    const children = byParent.get(item.comment.id) ?? [];
    for (let i = children.length - 1; i >= 0; i--) {
      stack.push({ comment: children[i]!, depth: item.depth + 1 });
    }
  }
  return ordered;
}

function mergeComments(current: ProjectComment[], incoming: ProjectComment[]) {
  const comments = new Map(current.map((comment) => [comment.id, comment]));
  for (const comment of incoming) comments.set(comment.id, comment);
  return Array.from(comments.values()).sort((a, b) => Number(a.id) - Number(b.id));
}

export function ProjectDiscussion({ projectId, onCommentAdded, inDialog = false }: {
  projectId: string;
  onCommentAdded?: () => void;
  inDialog?: boolean;
}) {
  const endpoint = `/api/posts/${encodeURIComponent(projectId)}/comments`;
  const { viewer } = useViewer();
  const signIn = useSignIn();
  const [page, setPage] = useState<ProjectCommentsPage>();
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [replyTo, setReplyTo] = useState<ProjectComment>();
  const [body, setBody] = useState("");
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState<string | null>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    const url = cursor ? `${endpoint}?after=${encodeURIComponent(cursor)}` : endpoint;
    fetch(url, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("comments_unavailable");
        return response.json() as Promise<ProjectCommentsPage>;
      })
      .then((data) => {
        if (controller.signal.aborted) return;
        setPage((previous) => ({ ...data, comments: mergeComments(previous?.comments ?? [], data.comments) }));
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [endpoint, cursor, retry]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (posting || !body.trim()) return;
    setPosting(true);
    setPostError(null);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body, parentId: replyTo?.id }),
      });
      if (response.status === 401) { setPostError(SESSION_EXPIRED); return; }
      if (!response.ok) throw new Error("comment_failed");
      const comment = await response.json() as ProjectComment;
      setPage((previous) => ({
        nextCursor: previous?.nextCursor ?? null,
        comments: mergeComments(previous?.comments ?? [], [comment]),
      }));
      setBody("");
      setReplyTo(undefined);
      onCommentAdded?.();
    } catch {
      setPostError("Comment could not be posted. Please try again.");
    } finally {
      setPosting(false);
    }
  }

  function loadMore() {
    const next = page?.nextCursor;
    if (!next) return;
    setLoading(true);
    setCursor(next);
  }

  return (
    <section id="discussion" aria-labelledby="discussion-title" className={inDialog ? "space-y-4 pt-4" : "scroll-mt-4 space-y-4 border-t border-border pt-4"}>
      <h2 id="discussion-title" className={inDialog ? "sr-only" : "font-display text-base font-bold text-ink"}>Comments</h2>
      {loading && <p role="status" className="text-sm text-muted">Loading comments…</p>}
      {loadError && <p role="alert" className="text-sm text-crimson">Comments could not be loaded. <button type="button"
        className="underline" onClick={() => { setLoading(true); setLoadError(false); setRetry((attempt) => attempt + 1); }}>Retry</button></p>}
      {page?.comments.length === 0 && !loading && <p className="text-sm text-muted">No comments yet.</p>}
      {page && page.comments.length > 0 && (
        <ol className="space-y-2">
          {arrangeComments(page.comments).map(({ comment, depth }) => (
            <li key={comment.id} style={{ marginInlineStart: `${Math.min(depth, 3)}rem` }}
              className="rounded-xl border border-border bg-surface p-3 text-sm">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-semibold text-ink">{comment.author.displayName}</span>
                <span className="text-xs text-muted">@{comment.author.handle}</span>
              </div>
              <p className="mt-1 whitespace-pre-wrap break-words text-ink">{comment.body ?? "Comment deleted"}</p>
              {comment.body !== null && viewer && (
                <button type="button" aria-label={`Reply to ${comment.author.displayName}`}
                  className="mt-2 text-xs font-semibold text-accent underline"
                  onClick={() => { setReplyTo(comment); textarea.current?.focus(); }}>Reply</button>
              )}
            </li>
          ))}
        </ol>
      )}
      {page?.nextCursor && !loadError && (
        <button type="button" className="text-sm font-semibold text-accent underline" disabled={loading} onClick={loadMore}>
          Load more comments
        </button>
      )}
      {!viewer && <button type="button" onClick={signIn} className="text-sm font-semibold underline">Sign in to comment</button>}
      {viewer && (
        <form onSubmit={submit} className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="project-comment" className="text-sm font-semibold text-ink">
              {replyTo ? `Replying to ${replyTo.author.displayName}` : "Add a comment"}
            </label>
            {replyTo && <button type="button" className="text-xs text-accent underline"
              onClick={() => { setReplyTo(undefined); textarea.current?.focus(); }}>Cancel reply</button>}
          </div>
          <textarea ref={textarea} id="project-comment" required rows={3} maxLength={PROJECT_COMMENT_MAX_LENGTH}
            value={body} onChange={(event) => setBody(event.target.value)}
            aria-describedby={postError ? "comment-error" : undefined}
            className="w-full rounded-xl border border-border bg-surface p-3 text-sm text-ink" />
          {postError && <p id="comment-error" role="alert" className="text-sm text-crimson">{postError} {postError === SESSION_EXPIRED && <SignInAgain />}</p>}
          <button type="submit" disabled={posting || !body.trim()}
            className="rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-dune disabled:opacity-60">
            {posting ? "Posting…" : replyTo ? "Post reply" : "Post comment"}
          </button>
        </form>
      )}
    </section>
  );
}
