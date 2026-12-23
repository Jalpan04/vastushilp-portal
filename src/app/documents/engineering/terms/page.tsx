"use client";

import React from "react";
import { BackLink } from "@/components/ui/BackLink";
import { HairlineFigure } from "@/components/ui/HairlineFigure";

export default function TermsOfContractPage() {
  return (
    <div className="container page-section">
      <BackLink fallbackHref="/documents/engineering" />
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
