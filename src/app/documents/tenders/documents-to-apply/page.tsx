"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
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
      <div className="no-print" style={{ marginBottom: 12 }}>
        <Link href="/documents/tenders" className="link-underline muted text-xs row" style={{ gap: 6, width: "fit-content" }}>
          <ArrowLeft size={13} strokeWidth={1.65} /> Back
        </Link>
      </div>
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
