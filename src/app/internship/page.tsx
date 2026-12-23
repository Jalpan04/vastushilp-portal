"use client";

import React from "react";
import { BackLink } from "@/components/ui/BackLink";
import { PageDocView } from "@/components/features/PageDocView";
import { FileLibraryView } from "@/components/features/FileLibraryView";
import { ONBOARDING_LINKS, SectionNav } from "@/components/features/SectionNav";

export default function InternshipPage() {
  return (
    <div className="container page-section">
      <BackLink fallbackHref="/forms" />
      <div className="page-header">
        <h1 className="page-title">Internship Format</h1>
      </div>
      <SectionNav links={ONBOARDING_LINKS} />

      <PageDocView slug="internship-format" fallbackTitle="Internship Format" />

      <section style={{ marginTop: 40 }}>
        <FileLibraryView category="template" title="Downloadable Templates" />
      </section>
    </div>
  );
}
