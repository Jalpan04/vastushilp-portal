"use client";

import React from "react";
import { BackLink } from "@/components/ui/BackLink";
import { PortalCard } from "@/components/ui/PortalCard";

const STUDIO_FORMATS = [
  { href: "/work/snag", title: "Snag List" },
  { href: "/work/site-report", title: "Site Report" },
  { href: "/work/project-report", title: "Project Report" },
  { href: "/work/mom", title: "Minutes of Meeting" },
  { href: "/signature", title: "Email Signature" },
];

export default function FormatsHubPage() {
  return (
    <div className="container page-section">
      <BackLink fallbackHref="/work" />
      <div className="page-header">
        <h1 className="page-title">Studio Formats</h1>
      </div>

      <section>
        <div className="grid-3">
          {STUDIO_FORMATS.map((fc) => (
            <PortalCard key={fc.href} href={fc.href} title={fc.title} />
          ))}
        </div>
      </section>
    </div>
  );
}
