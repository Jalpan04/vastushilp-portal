"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { BackLink } from "@/components/ui/BackLink";
import { PortalCard } from "@/components/ui/PortalCard";

const DEBOARDING_CARDS = [
  { href: "/work/handover/checklist", title: "Handover Checklist" },
  { href: "/work/handover/experience-letter", title: "Experience Letter" },
];

export default function EmployeeDeboardingHubPage() {
  const router = useRouter();

  // Preserve ?edit=<id> links from Submissions / Admin by routing to the matching deboarding form
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("edit");
    if (!id) return;
    fetch(`/api/forms/${id}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { submission?: { payload?: { deboardingKind?: string } } } | null) => {
        const kind = d?.submission?.payload?.deboardingKind;
        if (kind === "experience_letter") {
          router.replace(`/work/handover/experience-letter?edit=${encodeURIComponent(id)}`);
        } else {
          router.replace(`/work/handover/checklist?edit=${encodeURIComponent(id)}`);
        }
      })
      .catch(() => {
        router.replace(`/work/handover/checklist?edit=${encodeURIComponent(id)}`);
      });
  }, [router]);

  return (
    <div className="container page-section">
      <BackLink fallbackHref="/work" />
      <div className="page-header">
        <h1 className="page-title">Employee Deboarding</h1>
      </div>

      <div className="grid-3">
        {DEBOARDING_CARDS.map((card) => (
          <PortalCard key={card.href} href={card.href} title={card.title} />
        ))}
      </div>
    </div>
  );
}
