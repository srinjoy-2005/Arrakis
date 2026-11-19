"use client";

import type { Post } from "@arrakis/contracts";
import { useState } from "react";
import { PlayIcon, ShareIcon, TerminalIcon } from "./icons";
import { InAppBrowser } from "./in-app-browser";
import { ShareSheet } from "./share-sheet";
import { TrySheet } from "./try-sheet";
import { cn, getYouTubeEmbedUrl } from "@/lib/utils";

export function PostDetailClient({ post }: { post: Post }) {
  const [stageTab, setStageTab] = useState<"browser" | "video">("browser");
  const [tryOpen, setTryOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  const ytEmbedUrl = getYouTubeEmbedUrl(post.videoUrl);

  return (
    <div className="space-y-6">
      {/* Video or YouTube Pitch Stage */}
      <div className="aspect-[16/10] w-full rounded-2xl overflow-hidden bg-ink border border-border shadow-sm">
        {ytEmbedUrl ? (
          <iframe
            title={post.title}
            src={ytEmbedUrl}
            className="h-full w-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <video
            src={post.videoUrl}
            poster={post.thumbUrl}
            controls
            playsInline
            className="h-full w-full object-cover"
          />
        )}
      </div>

      {post.screenshotUrls && post.screenshotUrls.length > 0 && (
        <section aria-labelledby="project-gallery-title" className="space-y-3">
          <h2 id="project-gallery-title" className="font-display text-lg font-semibold">Screenshots</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {post.screenshotUrls.map((url, index) => (
              <li key={`${index}-${url}`}>
                <img src={url} alt={`${post.title} screenshot ${index + 1}`} loading="lazy"
                  className="aspect-video w-full rounded-xl border border-border bg-surface object-contain" />
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Primary Action Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setTryOpen(true)}
          className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white hover:bg-accent-hover transition-colors shadow-sm"
        >
          <TerminalIcon className="size-4" />
          <span>Launch 1-Tap Sandbox</span>
        </button>

        <button
          type="button"
          onClick={() => setShareOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl border border-border bg-dune px-4 py-3 text-sm font-semibold text-ink hover:bg-border/50 transition-colors"
        >
          <ShareIcon className="size-4" />
          <span>Share</span>
        </button>
      </div>

      {/* Live In-App Browser Workbench */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-muted">
            Live In-App Browser Preview
          </span>
          <span className="text-xs font-semibold text-accent">
            Interactive Testbed
          </span>
        </div>
        <InAppBrowser post={post} className="min-h-[440px]" />
      </section>

      {/* Discussion / Builder Feedback */}
      <section className="pt-4 border-t border-border space-y-4">
        <h2 className="font-display text-base font-bold text-ink">
          Builder Discussion
        </h2>

        <p className="text-sm text-muted">Comments will be available when the comment database is ready.</p>
      </section>

      <TrySheet post={tryOpen ? post : null} onClose={() => setTryOpen(false)} />
      <ShareSheet post={shareOpen ? post : null} onClose={() => setShareOpen(false)} />
    </div>
  );
}
