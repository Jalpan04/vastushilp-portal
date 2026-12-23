"use client";

import React from "react";
import { ExternalLink } from "lucide-react";
import { FileLibraryView } from "@/components/features/FileLibraryView";
import { LIBRARY_LINKS, SectionNav } from "@/components/features/SectionNav";

const GITHUB_ORG = "https://github.com/VASTUSHILPA-SANGATH-LLP";

const SOFTWARE_AI_CARDS = [
  { href: GITHUB_ORG, title: "File Folder Setup" },
  { href: GITHUB_ORG, title: "NBC Chatbot" },
  { href: GITHUB_ORG, title: "Archicad Inspection Plugin" },
  { href: GITHUB_ORG, title: "Prompt Bank" },
];

export default function SoftwareAiPage() {
  return (
    <div className="container page-section">
      <div className="page-header">
        <h1 className="page-title">Software &amp; AI</h1>
      </div>
      <SectionNav links={LIBRARY_LINKS} />

      <section style={{ marginBottom: 44 }}>
        <div className="grid-3">
          {SOFTWARE_AI_CARDS.map((card) => (
            <a
              key={card.title}
              href={card.href}
              target="_blank"
              rel="noreferrer"
              className="card card-interactive form-hub-card"
            >
              <h2 style={{ fontSize: "1.4rem", fontWeight: 400, letterSpacing: "-0.02em", lineHeight: 1.2 }}>
                {card.title}
              </h2>
              <div className="row-between">
                <span className="tabular muted text-xs">GitHub Download</span>
                <ExternalLink size={15} strokeWidth={1.65} className="form-hub-arrow" />
              </div>
            </a>
          ))}
        </div>
      </section>

      <section>
        <FileLibraryView
          category="ai_resource"
          title="Prompt Bank Files"
          emptyText="No prompt bank files uploaded yet."
        />
      </section>
    </div>
  );
}
