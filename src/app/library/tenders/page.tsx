"use client";

import React from "react";
import Link from "next/link";
import { ArrowDown } from "lucide-react";

const TENDER_CARDS = [
  { href: "/library/tenders/documents-to-apply", title: "Documents to Apply" },
];

export default function TendersPage() {
  return (
    <div className="grid-3">
      {TENDER_CARDS.map((card) => (
        <Link key={card.href} href={card.href} className="card card-interactive form-hub-card">
          <h2 style={{ fontSize: "1.4rem", fontWeight: 400, letterSpacing: "-0.02em", lineHeight: 1.2 }}>
            {card.title}
          </h2>
          <div className="row-between">
            <span className="tabular muted text-xs">Open</span>
            <ArrowDown size={16} strokeWidth={1.65} className="form-hub-arrow" />
          </div>
        </Link>
      ))}
    </div>
  );
}
