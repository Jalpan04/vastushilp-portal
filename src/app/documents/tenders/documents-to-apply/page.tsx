"use client";

import React from "react";
import { BackLink } from "@/components/ui/BackLink";
import { FileLibraryView } from "@/components/features/FileLibraryView";

const TENDER_REQUIRED_DOCS = [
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

      <section style={{ marginBottom: 32 }}>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Required Document</th>
                <th style={{ width: 160 }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {TENDER_REQUIRED_DOCS.map((label) => (
                <tr key={label}>
                  <td className="cell-sans">{label}</td>
                  <td><span className="badge badge-muted">Placeholder</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <FileLibraryView
        category="tender"
        title="Existing Tender Files"
        emptyText="No tender documents uploaded yet."
      />
    </div>
  );
}
