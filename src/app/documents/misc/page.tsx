"use client";

import React from "react";
import { FileLibraryView } from "@/components/features/FileLibraryView";
import { DOCUMENTS_LINKS, SectionNav } from "@/components/features/SectionNav";

export default function MiscDocsPage() {
  return (
    <div className="container page-section">
      <div className="page-header">
        <h1 className="page-title">Misc</h1>
      </div>
      <SectionNav links={DOCUMENTS_LINKS} />
      <FileLibraryView category="misc" />
    </div>
  );
}
