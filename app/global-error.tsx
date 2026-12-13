"use client";

import { useEffect } from "react";

/* Replaces the root layout when it fails, so it carries its own minimal styling. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#F8F6F0", color: "#292D29", fontFamily: "system-ui, sans-serif" }}>
        <title>Something went wrong</title>
        <main role="alert" style={{ maxWidth: 420, padding: 24, textAlign: "center" }}>
          <h1 style={{ fontFamily: "Georgia, serif", fontSize: 26, margin: "0 0 8px" }}>Something went wrong</h1>
          <p style={{ color: "#5f6258", margin: "0 0 24px", lineHeight: 1.5 }}>
            The app couldn&apos;t load. This is usually temporary, so please try again.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            style={{ background: "#344C3D", color: "#FFFEFA", border: 0, borderRadius: 12, padding: "12px 20px", fontSize: 15, cursor: "pointer" }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
