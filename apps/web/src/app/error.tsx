"use client";

import { useEffect } from "react";

export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[page] render failed", error);
  }, [error]);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 items-center px-4 py-12">
      <section role="alert" className="w-full rounded-2xl border border-border bg-surface p-8 text-center shadow-sm">
        <h1 className="font-display text-2xl font-bold text-ink">This page is unavailable</h1>
        <p className="mt-3 text-sm text-muted">Something went wrong while loading this page. Please try again.</p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Try again
        </button>
      </section>
    </div>
  );
}
