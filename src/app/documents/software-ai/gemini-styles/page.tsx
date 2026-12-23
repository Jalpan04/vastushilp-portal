"use client";

import React from "react";
import { ExternalLink } from "lucide-react";
import { BackLink } from "@/components/ui/BackLink";

const GEMINI_STYLES = [
  {
    title: "Bhalka — Dining",
    url: "https://gemini.google.com/shared-style/3755e5f0-ec7f-4811-8a67-bdc15b323853.wISCvRLY22yQc7IQCnjjMw",
  },
  {
    title: "Bhalka — Nighttime",
    url: "https://gemini.google.com/shared-style/45a7583d-b6c7-4877-a937-47e64d7a2cce.mKK6omQJ6SmsxfXDozVmYA",
  },
  {
    title: "Bhalka — Daytime Exterior",
    url: "https://gemini.google.com/shared-style/190e1ba7-2c40-4b32-a607-36a580f9c622.hkDtSMgDfhMap2Z5fxVtmw",
  },
  {
    title: "Foyer — Interior Daytime",
    url: "https://gemini.google.com/shared-style/896d171f-663c-461c-a477-82500367490d.Vi8chX_UL9b89q9c0o8xCA",
  },
];

export default function GeminiStylesPage() {
  return (
    <div className="container page-section">
      <BackLink fallbackHref="/documents/software-ai" />
      <div className="page-header">
        <h1 className="page-title">Gemini Render Styles</h1>
      </div>

      <div className="grid-3">
        {GEMINI_STYLES.map((style) => (
          <a
            key={style.title}
            href={style.url}
            target="_blank"
            rel="noreferrer"
            className="card card-interactive form-hub-card"
          >
            <h2 style={{ fontSize: "1.3rem", fontWeight: 400, letterSpacing: "-0.02em", lineHeight: 1.25 }}>
              {style.title}
            </h2>
            <div className="row-between">
              <span className="tabular muted text-xs">Open Style</span>
              <ExternalLink size={15} strokeWidth={1.65} className="form-hub-arrow" />
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}
