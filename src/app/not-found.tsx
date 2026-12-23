import React from "react";
import Link from "next/link";
import { HairlineFigure } from "@/components/ui/HairlineFigure";

export default function NotFoundPage() {
  return (
    <div className="container page-section">
      <div className="card" style={{ maxWidth: 520, padding: 32 }}>
        <div style={{ marginBottom: 12 }}>
          <HairlineFigure variant="elevation" size={136} />
        </div>
        <div
          className="tabular"
          style={{
            fontSize: "2.5rem",
            fontWeight: 500,
            lineHeight: 1,
            color: "var(--accent)",
            marginBottom: 12,
          }}
        >
          404
        </div>
        <h1 style={{ fontSize: "1.35rem", fontWeight: 400, marginBottom: 8 }}>
          Page not found.
        </h1>
        <p className="secondary text-sm" style={{ marginBottom: 20 }}>
          This route does not exist or has been moved inside the studio portal.
        </p>
        <Link href="/" className="btn btn-ink btn-sm">
          Return Home
        </Link>
      </div>
    </div>
  );
}
