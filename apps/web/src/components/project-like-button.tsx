"use client";

import type { ProjectLikeState } from "@arrakis/contracts";
import { useState } from "react";
import { useSignIn, useViewer } from "./viewer";
import { cn, compact } from "@/lib/utils";
import { ArrowUpIcon } from "./icons";

export function ProjectLikeButton({ projectId, liked, count, rail = false }: ProjectLikeState & {
  projectId: string;
  rail?: boolean;
}) {
  const { viewer } = useViewer();
  const signIn = useSignIn();
  const [result, setResult] = useState<ProjectLikeState | null>(null);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const state = result ?? { liked, count };

  async function toggleLike() {
    if (pending) return;
    setPending(true);
    setFailed(false);
    try {
      const response = await fetch(`/api/posts/${encodeURIComponent(projectId)}/likes`, {
        method: state.liked ? "DELETE" : "PUT",
      });
      if (response.status === 401) return signIn();
      if (!response.ok) throw new Error("like_failed");
      setResult(await response.json() as ProjectLikeState);
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className={rail ? "flex flex-col items-center gap-0.5" : "space-y-1"}>
      <button type="button" onClick={viewer ? toggleLike : signIn} disabled={pending}
        aria-pressed={state.liked} aria-label="Like project"
        className={cn(
          "shadow-sm disabled:opacity-60",
          rail ? "grid size-10 place-items-center rounded-full sm:size-11"
            : "inline-flex items-center gap-2 rounded-xl border border-border px-4 py-3 text-sm font-semibold",
          state.liked
            ? "bg-accent text-white"
            : rail ? "bg-ink/85 text-dune hover:bg-ink" : "bg-dune text-ink hover:bg-surface",
        )}>
        <ArrowUpIcon aria-hidden="true" className="size-4 sm:size-5" />
        {!rail && <span>Like · {compact(state.count)}</span>}
      </button>
      {rail && (
        <span className="rounded-full bg-ink/85 px-2 py-0.5 text-[10px] font-semibold text-dune tabular-nums">
          {compact(state.count)}
        </span>
      )}
      {failed && <span role="alert" className={rail ? "rounded bg-ink px-1 text-xs text-dune" : "block text-xs text-crimson"}>Like could not be updated.</span>}
    </div>
  );
}
