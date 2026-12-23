"use client";

import React from "react";
import { BackLink } from "@/components/ui/BackLink";
import { FileLibraryView } from "@/components/features/FileLibraryView";

export default function EngineeringVendorsPage() {
  return (
    <div className="container page-section">
      <BackLink fallbackHref="/documents/engineering" />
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
