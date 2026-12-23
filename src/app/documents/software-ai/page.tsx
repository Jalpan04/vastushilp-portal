"use client";

import React from "react";
import Link from "next/link";
import { ArrowDown, ExternalLink } from "lucide-react";
import { LIBRARY_LINKS, SectionNav } from "@/components/features/SectionNav";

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

        <Link href="/documents/software-ai/prompt-bank" className="card card-interactive form-hub-card">
          <h2 style={{ fontSize: "1.4rem", fontWeight: 400, letterSpacing: "-0.02em", lineHeight: 1.2 }}>
            Prompt Bank
          </h2>
          <div className="row-between">
            <span className="tabular muted text-xs">Open</span>
            <ArrowDown size={16} strokeWidth={1.65} className="form-hub-arrow" />
          </div>
        </Link>

        <Link href="/documents/software-ai/gemini-styles" className="card card-interactive form-hub-card">
          <h2 style={{ fontSize: "1.4rem", fontWeight: 400, letterSpacing: "-0.02em", lineHeight: 1.2 }}>
            Gemini Render Styles
          </h2>
          <div className="row-between">
            <span className="tabular muted text-xs">Open</span>
            <ArrowDown size={16} strokeWidth={1.65} className="form-hub-arrow" />
          </div>
        </Link>
      </div>
    </div>
  );
}
