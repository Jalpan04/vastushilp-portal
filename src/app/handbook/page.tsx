"use client";

import React from "react";
import { BackLink } from "@/components/ui/BackLink";
import { PageDocView } from "@/components/features/PageDocView";
import { ONBOARDING_LINKS, SectionNav } from "@/components/features/SectionNav";

export default function HandbookPage() {
  return (
    <div className="container page-section">
      <BackLink fallbackHref="/forms" />
      <div className="page-header">
        <h1 className="page-title">Employee Handbook</h1>
      </div>
      <SectionNav links={ONBOARDING_LINKS} />
      <PageDocView slug="handbook" showToc showSearch showPrint showVersion fallbackTitle="Employee Handbook" />
    </div>
  );
}
