"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { BackLink } from "@/components/ui/BackLink";
import { PortalCard } from "@/components/ui/PortalCard";

const REIMBURSEMENT_CARDS = [
  { href: "/work/reimbursement/travel", title: "Travel Reimbursement" },
  { href: "/work/reimbursement/food", title: "Food Reimbursement" },
  { href: "/work/reimbursement/material", title: "Material Reimbursement" },
];

export default function ReimbursementsHubPage() {
  const router = useRouter();

  // Preserve ?edit=<id> links from Home / Submissions / Admin by routing to the matching dedicated form
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("edit");
    if (!id) return;
    fetch(`/api/forms/${encodeURIComponent(id)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { submission?: { payload?: { reimbursementType?: string } } } | null) => {
        const raw = d?.submission?.payload?.reimbursementType;
        const kind = raw === "food" || raw === "material" ? raw : "travel";
        router.replace(`/work/reimbursement/${kind}?edit=${encodeURIComponent(id)}`);
      })
      .catch(() => {
        router.replace(`/work/reimbursement/travel?edit=${encodeURIComponent(id)}`);
      });
  }, [router]);

  return (
    <div className="container page-section">
      <BackLink fallbackHref="/work" />
      <div className="page-header">
        <h1 className="page-title">Reimbursements</h1>
      </div>

      <div className="grid-3">
        {REIMBURSEMENT_CARDS.map((card) => (
          <PortalCard key={card.href} href={card.href} title={card.title} />
        ))}
      </div>
    </div>
  );
}
