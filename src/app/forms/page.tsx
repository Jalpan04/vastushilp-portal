"use client";

import React from "react";
import Link from "next/link";
import { ArrowDown } from "lucide-react";
import { FileLibraryView } from "@/components/features/FileLibraryView";
import { SectionNav, WORK_LINKS } from "@/components/features/SectionNav";

const STUDIO_FORMS = [
  { href: "/forms/travel", title: "Reimbursement" },
  { href: "/forms/leave", title: "Leave Request" },
  { href: "/forms/handover", title: "Employee Handover" },
  { href: "/forms/cv", title: "Curriculum Vitae" },
];

export default function FormsHubPage() {
  return (
    <div className="container page-section">
      <div className="page-header">
        <h1 className="page-title">Studio Forms</h1>
      </div>
      <SectionNav links={WORK_LINKS} />

      <section style={{ marginBottom: 44 }}>
        <div className="grid-3">
          {STUDIO_FORMS.map((fc) => (
            <Link key={fc.href} href={fc.href} className="card card-interactive form-hub-card">
              <h2 style={{ fontSize: "1.4rem", fontWeight: 400, letterSpacing: "-0.02em", lineHeight: 1.2 }}>
                {fc.title}
              </h2>
              <div className="row-between">
                <span className="tabular muted text-xs">Open Form</span>
                <ArrowDown size={16} strokeWidth={1.65} className="form-hub-arrow" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <FileLibraryView category="form_template" title="Blank Forms" emptyText="No blank form downloads uploaded yet." />
      </section>
    </div>
  );
}
