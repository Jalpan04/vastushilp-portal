"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { FileLibraryView } from "@/components/features/FileLibraryView";

const PLACEHOLDER_ITEMS = [
  "3D Work Environment",
  "Shortcut PDF + Scheme",
];

export default function ArchicadStandardsPage() {
  return (
    <div className="container page-section">
      <div className="no-print" style={{ marginBottom: 12 }}>
        <Link href="/documents/architecture" className="link-underline muted text-xs row" style={{ gap: 6, width: "fit-content" }}>
          <ArrowLeft size={13} strokeWidth={1.65} /> Back
        </Link>
      </div>
      <div className="page-header">
        <h1 className="page-title">Archicad Standards</h1>
      </div>

      <section style={{ marginBottom: 32 }}>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Standard Item</th>
                <th style={{ width: 160 }}>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="cell-sans" style={{ fontWeight: 500 }}>3D Modelling Tips &amp; Hacks</td>
                <td><span className="badge badge-ok">Available</span></td>
              </tr>
              {PLACEHOLDER_ITEMS.map((item) => (
                <tr key={item}>
                  <td className="cell-sans">{item}</td>
                  <td><span className="badge badge-muted">Placeholder</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <FileLibraryView
        category="standard"
        showVersion
        emptyText="No Archicad standard files uploaded yet."
      />
    </div>
  );
}
