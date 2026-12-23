"use client";

import React from "react";
import { BackLink } from "@/components/ui/BackLink";

const TENDER_REQUIRED_CARDS = [
  "Experience Certificate",
  "Key Personnel CVs",
  "Green Rating Certificates",
  "Project List with Client Details",
];

export default function TenderDocumentsToApplyPage() {
  return (
    <div className="container page-section">
      <BackLink fallbackHref="/documents/tenders" />
      <div className="page-header">
        <h1 className="page-title">Documents to Apply</h1>
      </div>

      <div className="grid-3">
        {TENDER_REQUIRED_CARDS.map((title) => (
          <div
            key={title}
            className="card form-hub-card"
            style={{ opacity: 0.65, cursor: "default" }}
          >
            <h2 style={{ fontSize: "1.3rem", fontWeight: 400, letterSpacing: "-0.02em", lineHeight: 1.25 }}>
              {title}
            </h2>
            <div className="row-between">
              <span className="badge badge-muted">Placeholder</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
