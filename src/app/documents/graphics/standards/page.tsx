"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { FileLibraryView } from "@/components/features/FileLibraryView";

const GRAPHICS_STANDARD_ITEMS: Array<{ label: string; status: "available" | "placeholder"; href?: string }> = [
  { label: "Project Report Template", status: "available", href: "/forms/project-report" },
  { label: "Keynote Template", status: "available", href: "/forms/site-report" },
  { label: "Instagram Templates", status: "available", href: "/documents/graphics/social-media" },
  { label: "Automated Email Response Template", status: "placeholder" },
  { label: "Company Profile Template", status: "placeholder" },
];

export default function GraphicsStandardsPage() {
  return (
    <div className="container page-section">
      <div className="no-print" style={{ marginBottom: 12 }}>
        <Link href="/documents/graphics" className="link-underline muted text-xs row" style={{ gap: 6, width: "fit-content" }}>
          <ArrowLeft size={13} strokeWidth={1.65} /> Back
        </Link>
      </div>
      <div className="page-header">
        <h1 className="page-title">Graphics Standards</h1>
      </div>

      <section style={{ marginBottom: 32 }}>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Item</th>
                <th style={{ width: 160 }}>Status</th>
                <th className="num" style={{ width: 120 }} aria-label="Open" />
              </tr>
            </thead>
            <tbody>
              {GRAPHICS_STANDARD_ITEMS.map((item) => (
                <tr key={item.label}>
                  <td className="cell-sans" style={{ fontWeight: item.status === "available" ? 500 : 400 }}>
                    {item.label}
                  </td>
                  <td>
                    <span className={`badge ${item.status === "available" ? "badge-ok" : "badge-muted"}`}>
                      {item.status === "available" ? "Available" : "Placeholder"}
                    </span>
                  </td>
                  <td className="num">
                    {item.href && (
                      <Link href={item.href} className="link-underline text-xs row" style={{ gap: 4, justifyContent: "flex-end" }}>
                        Open <ArrowRight size={12} strokeWidth={1.65} />
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <FileLibraryView
        category="graphics_standards"
        emptyText="No graphics standard files uploaded yet."
      />
    </div>
  );
}
