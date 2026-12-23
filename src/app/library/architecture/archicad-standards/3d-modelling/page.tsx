"use client";

import React from "react";
import { Download } from "lucide-react";
import { BackLink } from "@/components/ui/BackLink";

interface GuideSection {
  num: string;
  title: string;
  rules: string[];
}

const MODELLING_SECTIONS: GuideSection[] = [
  {
    num: "01",
    title: "General",
    rules: [
      "When drawing any element, keep the surface the same to avoid unwanted lines in elevation. For exceptions, speak with the project lead.",
      "Keep all elements on the correct layer — layers are self-explanatory. In case of any confusion, confirm with a senior or your project lead.",
      "Check the scale of the file, Model View Options, and Layer Combination before beginning drafting.",
    ],
  },
  {
    num: "02",
    title: "2D Guidelines",
    rules: [
      "Start by drawing 2D guidelines in pen color 10 (red) on layer 2D - Guidelines.",
      "Use the Offset command to create parallel reference lines.",
    ],
  },
  {
    num: "03",
    title: "Walls",
    rules: [
      "Lock the 2D Guidelines layer before drawing walls.",
      "Draw walls using the 2D guidelines as a reference.",
      "Use the Join / Intersect command (Command + J) to connect walls cleanly.",
      "The top of the wall should end at either the beam bottom or unfinished slab bottom, depending on whichever is directly above and lower.",
      "Walls over a sunk slab and not directly above a beam should start from the unfinished sunk slab top.",
      "Walls should ideally be drawn storey-wise rather than continuous across multiple stories.",
    ],
  },
  {
    num: "04",
    title: "Columns",
    rules: [
      "Columns should begin from the unfinished slab top and run continuously across stories up to the top of the top slab or beam of the last storey (or until the column location changes in exceptional cases only).",
    ],
  },
  {
    num: "05",
    title: "Slabs",
    rules: [
      "Make sure walls start from the unfinished slab top of the current storey.",
      "For clean slab edges, extend the slab slightly beyond the guideline and use 'K' to cut it with the guideline as the reference.",
      "Ensure all shaft cutouts are modelled cleanly.",
      "Use existing studio composites for slabs — the three primary types are Regular Floor, Terrace Floor, and Sunk Slab. If creating a new composite, follow studio nomenclature rules.",
    ],
  },
  {
    num: "06",
    title: "Doors & Windows",
    rules: [
      "When placing doors and windows, anchor sill height to the current storey rather than the wall base.",
      "Use empty openings when an opening has a lintel lower than the beam or slab.",
      "If a section cuts through a door, the wall across the width of the door should start from finished floor level rather than top of unfinished slab.",
    ],
  },
  {
    num: "07",
    title: "Beams",
    rules: [
      "Start every beam from the bottom of the unfinished slab.",
      "For perimeter beams, use the building edge as the reference line; for interior beams, use the center line as the reference.",
    ],
  },
  {
    num: "08",
    title: "Staircase",
    rules: [
      "When drawing a dog-legged staircase, leave a minimum 30 cm gap between the two flights.",
    ],
  },
];

export default function ThreeDModellingTipsPage() {
  return (
    <div className="container page-section">
      <BackLink fallbackHref="/library/architecture/archicad-standards" />
      <div className="page-header">
        <h1 className="page-title">3D Modelling Tips &amp; Hacks</h1>
        <a href="/api/files/5/download" className="btn btn-hairline btn-sm">
          <Download size={14} strokeWidth={1.65} /> Download .xlsx
        </a>
      </div>

      <div className="grid-2" style={{ alignItems: "stretch" }}>
        {MODELLING_SECTIONS.map((sec) => (
          <section key={sec.num} className="card stack-md" style={{ padding: 24 }}>
            <div className="row" style={{ gap: 10 }}>
              <span className="tabular text-xs" style={{ color: "var(--accent)", fontWeight: 600 }}>
                {sec.num}
              </span>
              <h2 style={{ fontSize: "1.1rem", fontWeight: 500, letterSpacing: "-0.01em" }}>
                {sec.title}
              </h2>
            </div>
            <ul className="stack-xs" style={{ margin: 0, paddingLeft: 18, color: "var(--ink-secondary)", fontSize: "0.9rem", lineHeight: 1.55 }}>
              {sec.rules.map((rule, idx) => (
                <li key={idx}>{rule}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
