"use client";

/** Last-resort boundary: replaces the root layout, so it carries its own styles. */
export default function GlobalError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", background: "#2B050C", color: "#FDF0EE", display: "grid", placeItems: "center", minHeight: "100dvh", margin: 0, textAlign: "center" }}>
        <title>Something went wrong · SoftLifeMatch</title>
        <div>
          <h1>Something went wrong</h1>
          <p>Please try again.</p>
          <button onClick={() => retry()} style={{ border: 0, borderRadius: 999, background: "#FDF0EE", color: "#2B050C", padding: "12px 22px", fontWeight: 600 }}>
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
