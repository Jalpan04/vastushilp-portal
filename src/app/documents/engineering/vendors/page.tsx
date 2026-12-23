"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { FileLibraryView } from "@/components/features/FileLibraryView";

export default function EngineeringVendorsPage() {
  return (
    <div className="container page-section">
      <div className="no-print" style={{ marginBottom: 12 }}>
        <Link href="/documents/engineering" className="link-underline muted text-xs row" style={{ gap: 6, width: "fit-content" }}>
          <ArrowLeft size={13} strokeWidth={1.65} /> Back
        </Link>
      </div>
      <div className="page-header">
        <h1 className="page-title">Vendor List</h1>
      </div>

      <FileLibraryView
        category="tender"
        fixedSubcategory="Directories"
        emptyText="No vendor list files uploaded yet."
      />
    </div>
  );
}
