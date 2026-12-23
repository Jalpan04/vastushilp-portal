"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { RotateCcw } from "lucide-react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="container page-section">
      <div className="card" style={{ maxWidth: 560, padding: 32 }}>
        <div className="tabular text-xs" style={{ color: "var(--accent)", fontWeight: 600, letterSpacing: "0.1em", marginBottom: 8 }}>
          APPLICATION ERROR
        </div>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 400, marginBottom: 10 }}>
          Something went wrong on this page.
        </h1>
        <p className="secondary text-sm" style={{ marginBottom: 20 }}>
          {error.message || "An unexpected error occurred while rendering this view."}
        </p>
        <div className="row">
          <button type="button" className="btn btn-ink btn-sm" onClick={() => reset()}>
            <RotateCcw size={14} strokeWidth={1.65} /> Try Again
          </button>
          <Link href="/" className="btn btn-hairline btn-sm">
            Go Home
          </Link>
        </div>
      </div>
    </div>
  );
}
