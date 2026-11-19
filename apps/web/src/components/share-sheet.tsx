"use client";

import { useEffect, useRef, useState } from "react";
import type { Post } from "@arrakis/contracts";
import { track } from "@/lib/events";

export function ShareSheet({ post, onClose }: { post: Post | null; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shareUrl = post && typeof window !== "undefined"
    ? `${window.location.origin}/p/${encodeURIComponent(post.id)}` : "";

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (post && !dialog.open) {
      setCopied(false);
      setError(null);
      dialog.showModal();
    } else if (!post && dialog.open) {
      dialog.close();
    }
  }, [post]);

  async function copyLink() {
    if (!post || !shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      track("share", post.id, 1);
      setCopied(true);
      setError(null);
    } catch {
      setError("Could not copy the link. You can select it below.");
    }
  }

  async function nativeShare() {
    if (!post || !shareUrl) return;
    if (!navigator.share) return copyLink();
    try {
      await navigator.share({ title: post.title, text: post.problemStatement, url: shareUrl });
      track("share", post.id, 1);
    } catch {
      // Dismissing the native share sheet is not a share event.
    }
  }

  return (
    <dialog ref={dialogRef} className="sheet" aria-labelledby="share-sheet-title"
      onClose={onClose}>
      {post && (
        <div className="space-y-4 p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 id="share-sheet-title" className="font-display text-lg font-bold">Share {post.title}</h2>
            <button type="button" onClick={() => dialogRef.current?.close()}
              className="rounded-lg border border-border px-3 py-1.5 text-sm">Close</button>
          </div>
          <label htmlFor="share-url" className="block text-sm font-medium">Project link</label>
          <input id="share-url" type="url" readOnly value={shareUrl}
            onFocus={(event) => event.currentTarget.select()}
            className="w-full rounded-lg border border-border p-2 text-sm" />
          <div className="flex gap-2">
            <button type="button" onClick={() => void copyLink()}
              className="rounded-lg bg-ink px-4 py-2 text-sm text-dune">{copied ? "Copied" : "Copy link"}</button>
            <button type="button" onClick={() => void nativeShare()}
              className="rounded-lg border border-border px-4 py-2 text-sm">Share</button>
          </div>
          {copied && <p role="status" className="text-sm">Link copied.</p>}
          {error && <p role="alert" className="text-sm text-crimson">{error}</p>}
        </div>
      )}
    </dialog>
  );
}
