"use client";

import { useSignIn, useViewer } from "./viewer";

import type { FeedItem } from "@arrakis/contracts";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  BookmarkIcon,
  CloseIcon,
  MessageIcon,
  PlayIcon,
  ShareIcon,
  TerminalIcon,
  VerifiedIcon,
} from "./icons";
import { ProjectLikeButton } from "./project-like-button";
import { ReasonChip } from "./reason-chip";
import { queueEvent } from "@/lib/events";
import { cn, compact, getYouTubeEmbedUrl, getYouTubeThumbnailUrl } from "@/lib/utils";

interface ReelCardProps {
  item: FeedItem;
  isActive: boolean;
  onTry: (item: FeedItem) => void;
  onShare: (item: FeedItem) => void;
  onComments: (item: FeedItem) => void;
}

export const MODE_LABEL: Record<string, string> = {
  container: "Live Sandbox",
  api: "Interactive API",
  web: "Web App",
  handoff: "Desktop App",
};

export function ReelCard({ item, isActive, onTry, onShare, onComments }: ReelCardProps) {
  const { post, reason } = item;
  const duplicateFlagged = post.isDuplicateFlagged || post.demo.isDuplicateFlagged ||
    post.tags.includes("flagged-duplicate");
  const hasCaptionDetails = Boolean(post.problemStatement || post.category || post.tags.length ||
    post.hackathonName || item.viewerState?.tried || duplicateFlagged);
  const { usabilityScore, popularityScore } = post;
  const showUse = typeof usabilityScore === "number" && Number.isFinite(usabilityScore);
  const showPop = typeof popularityScore === "number" && Number.isFinite(popularityScore);
  const { viewer } = useViewer();
  const signIn = useSignIn();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const playerDialog = useRef<HTMLDialogElement>(null);
  const ytEmbedUrl = getYouTubeEmbedUrl(post.videoUrl);
  const youtubePoster = getYouTubeThumbnailUrl(post.videoUrl);
  const poster = youtubePoster && (!post.thumbUrl || post.thumbUrl === youtubePoster)
    ? youtubePoster.replace("/hqdefault.jpg", "/maxresdefault.jpg")
    : post.thumbUrl;

  const saved = Boolean(item.viewerState?.saved);
  const [following, setFollowing] = useState(Boolean(item.viewerState?.followingAuthor));
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(true);
  const [playerOpen, setPlayerOpen] = useState(false);
  const [failedPoster, setFailedPoster] = useState<string>();
  const posterSrc = failedPoster === poster && youtubePoster !== poster ? youtubePoster : poster;
  const mediaClass = "absolute inset-0 h-full w-full object-cover opacity-90";

  // Poster-first lazy media lifecycle for native videos
  useEffect(() => {
    if (ytEmbedUrl) return;
    if (!isActive) {
      setPaused(true);
      return;
    }
    const video = videoRef.current;
    if (!video) return;

    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      void video.play().catch(() => setPaused(true));
    }
  }, [isActive, post.videoUrl, ytEmbedUrl]);

  // Dwell telemetry
  useEffect(() => {
    if (!isActive) return;
    const started = Date.now();
    return () => {
      const dwellSec = Math.round((Date.now() - started) / 1000);
      if (dwellSec >= 2) {
        queueEvent({ type: "view", postId: post.id, value: dwellSec });
      }
    };
  }, [isActive, post.id]);

  async function handleToggleFollow() {
    if (!viewer) return signIn();
    const next = !following;
    setFollowing(next);
    try {
      const response = await fetch(`/api/follow/${encodeURIComponent(post.author.id)}`, {
        method: next ? "POST" : "DELETE",
      });
      if (response.status === 401) { setFollowing(!next); return signIn(); }
      if (!response.ok) throw new Error("follow_write_failed");
    } catch {
      setFollowing(!next);
    }
  }

  function handleVideoClick() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      void video.play().catch(() => setPaused(true));
    } else {
      video.pause();
    }
  }

  return (
    <article
      aria-label={`${post.title} by @${post.author.handle}`}
      data-post-id={post.id}
      className="relative h-full w-full max-w-[440px] mx-auto sm:rounded-2xl bg-ink text-dune overflow-hidden shadow-md flex flex-col justify-between"
    >
      {/* Posters and native video share the same crop and frame. */}
      <div className="absolute inset-0 bg-ink">
        {posterSrc && (
          <img
            src={posterSrc}
            alt=""
            loading={isActive ? "eager" : "lazy"}
            decoding="async"
            onError={() => {
              if (youtubePoster && posterSrc === poster) setFailedPoster(poster);
            }}
            onLoad={(event) => {
              if (youtubePoster && posterSrc === poster && poster.endsWith("/maxresdefault.jpg") &&
                event.currentTarget.naturalWidth <= 120) setFailedPoster(poster);
            }}
            className={mediaClass}
          />
        )}

        {!ytEmbedUrl && post.videoUrl && isActive && (
          <video
            ref={videoRef}
            src={post.videoUrl}
            preload="metadata"
            width={440}
            height={782}
            loop
            muted={muted}
            playsInline
            onPlaying={() => setPaused(false)}
            onPause={() => setPaused(true)}
            onEmptied={() => setPaused(true)}
            className={mediaClass}
          />
        )}

        {(ytEmbedUrl || (isActive && post.videoUrl)) && (
          <button
            type="button"
            onClick={() => {
              if (ytEmbedUrl) {
                playerDialog.current?.showModal();
                setPlayerOpen(true);
              } else {
                handleVideoClick();
              }
            }}
            aria-haspopup={ytEmbedUrl ? "dialog" : undefined}
            aria-label={ytEmbedUrl || paused ? `Play video for ${post.title}` : `Pause video for ${post.title}`}
            className="absolute inset-0 grid place-items-center focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-dune"
          >
            {(ytEmbedUrl || paused) && (
              <span className="grid size-14 place-items-center rounded-full bg-surface text-ink shadow-md">
                <PlayIcon aria-hidden="true" className="size-6 translate-x-0.5" />
              </span>
            )}
          </button>
        )}
      </div>

      {ytEmbedUrl && (
        <dialog
          ref={playerDialog}
          aria-label={`Video for ${post.title}`}
          className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%_-_1.5rem)] max-w-3xl overscroll-contain rounded-2xl border border-border bg-surface p-0 text-ink backdrop:overflow-hidden backdrop:overscroll-contain backdrop:bg-ink/70"
          onClose={() => setPlayerOpen(false)}
          onClick={(event) => {
            if (event.target === event.currentTarget) event.currentTarget.close();
          }}
          onKeyDown={(event) => event.stopPropagation()}
        >
          <div>
            <div className="flex items-center justify-between gap-3 px-4 py-2">
              <p className="font-display font-semibold text-balance">{post.title}</p>
              <form method="dialog">
                <button type="submit" aria-label="Close video" className="grid size-11 place-items-center rounded-full hover:bg-dune">
                  <CloseIcon aria-hidden="true" className="size-5" />
                </button>
              </form>
            </div>
            {playerOpen && (
              <iframe
                title={`${post.title} on YouTube`}
                src={`${ytEmbedUrl}&autoplay=1`}
                className="block aspect-video min-h-[200px] w-full border-0 bg-ink"
                sandbox="allow-scripts allow-same-origin allow-presentation"
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
              />
            )}
          </div>
        </dialog>
      )}

      {/* Top Overlay Bar: Reason Attribution + Category & Sound */}
      <div className="relative z-feed flex items-start justify-between gap-2 p-2.5 sm:p-3.5">
        <div className="min-w-0 flex-1">
          <ReasonChip reason={reason} />
        </div>

        <div className="flex flex-col items-end gap-1 shrink-0">
          <div className="flex items-center gap-1.5">
            <span className="rounded-full bg-ink/85 px-2.5 py-1 text-[10px] sm:text-[11px] font-semibold text-dune">
              {MODE_LABEL[post.demo.mode] ?? "Live Demo"}
            </span>
            {!ytEmbedUrl && post.videoUrl && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setMuted((m) => !m);
                }}
                aria-label={muted ? "Unmute pitch video" : "Mute pitch video"}
                className="rounded-full bg-ink/85 px-2.5 py-1 text-[10px] sm:text-[11px] font-semibold text-dune hover:bg-ink transition-colors"
              >
                {muted ? "Muted" : "Sound"}
              </button>
            )}
          </div>

          {(post.health.verifiedUtility || showUse || showPop) && (
            <div className="hidden sm:flex items-center gap-1.5">
              {post.health.verifiedUtility && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-ink/85 px-2.5 py-0.5 text-[10px] font-semibold text-sage-soft">
                  <span className="size-1.5 rounded-full bg-sage" />
                  Verified Demo
                </span>
              )}
              {(showUse || showPop) && (
                <span className="rounded-full bg-ink/85 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-dune tabular-nums">
                  {showUse && <span className="text-sage-soft">Use {usabilityScore.toFixed(2)}</span>}
                  {showUse && showPop && <span className="text-dune/40 mx-1" aria-hidden="true">·</span>}
                  {showPop && <span>Pop {Math.round(popularityScore)}</span>}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right Floating Action Rail (Instagram Reels style — sits cleanly above bottom Try bar) */}
      <div className="absolute right-2.5 sm:right-3 bottom-16 sm:bottom-20 z-feed flex flex-col items-center gap-2 sm:gap-2.5">
        <ProjectLikeButton key={post.id} projectId={post.id}
          liked={Boolean(post.viewerHasLiked)} count={post.stats.upvotes} rail />

        <div className="flex flex-col items-center gap-0.5">
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => onComments(item)}
            aria-label="View project comments"
            className="grid size-10 sm:size-11 place-items-center rounded-full bg-ink/85 text-dune shadow-sm hover:bg-ink transition-transform active:scale-95"
          >
            <MessageIcon aria-hidden="true" className="size-4 sm:size-5" />
          </button>
          <span className="rounded-full bg-ink/85 px-2 py-0.5 text-[10px] font-semibold text-dune tabular-nums">
            {compact(post.stats.comments)}
          </span>
        </div>

        <div className="flex flex-col items-center gap-0.5">
          <button
            type="button"
            disabled
            title="Bookmarks require the new interaction schema"
            aria-label="Bookmarks unavailable"
            aria-pressed={saved}
            className={cn(
              "grid size-10 sm:size-11 place-items-center rounded-full shadow-sm transition-transform active:scale-95",
              saved
                ? "bg-amber text-white"
                : "bg-ink/85 text-dune hover:bg-ink"
            )}
          >
            <BookmarkIcon className="size-4 sm:size-5" />
          </button>
          <span className="rounded-full bg-ink/85 px-2 py-0.5 text-[10px] font-semibold text-dune">
            {saved ? "Saved" : "Save"}
          </span>
        </div>

        <div className="flex flex-col items-center gap-0.5">
          <button
            type="button"
            onClick={() => onShare(item)}
            aria-label="Share project"
            className="grid size-10 sm:size-11 place-items-center rounded-full bg-ink/85 text-dune shadow-sm hover:bg-ink transition-transform active:scale-95"
          >
            <ShareIcon className="size-4 sm:size-5" />
          </button>
          <span className="rounded-full bg-ink/85 px-2 py-0.5 text-[10px] font-semibold text-dune">
            Share
          </span>
        </div>
      </div>

      {/* Bottom overlay: builder, caption, and Try action */}
      <div className="relative z-feed mt-auto flex flex-col gap-2 p-2.5 sm:p-3.5">
        {/* Leave space for the action rail */}
        <div className="flex flex-col gap-2 pr-14 sm:pr-16">
          {/* Author & Follow Pill */}
          <div className="flex items-center gap-2">
            <Link
              href={`/u/${post.author.handle}`}
              className="flex min-w-0 items-center gap-2 rounded-full bg-ink/85 py-1 pl-1 pr-3 text-dune hover:bg-ink transition-colors"
            >
              <img
                src={post.author.avatarUrl}
                alt={post.author.displayName}
                width={28}
                height={28}
                className="size-6 sm:size-7 rounded-full bg-dune object-cover shrink-0"
              />
              <span className="truncate text-xs font-bold">@{post.author.handle}</span>
              {post.author.verifiedUtility && (
                <VerifiedIcon className="size-3.5 text-sage shrink-0" />
              )}
            </Link>

            <button
              type="button"
              onClick={handleToggleFollow}
              aria-pressed={following}
              className={cn(
                "ml-auto shrink-0 rounded-full px-3 py-1 text-[11px] sm:text-xs font-bold transition-transform active:scale-95",
                following
                  ? "bg-ink/85 text-dune"
                  : "bg-dune text-ink hover:bg-surface"
              )}
            >
              {following ? "Following" : "+ Follow"}
            </button>
          </div>

          <div className="rounded-xl bg-ink/95 px-3 py-1.5 text-dune">
            <Link
              href={`/p/${post.id}`}
              className="block truncate font-display text-sm font-bold hover:underline sm:text-base"
            >
              {post.title}
            </Link>
            {hasCaptionDetails && (
              <details name="reel-caption" className="group">
                <summary className="flex min-h-8 cursor-pointer list-none items-center gap-2 rounded text-xs focus-visible:outline-2 focus-visible:outline-dune [&::-webkit-details-marker]:hidden">
                  {post.problemStatement && (
                    <span className="min-w-0 flex-1 truncate group-open:hidden">{post.problemStatement}</span>
                  )}
                  <span className="shrink-0 font-semibold underline group-open:hidden">Read more</span>
                  <span className="hidden font-semibold underline group-open:inline">Show less</span>
                </summary>
                <div
                  role="region"
                  aria-label="Project caption"
                  tabIndex={0}
                  className="max-h-[min(24dvh,12rem)] space-y-2 overflow-y-auto overscroll-contain pb-1 pr-1 text-xs focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-dune"
                >
                  {post.problemStatement && (
                    <p className="whitespace-pre-wrap break-words text-pretty leading-relaxed">{post.problemStatement}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    {post.category && <span>{post.category}</span>}
                    {item.viewerState?.tried && <span>Tested by you</span>}
                    {post.hackathonName && (
                      <Link href="/hackathons" className="underline">Built at {post.hackathonName}</Link>
                    )}
                  </div>
                  {duplicateFlagged && <p className="font-semibold">Flagged: Duplicate Git SHA</p>}
                  {post.tags.length > 0 && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      {post.tags.slice(0, 3).map((tag) => (
                        <Link key={tag} href={`/explore?q=${encodeURIComponent(tag)}`} className="break-all underline">
                          #{tag}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </details>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onTry(item)}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-accent px-4 text-sm font-bold text-white shadow-md hover:bg-accent-hover sm:h-12"
        >
          <TerminalIcon aria-hidden="true" className="size-4" />
          Try it
        </button>
      </div>
    </article>
  );
}
