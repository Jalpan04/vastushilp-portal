"use client";

import React from "react";
import Link from "next/link";
import { ArrowDown } from "lucide-react";
import { BackLink } from "@/components/ui/BackLink";

const GRAPHICS_STANDARD_CARDS: Array<{
  title: string;
  href?: string;
  placeholder?: boolean;
}> = [
  { title: "Project Report Template", href: "/forms/project-report" },
  { title: "Keynote Template", href: "/forms/site-report" },
  { title: "Instagram Templates", href: "/documents/graphics/social-media" },
  { title: "Automated Email Response Template", placeholder: true },
  { title: "Company Profile Template", placeholder: true },
];

export default function GraphicsStandardsPage() {
  return (
    <div className="container page-section">
      <BackLink fallbackHref="/documents/graphics" />
      <div className="page-header">
        <h1 className="page-title">Graphics Standards</h1>
      </div>

      <div className="grid-3">
        {GRAPHICS_STANDARD_CARDS.map((card) =>
          card.placeholder ? (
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
          ) : (
            <Link key={card.title} href={card.href!} className="card card-interactive form-hub-card">
              <h2 style={{ fontSize: "1.3rem", fontWeight: 400, letterSpacing: "-0.02em", lineHeight: 1.25 }}>
                {card.title}
              </h2>
              <div className="row-between">
                <span className="tabular muted text-xs">Open</span>
                <ArrowDown size={15} strokeWidth={1.65} className="form-hub-arrow" />
              </div>
            </Link>
          )
        )}
      </div>
    </div>
  );
}
