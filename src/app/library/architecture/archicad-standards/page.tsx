"use client";

import React from "react";
import Link from "next/link";
import { ArrowDown, Download } from "lucide-react";
import { BackLink } from "@/components/ui/BackLink";

export default function ArchicadStandardsPage() {
  return (
    <div className="container page-section">
      <BackLink fallbackHref="/library/architecture" />
      <div className="page-header">
        <h1 className="page-title">Archicad Standards</h1>
      </div>

      <div className="grid-3">
        <a
          href="/api/files/113/download"
          download="Architectural_Profile_24.zip"
          className="card card-interactive form-hub-card"
        >
          <h2 style={{ fontSize: "1.35rem", fontWeight: 400, letterSpacing: "-0.02em", lineHeight: 1.25 }}>
            3D ArchiCad Work Environment
          </h2>
          <div className="row-between">
            <span className="tabular muted text-xs">Download .zip</span>
            <Download size={15} strokeWidth={1.65} className="form-hub-arrow" />
          </div>
        </a>

        <Link href="/library/architecture/archicad-standards/shortcuts" className="card card-interactive form-hub-card">
          <h2 style={{ fontSize: "1.35rem", fontWeight: 400, letterSpacing: "-0.02em", lineHeight: 1.25 }}>
            Archicad Shortcuts
          </h2>
          <div className="row-between">
            <span className="tabular muted text-xs">Open</span>
            <ArrowDown size={15} strokeWidth={1.65} className="form-hub-arrow" />
          </div>
        </Link>

        <Link href="/library/architecture/archicad-standards/3d-modelling" className="card card-interactive form-hub-card">
          <h2 style={{ fontSize: "1.35rem", fontWeight: 400, letterSpacing: "-0.02em", lineHeight: 1.25 }}>
            3D Modelling Tips &amp; Hacks
          </h2>
          <div className="row-between">
            <span className="tabular muted text-xs">Open</span>
            <ArrowDown size={15} strokeWidth={1.65} className="form-hub-arrow" />
          </div>
        </Link>
      </div>
    </div>
  );
}
