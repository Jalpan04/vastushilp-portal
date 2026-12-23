"use client";

import React from "react";
import { LIBRARY_LINKS, SectionNav } from "@/components/features/SectionNav";
import { PortalCard } from "@/components/ui/PortalCard";

const GITHUB_CARDS = [
  { href: "https://github.com/VASTUSHILPA-SANGATH-LLP/Shilp-Setup/releases", title: "File Folder Setup" },
  { href: "https://github.com/VASTUSHILPA-SANGATH-LLP/Shilp-Suchi/releases", title: "NBC Chatbot" },
  { href: "https://github.com/VASTUSHILPA-SANGATH-LLP/Shilp-sahi/releases", title: "Archicad Inspection Plugin" },
];

export default function SoftwareAiPage() {
  return (
    <div className="container page-section">
      <div className="page-header">
        <h1 className="page-title">Software &amp; AI</h1>
      </div>
      <SectionNav links={LIBRARY_LINKS} />

      <div className="grid-3">
        {GITHUB_CARDS.map((card) => (
          <PortalCard
            key={card.title}
            href={card.href}
            title={card.title}
            variant="external"
            actionLabel="GitHub Download"
          />
        ))}
        <PortalCard href="/library/software-ai/prompt-bank" title="Prompt Bank" />
        <PortalCard href="/library/software-ai/gemini-styles" title="Gemini Render Styles" />
      </div>
    </div>
  );
}
