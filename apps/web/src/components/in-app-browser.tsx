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

const defaultHeight = 420;
const minSize = 240;
const maxWidth = 1920;
const maxHeight = 1200;

function previewSize(input: string, max: number): number | undefined {
  const value = Number(input);
  return input.trim() && Number.isFinite(value)
    ? Math.max(minSize, Math.min(max, Math.round(value)))
    : undefined;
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
  const [issue, setIssue] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [reload, setReload] = useState(0);
  const [widthInput, setWidthInput] = useState("");
  const [heightInput, setHeightInput] = useState(String(defaultHeight));
  const width = previewSize(widthInput, maxWidth);
  const height = previewSize(heightInput, maxHeight) ?? defaultHeight;

  function openAddress() {
    onInteract?.();
    setActiveUrl(address);
    setReload((value) => value + 1);
  }

  useEffect(() => {
    setAddress(post.demo.target);
    setActiveUrl(post.demo.target);
    setReload(0);
    setWidthInput("");
    setHeightInput(String(defaultHeight));
  }, [post.id, post.demo.target]);

  useEffect(() => {
    const target = webUrl(activeUrl);
    setPreflight(null);
    setIssue(null);
    if (!target) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    function reportUnavailable(message: string) {
      if (controller.signal.aborted) return;
      const unavailable = { health_ok: false, can_iframe: false, latency_ms: 0 };
      setIssue(message);
      setPreflight(unavailable);
      onPreflightResult?.(unavailable);
    }
    fetch("/api/sandbox/preflight", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target_url: target }),
      signal: controller.signal,
    }).then(async (response) => {
      if (!response.ok) {
        reportUnavailable(response.status === 403
          ? "This address is blocked by the preview. Use a public website URL."
          : `The preview check failed (HTTP ${response.status}).`);
        return;
      }
      const result = await response.json() as PreflightResponse;
      if (controller.signal.aborted) return;
      if (!result.health_ok) setIssue("The preview server could not reach a healthy response from this website.");
      else if (!result.can_iframe) setIssue("This website’s response blocks embedding.");
      setPreflight(result);
      onPreflightResult?.(result);
    }).catch(() => {
      reportUnavailable("The preview check could not be completed.");
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [activeUrl, onPreflightResult, reload]);

  const target = webUrl(activeUrl);
  return (
    <section className={cn("overflow-hidden rounded-2xl border border-border bg-surface", className)}
      aria-label={`${post.title} live preview`}>
      <div className="flex flex-wrap items-center gap-2 border-b border-border p-2">
        <input aria-label="Live app URL" value={address} onChange={(event) => setAddress(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              openAddress();
            }
          }}
          className="min-w-0 flex-1 rounded-lg border border-border px-3 py-2 text-sm" />
        <button type="button" onClick={openAddress} className="rounded-lg bg-ink px-3 py-2 text-sm text-dune">
          Open
        </button>
        {target && <a href={target} target="_blank" rel="noreferrer" className="px-2 py-2 text-sm text-accent underline">Open in new tab</a>}
      </div>
      <fieldset className="flex flex-wrap items-end gap-x-3 gap-y-2 border-b border-border px-3 pb-3"
        onKeyDown={(event) => {
          if (event.key === "Enter" && event.target instanceof HTMLInputElement) {
            event.preventDefault();
            event.target.blur();
          }
        }}>
        <legend className="px-1 text-xs font-semibold text-ink">Preview size</legend>
        <label className="grid gap-1 text-xs font-medium text-ink">
          Width (px)
          <input type="number" aria-label="Preview width" min={minSize} max={maxWidth} placeholder="Fit"
            value={widthInput} onChange={(event) => setWidthInput(event.target.value)}
            onBlur={() => setWidthInput(width === undefined ? "" : String(width))}
            className="w-24 rounded-lg border border-border px-2 py-1.5 text-sm" />
        </label>
        <label className="grid gap-1 text-xs font-medium text-ink">
          Height (px)
          <input type="number" aria-label="Preview height" min={minSize} max={maxHeight}
            value={heightInput} onChange={(event) => setHeightInput(event.target.value)}
            onBlur={() => setHeightInput(String(height))}
            className="w-24 rounded-lg border border-border px-2 py-1.5 text-sm" />
        </label>
        <button type="button" className="rounded-lg border border-border px-2 py-1.5 text-sm hover:bg-dune"
          onClick={() => { setWidthInput(""); setHeightInput(String(defaultHeight)); }}>
          Reset size
        </button>
      </fieldset>
      {loading ? <p role="status" className="p-5 text-sm">Checking the live app…</p>
        : target && preflight?.health_ok && preflight.can_iframe ? (
          <div className="overflow-x-auto bg-dune">
            <iframe key={`${target}-${reload}`} ref={iframeRef} title={`${post.title} live app`}
              src={target}
              sandbox={target.startsWith("https:") && new URL(target).origin !== window.location.origin
                ? "allow-scripts allow-forms allow-same-origin allow-modals"
                : "allow-scripts allow-forms"}
              style={{ width: width ?? "100%", height }}
              className="mx-auto block max-w-none border-0 bg-surface" />
          </div>
        ) : (
          <p role="status" className="p-5 text-sm text-muted">
            {issue ?? (target ? "Checking the live app…" : "Enter a valid HTTP or HTTPS URL to preview the project.")}
          </p>
        )}
    </section>
  );
}
