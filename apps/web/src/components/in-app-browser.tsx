"use client";

import type { Post, PreflightResponse } from "@arrakis/contracts";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

interface InAppBrowserProps {
  post: Post;
  iframeRef?: React.RefObject<HTMLIFrameElement | null>;
  onInteract?: () => void;
  onPreflightResult?: (res: PreflightResponse) => void;
  className?: string;
}

function webUrl(target: string): string | null {
  try {
    const url = new URL(target);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export function InAppBrowser({ post, iframeRef, onInteract, onPreflightResult, className }: InAppBrowserProps) {
  const [address, setAddress] = useState(post.demo.target);
  const [activeUrl, setActiveUrl] = useState(post.demo.target);
  const [preflight, setPreflight] = useState<PreflightResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    setAddress(post.demo.target);
    setActiveUrl(post.demo.target);
    setReload(0);
  }, [post.id, post.demo.target]);

  useEffect(() => {
    const target = webUrl(activeUrl);
    setPreflight(null);
    if (!target) return;
    const controller = new AbortController();
    setLoading(true);
    fetch("/api/sandbox/preflight", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target_url: target }),
      signal: controller.signal,
    }).then(async (response) => {
      const result = await response.json() as PreflightResponse;
      if (!response.ok) throw new Error("preflight_failed");
      setPreflight(result);
      onPreflightResult?.(result);
    }).catch(() => {
      if (controller.signal.aborted) return;
      const unavailable = { health_ok: false, can_iframe: false, latency_ms: 0 };
      setPreflight(unavailable);
      onPreflightResult?.(unavailable);
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [activeUrl, onPreflightResult]);

  const target = webUrl(activeUrl);
  return (
    <section className={cn("overflow-hidden rounded-2xl border border-border bg-surface", className)}
      aria-label={`${post.title} live preview`}>
      <div className="flex gap-2 border-b border-border p-2">
        <input aria-label="Live app URL" value={address} onChange={(event) => setAddress(event.target.value)}
          className="min-w-0 flex-1 rounded-lg border border-border px-3 py-2 text-sm" />
        <button type="button" className="rounded-lg bg-ink px-3 py-2 text-sm text-dune"
          onClick={() => { onInteract?.(); setActiveUrl(address); setReload((value) => value + 1); }}>
          Open
        </button>
      </div>
      {loading ? <p role="status" className="p-5 text-sm">Checking the live app…</p>
        : target && preflight?.can_iframe ? (
          <iframe key={`${target}-${reload}`} ref={iframeRef} title={`${post.title} live app`}
            src={target} sandbox="allow-scripts allow-forms" className="h-[420px] w-full border-0" />
        ) : (
          <p role="status" className="p-5 text-sm text-muted">
            {target ? "This live app is unavailable or does not allow embedding." : "No live web URL is available for this project."}
          </p>
        )}
    </section>
  );
}
