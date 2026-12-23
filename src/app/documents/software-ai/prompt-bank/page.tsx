"use client";

import React, { useState } from "react";
import { Check, Copy, Download, ExternalLink } from "lucide-react";
import { BackLink } from "@/components/ui/BackLink";

interface PromptItem {
  id: string;
  category: "Rendering" | "Drawing QA";
  title: string;
  text: string;
}

const PROMPTS: PromptItem[] = [
  {
    id: "basic-structure",
    category: "Rendering",
    title: "Basic Prompt Structure (Architectural Rendering)",
    text: `Situation: Describe the activity, type of occupants (ethnicity + attire), postures, furniture
Materials: Flooring, ceiling, walls, columns, object-specific surfaces (e.g. Kota stone mirror finish)
Design style: [Specify architectural style]
Time of day, Weather, Lighting: [Soft / direct sunlight / god rays]
Camera lensing: [e.g. 24mm / 35mm architectural lens]
Rendering style: Photorealistic / Architectural render`,
  },
  {
    id: "section-perspective",
    category: "Rendering",
    title: "Section to 3D Sectional Perspective",
    text: `architectural sectional drawing transformed into a 3D sectional perspective,
maintain original cut geometry and proportions,
thick poche walls and clear cut line hierarchy,
spaces revealed in section: multi-level house with staircase, rooms, and terrace,
materials: exposed concrete structure, lime plaster walls, warm wood doors and furniture, stone flooring,
lighting: soft natural daylight entering from openings, diffused ambient light, subtle shadows inside,
atmosphere: inhabited, warm, slightly textured, realistic imperfections,
add human scale elements: furniture, plants, subtle human presence,
depth: foreground cut sharp and dark, background fades slightly with atmospheric perspective,
camera: axonometric / slight perspective (not flat elevation), 35mm lens feel,
composition: sectional cut in foreground, spatial depth beyond,
rendering: photorealistic, global illumination, ambient occlusion, soft shadows, cinematic color grading, high detail`,
  },
  {
    id: "ga-drawing-qa",
    category: "Drawing QA",
    title: "GA Drawing QA Prompt (Plans, Sections & Elevations)",
    text: `Review the attached architectural drawing set as a General Arrangement issue. The required drawing standard is comparable to the supplied reference drawing set: coordinated plans, sections and elevations with grids, overall and key dimensions, room names, door and window tags, levels, section and elevation references, and clear coordination with later specialist and detail packages.

Scope boundary: Do not mark an item as deficient merely because a separate detail, schedule, structural, MEP, false ceiling, waterproofing or finish drawing is expected later. Instead, check whether the GA sheets clearly identify the need for later information through a note, tag, level, reference or drawing callout.

Review criteria:

All sheets
- Drawing title, number, revision, date, scale, project name and issue status are present and consistent.
- Sheet references and section, elevation and detail callouts point to the correct drawing and view.
- Grid lines are consistent between plans, sections and elevations.
- Overall building dimensions and key setting out dimensions are present.
- Levels use one consistent datum and agree between drawings.
- Room names, door tags, window tags and key labels are consistent throughout the set.
- No obsolete references, incomplete callouts, placeholders, duplicated tags or conflicting dimensions are visible.
- The drawing is legible at its stated scale.

Dimension consistency
- Dimension strings add up correctly to stated overall building dimensions.
- Grid to grid dimensions agree with corresponding overall dimensions.
- Repeated dimensions for the same wall, room, opening, terrace or structural bay agree across all sheets.
- Room sizes stated as text agree with dimensioned room extents.
- Opening widths and heights agree between plans, elevations, sections and supplied schedules.
- Floor to floor, floor to ceiling, parapet, roof and skylight heights agree between sections and elevations.
- Levels and vertical dimension chains reconcile to the stated floor, terrace, roof and top of element levels.
- Flag dimensions that appear contradictory, incomplete, duplicated, non additive or likely to create setting out ambiguity.
- Where dimensions cannot be verified from the supplied set, state Review required rather than assuming an error.

Plans
- Each principal room, terrace, verandah, service space and external threshold is named.
- Overall dimensions and key internal dimensions allow the principal layout to be understood and set out.
- Walls, columns, structural grids, door openings and major fixed elements align logically.
- Door swings are clear and do not visibly conflict with furniture, sanitary fixtures, circulation or each other.
- Door and window tags match visible openings and supplied schedules.
- Section, elevation and detail markers cover important spatial and construction changes.
- Levels are shown at relevant floor, terrace, sunken slab, threshold and roof locations.
- Roof and terrace plans show roof extent, parapets and upstands, major openings, equipment zones and intended drainage direction.
- Where roof falls, wet areas, equipment or structural members require later detail, the plan contains a clear note or reference.

Sections
- Sections pass through important spaces, roof changes, double height areas, terraces, wet areas, stairs or level changes.
- Floor, terrace, roof, parapet, skylight, ceiling and ground levels agree with plans and elevations.
- Major wall, slab, column, opening and roof geometry is shown consistently with the plan.
- Ceiling zones, service zones, roof voids and equipment zones are represented where they affect the GA design.
- Key transitions are identified: terrace to room, roof edge, parapet, external ground, wet area, double height space and skylight or opening.
- Section references and labels match relevant plan markers.
- Structural and specialist information expected later is clearly deferred or referenced, rather than contradicted.

Elevations
- Every external face is represented, correctly titled and identifiable from the plan.
- Openings, major roof forms, parapets, terraces, skylights and projecting elements align with plans and sections.
- Grid positions and building heights agree with plans and sections.
- Principal floor, terrace, roof and parapet levels are shown.
- The relationship between finished floor level, plinth and external ground is clear at GA level.
- Door and window tags shown in elevations agree with plans and schedules.
- Major facade materials or intended facade zones are identified where necessary to understand the design; detailed finish build ups may be deferred.
- Elevation and section callouts are complete and correctly referenced.

Cross drawing coordination
- Plan geometry matches sections and elevations.
- Building length, width, heights and key opening positions do not conflict.
- Roof and terrace plans agree with roof forms shown in sections and elevations.
- Columns and grids are consistent with the architectural layout.
- Door and window counts, types and positions are consistent across drawings.
- No visible clash exists between major architectural elements and shown service or equipment zones.
- Any item requiring structural, MEP, landscape or specialist confirmation is clearly identified for later coordination.

Required output format:
Return findings only where there is a visible inconsistency, omission, unclear information or unreferenced coordination requirement as a table with columns:
Severity | Sheet and location | Finding | Why it matters at GA stage | Required correction or reference

Severity definitions:
- Major: Prevents reliable understanding, coordination, dimensional setting out or verification of the GA design.
- Minor: Reduces clarity, consistency or document control quality but does not change the design intent.
- Review required: Needs confirmation against a later specialist drawing; do not assume it is an error.

Also, redline or circle with a red circle the issues on the PDFs.`,
  },
  {
    id: "qa-assistant-setup",
    category: "Drawing QA",
    title: "Drawing Checking Assistant — Workflow Setup Prompt",
    text: `The following is a tentative workflow to create an AI quality assurance, drawing-checking assistant for our architectural practice. Review it and break it down step by step so we can use it across the studio for checking tender and GFC drawing sets, and generate the prompts for each stage:

1. Feed drawing standards (door/window symbols, material hatches, annotation styles and labels, lineweights and linetypes, text sizes and fonts, dimensioning conventions, labelling conventions, and required information per drawing type) for the AI to study and summarize.
2. Feed a complete reference drawing set to verify what standards were followed or missed.
3. Feed examples of checked drawings with red marks and red circles.
4. Check a new drawing set and output an organized issue log for controlled issue management.`,
  },
];

const SHARED_STYLES = [
  {
    title: "Bhalka — Dining",
    url: "https://gemini.google.com/shared-style/3755e5f0-ec7f-4811-8a67-bdc15b323853.wISCvRLY22yQc7IQCnjjMw",
  },
  {
    title: "Bhalka — Nighttime",
    url: "https://gemini.google.com/shared-style/45a7583d-b6c7-4877-a937-47e64d7a2cce.mKK6omQJ6SmsxfXDozVmYA",
  },
  {
    title: "Bhalka — Daytime Exterior",
    url: "https://gemini.google.com/shared-style/190e1ba7-2c40-4b32-a607-36a580f9c622.hkDtSMgDfhMap2Z5fxVtmw",
  },
  {
    title: "Foyer — Interior Daytime",
    url: "https://gemini.google.com/shared-style/896d171f-663c-461c-a477-82500367490d.Vi8chX_UL9b89q9c0o8xCA",
  },
];

export default function PromptBankPage() {
  const [filter, setFilter] = useState<"All" | "Rendering" | "Drawing QA">("All");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const visible = filter === "All" ? PROMPTS : PROMPTS.filter((p) => p.category === filter);

  const copyPrompt = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800);
    } catch {}
  };

  return (
    <div className="container page-section">
      <BackLink fallbackHref="/documents/software-ai" />
      <div className="page-header">
        <h1 className="page-title">Prompt Bank</h1>
        <a href="/api/files/38/download" className="btn btn-hairline btn-sm">
          <Download size={14} strokeWidth={1.65} /> Download .docx
        </a>
      </div>

      <div className="section-head" style={{ marginBottom: 24 }}>
        <div className="filter-bar">
          {(["All", "Rendering", "Drawing QA"] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              className={`filter-chip ${filter === cat ? "active" : ""}`}
              onClick={() => setFilter(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="stack-lg" style={{ marginBottom: 40 }}>
        {visible.map((item) => {
          const isCopied = copiedId === item.id;
          return (
            <section key={item.id} className="card stack-md" style={{ padding: 24 }}>
              <div className="row-between" style={{ gap: 12 }}>
                <div className="row" style={{ gap: 10 }}>
                  <h2 style={{ fontSize: "1.1rem", fontWeight: 500, letterSpacing: "-0.01em" }}>
                    {item.title}
                  </h2>
                  <span className="badge">{item.category}</span>
                </div>
                <button
                  type="button"
                  className="btn btn-hairline btn-sm"
                  onClick={() => void copyPrompt(item.id, item.text)}
                >
                  {isCopied ? <Check size={14} strokeWidth={1.65} /> : <Copy size={14} strokeWidth={1.65} />}
                  <span>{isCopied ? "Copied" : "Copy Prompt"}</span>
                </button>
              </div>
              <pre
                style={{
                  margin: 0,
                  padding: 16,
                  background: "var(--surface)",
                  border: "1px solid var(--hairline)",
                  fontFamily: "var(--font-mono)",
                  fontSize: "0.8125rem",
                  lineHeight: 1.6,
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-word",
                  color: "var(--ink)",
                  maxHeight: 360,
                  overflowY: "auto",
                  userSelect: "all",
                }}
              >
                {item.text}
              </pre>
            </section>
          );
        })}
      </div>

      <section className="stack-sm">
        <h2 className="section-label">Shared Gemini Render Styles</h2>
        <div className="grid-2">
          {SHARED_STYLES.map((style) => (
            <a
              key={style.title}
              href={style.url}
              target="_blank"
              rel="noreferrer"
              className="card card-interactive row-between"
              style={{ padding: "16px 20px" }}
            >
              <span style={{ fontWeight: 500 }}>{style.title}</span>
              <ExternalLink size={14} strokeWidth={1.65} className="muted" />
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
