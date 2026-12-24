"use client";

import React from "react";
import Link from "next/link";
import { ArrowDown, Download } from "lucide-react";
import { LIBRARY_LINKS, SectionNav } from "@/components/features/SectionNav";

type GraphicsMainCard =
  | { kind: "link"; title: string; href: string; meta: string }
  | { kind: "download"; title: string; downloadUrl: string; filename: string; meta: string };

const GRAPHICS_MAIN_CARDS: GraphicsMainCard[] = [
  {
    kind: "download",
    title: "Company Profile Template",
    downloadUrl: "/api/graphics?item=company-profile",
    filename: "VSS_CP_202601029.key",
    meta: "Download .key",
  },
  {
    kind: "link",
    title: "Email Response Template",
    href: "/library/graphics/email-response",
    meta: "Open",
  },
  {
    kind: "link",
    title: "Instagram Templates",
    href: "/library/graphics/social-media",
    meta: "Open",
  },
  {
    kind: "download",
    title: "Keynote Template",
    downloadUrl: "/api/graphics?item=keynote",
    filename: "Keynote Template.key",
    meta: "Download .key",
  },
  {
    kind: "download",
    title: "Project Report Template",
    downloadUrl: "/api/graphics?item=project-report",
    filename: "DYP Report_20260303 Folder.zip",
    meta: "Download .zip",
  },
];

export default function GraphicsPage() {
  return (
    <div className="container page-section">
      <div className="page-header">
        <h1 className="page-title">Graphics &amp; Communication</h1>
      </div>
      <SectionNav links={LIBRARY_LINKS} />

      <div className="grid-3">
        {GRAPHICS_MAIN_CARDS.map((card) =>
          card.kind === "link" ? (
            <Link key={card.title} href={card.href} className="card card-interactive form-hub-card">
              <h2 style={{ fontSize: "1.4rem", fontWeight: 400, letterSpacing: "-0.02em", lineHeight: 1.2 }}>
                {card.title}
              </h2>
              <div className="row-between">
                <span className="tabular muted text-xs">{card.meta}</span>
                <ArrowDown size={16} strokeWidth={1.65} className="form-hub-arrow" />
              </div>
            </Link>
          ) : (
            <a
              key={card.title}
              href={card.downloadUrl}
              download={card.filename}
              className="card card-interactive form-hub-card"
            >
              <h2 style={{ fontSize: "1.4rem", fontWeight: 400, letterSpacing: "-0.02em", lineHeight: 1.2 }}>
                {card.title}
              </h2>
              <div className="row-between">
                <span className="tabular muted text-xs">{card.meta}</span>
                <Download size={15} strokeWidth={1.65} className="form-hub-arrow" />
              </div>
            </a>
          ),
        )}
      </div>
    </div>
  );
}
