"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { LIBRARY_LINKS, SectionNav } from "@/components/features/SectionNav";

const LIBRARY_TITLES: Record<string, string> = {
  "/library/architecture": "Architecture",
  "/library/engineering": "Engineering",
  "/library/graphics": "Graphics & Communication",
  "/library/software-ai": "Software & AI",
  "/library/tenders": "Tenders",
  "/library/misc": "Misc",
};

export default function LibraryLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const title = LIBRARY_TITLES[pathname];

  // Nested sub-pages keep their own header and Back link untouched
  if (!title) {
    return <>{children}</>;
  }

  return (
    <div className="container page-section">
      <div className="page-header">
        <h1 className="page-title">{title}</h1>
      </div>
      <SectionNav links={LIBRARY_LINKS} />
      <div key={pathname} className="tab-panel-enter">
        {children}
      </div>
    </div>
  );
}
