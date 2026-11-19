"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#FAF4EA", color: "#231F1A", fontFamily: "sans-serif" }}>
        <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
          <section role="alert" style={{ maxWidth: 480, textAlign: "center" }}>
            <h1>Arrakis is unavailable</h1>
            <p>Something went wrong while loading the app. Please try again.</p>
            <button type="button" onClick={reset} style={{ padding: "10px 16px", cursor: "pointer" }}>
              Try again
            </button>
          </section>
        </main>
      </body>
    </html>
  );
}
