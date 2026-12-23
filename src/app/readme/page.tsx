"use client";

import React from "react";
import { BackLink } from "@/components/ui/BackLink";
import { PageDocView } from "@/components/features/PageDocView";

export default function ReadmePage() {
  return (
    <div className="container page-section">
      <BackLink fallbackHref="/" />
      <div className="page-header">
        <h1 className="page-title">Portal Readme</h1>
      </div>
      <PageDocView slug="readme" showToc fallbackTitle="Portal Readme" />
    </div>
  );
}
