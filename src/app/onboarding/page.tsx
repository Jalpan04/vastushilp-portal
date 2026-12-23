"use client";

import React, { useState } from "react";
import { Tabs } from "@/components/ui/Tabs";
import { BackLink } from "@/components/ui/BackLink";
import { PageDocView } from "@/components/features/PageDocView";
import { ONBOARDING_LINKS, SectionNav } from "@/components/features/SectionNav";

export default function OnboardingPage() {
  const [track, setTrack] = useState("intern");

  return (
    <div className="container page-section">
      <BackLink fallbackHref="/forms" />
      <div className="page-header">
        <h1 className="page-title">Day-1 Checklist</h1>
      </div>
      <SectionNav links={ONBOARDING_LINKS} />

      <div style={{ marginBottom: 24 }}>
        <Tabs
          items={[
            { id: "intern", label: "Intern Track" },
            { id: "staff", label: "Staff Track" },
          ]}
          activeId={track}
          onChange={setTrack}
        />
      </div>

      <div key={track} className="tab-panel-enter">
        <PageDocView
          slug={track === "intern" ? "onboarding-intern" : "onboarding-staff"}
          fallbackTitle="Onboarding Guide"
        />
      </div>
    </div>
  );
}
