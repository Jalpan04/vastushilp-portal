"use client";

import React from "react";
import { PortalCard } from "@/components/ui/PortalCard";

const WORK_ITEMS = [
  { href: "/work/reimbursement", title: "Reimbursements" },
  { href: "/work/leave", title: "Leave Request" },
  { href: "/work/cv", title: "CV" },
  { href: "/onboarding", title: "Onboarding" },
  { href: "/work/deboarding", title: "Deboarding" },
  { href: "/meetings", title: "Meetings" },
];

export default function WorkHubPage() {
  return (
    <div className="container page-section">
      <div className="page-header">
        <h1 className="page-title">Work</h1>
      </div>

      <section data-tour="work-grid">
        <div className="grid-3">
          {WORK_ITEMS.map((item) => (
            <PortalCard key={item.href} href={item.href} title={item.title} />
          ))}
        </div>
      </section>
    </div>
  );
}
