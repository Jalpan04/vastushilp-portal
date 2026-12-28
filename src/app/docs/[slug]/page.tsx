"use client";

import React from "react";
import { useParams } from "next/navigation";
import { BackLink } from "@/components/ui/BackLink";
import { PageDocView } from "@/components/features/PageDocView";

export default function CustomDocPage() {
  const params = useParams<{ slug: string }>();
  const slug = String(params?.slug || "");
  const fallbackTitle = slug
    ? slug
        .split("-")
        .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
        .join(" ")
    : "Document";

  return (
    <div className="container page-section">
      <BackLink fallbackHref="/" />
      <PageDocView slug={slug} showToc fallbackTitle={fallbackTitle} />
    </div>
  );
}
