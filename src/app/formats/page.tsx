"use client";

import React from "react";
import Link from "next/link";
import { ArrowDown } from "lucide-react";
import { FileLibraryView } from "@/components/features/FileLibraryView";
import { SectionNav, WORK_LINKS } from "@/components/features/SectionNav";

const STUDIO_FORMATS = [
  { href: "/forms/snag", title: "Snag List" },
  { href: "/forms/site-report", title: "Site Report" },
  { href: "/forms/project-report", title: "Project Report" },
  { href: "/forms/mom", title: "Minutes of Meeting" },
  { href: "/signature", title: "Email Signature" },
];

export default function FormatsHubPage() {
  return (
    <div className="container page-section">
      <div className="page-header">
        <h1 className="page-title">Studio Formats</h1>
      </div>
      <SectionNav links={WORK_LINKS} />

      <section style={{ marginBottom: 44 }}>
        <div className="grid-3">
          {STUDIO_FORMATS.map((fc) => (
            <Link key={fc.href} href={fc.href} className="card card-interactive form-hub-card">
              <h2 style={{ fontSize: "1.4rem", fontWeight: 400, letterSpacing: "-0.02em", lineHeight: 1.2 }}>
                {fc.title}
              </h2>
              <div className="row-between">
                <span className="tabular muted text-xs">Open Format</span>
                <ArrowDown size={16} strokeWidth={1.65} className="form-hub-arrow" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <FileLibraryView category="template" title="Blank Templates" />
      </section>
    </div>
  );
}
