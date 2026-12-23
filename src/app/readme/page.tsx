"use client";

import React from "react";
import { PageDocView } from "@/components/features/PageDocView";

export default function ReadmePage() {
  return (
    <div className="container page-section">
      <div className="page-header">
        <h1 className="page-title">Portal Readme</h1>
      </div>
      <PageDocView slug="readme" showToc fallbackTitle="Portal Readme" />
    </div>
  );
}
