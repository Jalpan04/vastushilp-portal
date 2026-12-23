"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { HairlineFigure } from "@/components/ui/HairlineFigure";

export default function TermsOfContractPage() {
  return (
    <div className="container page-section">
      <div className="no-print" style={{ marginBottom: 12 }}>
        <Link href="/documents/engineering" className="link-underline muted text-xs row" style={{ gap: 6, width: "fit-content" }}>
          <ArrowLeft size={13} strokeWidth={1.65} /> Back
        </Link>
      </div>
      <div className="page-header">
        <h1 className="page-title">Terms of Contract</h1>
      </div>

      <div className="empty-state">
        <HairlineFigure variant="sheets" size={124} />
        <div>Placeholder — upload Terms of Contract files in Admin Console when ready.</div>
      </div>
    </div>
  );
}
