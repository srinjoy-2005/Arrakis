"use client";

import type { EventSubmission } from "@arrakis/contracts";

const queue: EventSubmission[] = [];
let scope: string | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

export function setEventScope(next: string | null) {
  if (scope === next) return;
  queue.length = 0;
  if (timer) clearTimeout(timer);
  timer = null;
  scope = next;
}

function flush() {
  if (timer) clearTimeout(timer);
  timer = null;
  if (!scope || queue.length === 0) return;
  const body = JSON.stringify({ sessionScope: scope, events: queue.splice(0, queue.length) });
  if (navigator.sendBeacon?.("/api/events", new Blob([body], { type: "application/json" }))) return;
  void fetch("/api/events", {
    method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true,
  }).catch(() => undefined);
}

export function track(type: EventSubmission["type"], postId?: string, value?: number) {
  if (!scope || !postId || (type !== "view" && type !== "try" && type !== "share")) return;
  queue.push({ postId, type, value, ts: new Date().toISOString() });
  if (queue.length >= 100) flush();
  else if (!timer) timer = setTimeout(flush, 2000);
}

export function queueEvent(event: Pick<EventSubmission, "type" | "postId" | "value">) {
  track(event.type, event.postId, event.value);
}

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });
}
