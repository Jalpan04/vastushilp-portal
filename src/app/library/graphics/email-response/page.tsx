"use client";

import React, { useState } from "react";
import { Download, Eye } from "lucide-react";
import { BackLink } from "@/components/ui/BackLink";
import { DocumentViewer, DocumentViewerTarget } from "@/components/ui/DocumentViewer";

const EMAIL_RESPONSE_CARDS = [
  {
    key: "email-jobs",
    kind: "pdf" as const,
    title: "Jobs",
    filename: "Jobs.pdf",
    meta: "Read & Download .pdf",
  },
  {
    key: "email-project",
    kind: "pdf" as const,
    title: "Project",
    filename: "Project.pdf",
    meta: "Read & Download .pdf",
  },
  {
    key: "email-indd",
    kind: "download" as const,
    title: "Email Response Letters",
    filename: "Email responce letters.indd",
    meta: "Download .indd",
  },
];

export default function EmailResponseTemplatePage() {
  const [viewerTarget, setViewerTarget] = useState<DocumentViewerTarget | null>(null);

  return (
    <div className="container page-section">
      <BackLink fallbackHref="/library/graphics" />
      <div className="page-header">
        <h1 className="page-title">Email Response Template</h1>
      </div>

      <div className="grid-3">
        {EMAIL_RESPONSE_CARDS.map((card) =>
          card.kind === "pdf" ? (
            <button
              key={card.key}
              type="button"
              className="card card-interactive form-hub-card"
              style={{ textAlign: "left" }}
              onClick={() =>
                setViewerTarget({
                  title: card.title,
                  filename: card.filename,
                  previewUrl: `/api/graphics?item=${card.key}&preview=1`,
                  downloadUrl: `/api/graphics?item=${card.key}`,
                  inlineUrl: `/api/graphics?item=${card.key}&inline=1`,
                })
              }
            >
              <h2 style={{ fontSize: "1.3rem", fontWeight: 400, letterSpacing: "-0.02em", lineHeight: 1.25 }}>
                {card.title}
              </h2>
              <div className="row-between">
                <span className="tabular muted text-xs">{card.meta}</span>
                <Eye size={15} strokeWidth={1.65} className="form-hub-arrow" />
              </div>
            </button>
          ) : (
            <a
              key={card.key}
              href={`/api/graphics?item=${card.key}`}
              download={card.filename}
              className="card card-interactive form-hub-card"
            >
              <h2 style={{ fontSize: "1.3rem", fontWeight: 400, letterSpacing: "-0.02em", lineHeight: 1.25 }}>
                {card.title}
              </h2>
              <div className="row-between">
                <span className="tabular muted text-xs">{card.meta}</span>
                <Download size={15} strokeWidth={1.65} className="form-hub-arrow" />
              </div>
            </a>
          ),
        )}
      </div>

      <DocumentViewer target={viewerTarget} onClose={() => setViewerTarget(null)} />
    </div>
  );
}
