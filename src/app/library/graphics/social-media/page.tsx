"use client";

import React from "react";
import { Download } from "lucide-react";
import { BackLink } from "@/components/ui/BackLink";

const INSTAGRAM_CARDS = [
  {
    key: "instagram-hiring",
    title: "Hiring Template",
    filename: "HIRING TEMPLATE.zip",
    meta: "Download .zip",
  },
  {
    key: "instagram-story",
    title: "Story Post Format",
    filename: "STORY POST FORMAT.indd",
    meta: "Download .indd",
  },
];

export default function GraphicsSocialMediaPage() {
  return (
    <div className="container page-section">
      <BackLink fallbackHref="/library/graphics" />
      <div className="page-header">
        <h1 className="page-title">Instagram Templates</h1>
      </div>

      <div className="grid-3">
        {INSTAGRAM_CARDS.map((card) => (
          <a
            key={card.key}
            href={`/api/graphics?item=${card.key}`}
            download={card.filename}
            className="card card-interactive form-hub-card"
          >
            <h2 style={{ fontSize: "1.3rem", fontWeight: 400, letterSpacing: "-0.02em", lineHeight: 1.25 }}>
              {card.title}
            </h2>
            <div className="row-between">
              <span className="tabular muted text-xs">{card.meta}</span>
              <Download size={15} strokeWidth={1.65} className="form-hub-arrow" />
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}
