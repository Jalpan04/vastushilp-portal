"use client";

import React from "react";
import Link from "next/link";
import { ArrowDown, Download } from "lucide-react";
import { BackLink } from "@/components/ui/BackLink";

const DOCUMENTATION_CARDS: Array<{
  title: string;
  href?: string;
  downloadName?: string;
  meta?: string;
  placeholder?: boolean;
}> = [
  { title: "Template File (.tpl)", placeholder: true },
  {
    title: "Drawing List",
    href: "/api/files/11/download",
    downloadName: "VSS_Drawing_List.numbers",
    meta: "Download .numbers",
  },
  {
    title: "Transmittal List",
    href: "/api/files/12/download",
    downloadName: "VSS_TRANSMITAL_LIST_FORMAT.numbers",
    meta: "Download .numbers",
  },
  {
    title: "GFC Drawing Checklist",
    href: "/api/files/9/download",
    downloadName: "GFC_Checklist.xlsx",
    meta: "Download .xlsx",
  },
  { title: "Site Visit Report", href: "/forms/site-report" },
  { title: "Snaglist Report", href: "/forms/snag" },
  { title: "MOM", href: "/forms/mom" },
];

export default function DocumentationStandardsPage() {
  return (
    <div className="container page-section">
      <BackLink fallbackHref="/documents/architecture" />
      <div className="page-header">
        <h1 className="page-title">Documentation Standards</h1>
      </div>

      <div className="grid-3">
        {DOCUMENTATION_CARDS.map((card) =>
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
          ) : card.downloadName ? (
            <a
              key={card.title}
              href={card.href}
              download={card.downloadName}
              className="card card-interactive form-hub-card"
            >
              <h2 style={{ fontSize: "1.3rem", fontWeight: 400, letterSpacing: "-0.02em", lineHeight: 1.25 }}>
                {card.title}
              </h2>
              <div className="row-between">
                <span className="tabular muted text-xs">{card.meta || "Download"}</span>
                <Download size={15} strokeWidth={1.65} className="form-hub-arrow" />
              </div>
            </a>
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
