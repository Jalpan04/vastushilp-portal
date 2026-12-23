"use client";

import React from "react";
import { Download } from "lucide-react";
import { BackLink } from "@/components/ui/BackLink";
import { FileLibraryView } from "@/components/features/FileLibraryView";

const STANDARD_CARDS: Array<{
  title: string;
  href?: string;
  placeholder?: boolean;
}> = [
  { title: "3D Modelling Tips & Hacks", href: "/api/files/5/download" },
  { title: "3D Work Environment", placeholder: true },
  { title: "Shortcut PDF + Scheme", placeholder: true },
];

export default function ArchicadStandardsPage() {
  return (
    <div className="container page-section">
      <BackLink fallbackHref="/documents/architecture" />
      <div className="page-header">
        <h1 className="page-title">Archicad Standards</h1>
      </div>

      <section style={{ marginBottom: 40 }}>
        <div className="grid-3">
          {STANDARD_CARDS.map((card) =>
            card.href ? (
              <a key={card.title} href={card.href} className="card card-interactive form-hub-card">
                <h2 style={{ fontSize: "1.3rem", fontWeight: 400, letterSpacing: "-0.02em", lineHeight: 1.25 }}>
                  {card.title}
                </h2>
                <div className="row-between">
                  <span className="tabular muted text-xs">Download</span>
                  <Download size={15} strokeWidth={1.65} className="form-hub-arrow" />
                </div>
              </a>
            ) : (
              <div
                key={card.title}
                className="card form-hub-card"
                style={{ opacity: 0.65, cursor: "default" }}
              >
                <h2 style={{ fontSize: "1.3rem", fontWeight: 400, letterSpacing: "-0.02em", lineHeight: 1.25 }}>
                  {card.title}
                </h2>
                <div className="row-between">
                  <span className="badge badge-muted">Placeholder</span>
                </div>
              </div>
            )
          )}
        </div>
      </section>

      <FileLibraryView
        category="standard"
        showVersion
        emptyText="No Archicad standard files uploaded yet."
      />
    </div>
  );
}
