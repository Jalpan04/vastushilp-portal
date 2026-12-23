"use client";

import React from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          fontFamily: "Poppins, -apple-system, BlinkMacSystemFont, sans-serif",
          background: "#ffffff",
          color: "#000000",
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
        }}
      >
        <div style={{ maxWidth: 500, width: "100%", border: "1px solid #e5e5e5", padding: 32 }}>
          <div style={{ fontSize: "0.75rem", color: "#a8424d", fontWeight: 600, letterSpacing: "0.1em", marginBottom: 8 }}>
            PORTAL ERROR
          </div>
          <h1 style={{ fontSize: "1.45rem", fontWeight: 400, margin: "0 0 10px" }}>
            Unable to render this view.
          </h1>
          <p style={{ fontSize: "0.875rem", color: "#525252", margin: "0 0 20px", lineHeight: 1.55 }}>
            {error.message || "Refresh the page to restore your session."}
          </p>
          <div style={{ display: "flex", gap: 10 }}>
            <button
              type="button"
              onClick={() => reset()}
              style={{
                background: "#000000",
                color: "#ffffff",
                border: "1px solid #000000",
                padding: "8px 16px",
                fontSize: "0.8125rem",
                cursor: "pointer",
              }}
            >
              Reload View
            </button>
            <a
              href="/"
              style={{
                background: "#ffffff",
                color: "#000000",
                border: "1px solid #e5e5e5",
                padding: "8px 16px",
                fontSize: "0.8125rem",
                textDecoration: "none",
              }}
            >
              Return Home
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
