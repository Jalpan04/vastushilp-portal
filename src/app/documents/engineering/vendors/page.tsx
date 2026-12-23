"use client";

import React from "react";
import { Download } from "lucide-react";
import { BackLink } from "@/components/ui/BackLink";

const VENDOR_CARDS = [
  {
    id: 40,
    title: "Vendors Directory Format",
    filename: "2. Vendors Directory.xlsx",
    meta: "Download .xlsx",
  },
];

export default function EngineeringVendorsPage() {
  return (
    <div className="container page-section">
      <BackLink fallbackHref="/documents/engineering" />
      <div className="page-header">
        <h1 className="page-title">Vendor List</h1>
      </div>

      <div className="grid-3">
        {VENDOR_CARDS.map((card) => (
          <a
            key={card.id}
            href={`/api/files/${card.id}/download`}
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
