"use client";

import React from "react";
import Link from "next/link";
import { ArrowDown } from "lucide-react";
import { LIBRARY_LINKS, SectionNav } from "@/components/features/SectionNav";

const ARCHITECTURE_CARDS = [
  { href: "/library/architecture/archicad-standards", title: "Archicad Standards" },
  { href: "/library/architecture/documentation-standards", title: "Documentation Standards" },
];

export default function ArchitecturePage() {
  return (
    <div className="container page-section">
      <div className="page-header">
        <h1 className="page-title">Architecture</h1>
      </div>
      <SectionNav links={LIBRARY_LINKS} />

      <div className="grid-3">
        {ARCHITECTURE_CARDS.map((card) => (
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
    </div>
  );
}
