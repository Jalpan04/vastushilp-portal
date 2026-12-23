"use client";

import React, { useMemo, useState } from "react";
import { Download, Search, X } from "lucide-react";
import { BackLink } from "@/components/ui/BackLink";

interface ShortcutRow {
  command: string;
  shortcut: string;
  procedure?: string;
}

interface ShortcutGroup {
  category: string;
  rows: ShortcutRow[];
}

const XML_SCHEMES = [
  { id: 115, title: "Aniruddha", filename: "VSC_Aniruddha_Shortcuts.xml" },
  { id: 116, title: "Pranchal", filename: "VSC_PRANCHAL.xml" },
  { id: 117, title: "Saurav", filename: "VSC_Saurav.xml" },
  { id: 118, title: "Ritika", filename: "VSS_Ritika.xml" },
];

const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    category: "Drawing & Modeling",
    rows: [
      { command: "Text", shortcut: "T" },
      { command: "Fill", shortcut: "'" },
      { command: "Line", shortcut: "V" },
      { command: "Arc / Circle", shortcut: "1" },
      { command: "Polyline", shortcut: "2" },
      { command: "Spline", shortcut: "3" },
      { command: "Dimension", shortcut: "M" },
      { command: "Wall", shortcut: "9" },
      { command: "Column", shortcut: "L" },
      { command: "Beam", shortcut: "B" },
      { command: "Slab", shortcut: "U" },
      { command: "Window", shortcut: "W" },
      { command: "Door", shortcut: "D" },
      { command: "Zone", shortcut: "opt '" },
    ],
  },
  {
    category: "Selection",
    rows: [
      { command: "Selection Mode", shortcut: "X" },
      { command: "Marquee", shortcut: "0", procedure: "Thick marquee selects all floors" },
      { command: "Quick Sel'n / Magnet", shortcut: "Space", procedure: "Toggle selection by surface" },
      { command: "Find & Select", shortcut: "⌘ opt A" },
      { command: "Highlight Toggle", shortcut: "TAB", procedure: "Cycle overlapping elements" },
      { command: "Element Snap Toggle", shortcut: "Space", procedure: "Cycle snappable points" },
      { command: "Geometry Methods", shortcut: "G", procedure: "Switch Info Box geometry" },
      { command: "Construction Methods", shortcut: "⌥C", procedure: "Switch Info Box construction" },
    ],
  },
  {
    category: "Editing",
    rows: [
      { command: "Selection Settings", shortcut: "S / ⌘T" },
      { command: "Drag", shortcut: "M / ⌘M" },
      { command: "Rotate", shortcut: "R / =" },
      { command: "Mirror", shortcut: "7" },
      { command: "Fillet / Chamfer", shortcut: "8" },
      { command: "Intersect", shortcut: "⌘J", procedure: "Stretch/shrink to intersection" },
      { command: "Explode", shortcut: "⌘=" },
      { command: "Adjust", shortcut: "⌘-", procedure: "Extend/trim to line" },
      { command: "Trim", shortcut: "⌘ Click", procedure: "Trim clicked segment" },
      { command: "Offset", shortcut: "O" },
      { command: "Group / Ungroup", shortcut: "⌘G / ⌘U" },
      { command: "Suspend Groups", shortcut: "opt G" },
      { command: "Bring to Front", shortcut: "⌘F" },
      { command: "Send to Back", shortcut: "⌘B" },
      { command: "Pick Up Parameters", shortcut: "Alt" },
      { command: "Inject Parameters", shortcut: "opt ⌘" },
      { command: "Magic Wand", shortcut: "Space", procedure: "Activate on the fly" },
      { command: "Delete / Cancel", shortcut: "Backspace" },
      { command: "Delete Elements", shortcut: "Delete" },
      { command: "Multiply (Array)", shortcut: "⌘D" },
      { command: "Cursor Snap Variants", shortcut: "⌥Q" },
      { command: "Stretch", shortcut: "ctrl S" },
      { command: "Nudge", shortcut: "⌘ Arrows" },
      { command: "Nudge Fast", shortcut: "opt ⌘ Arrows" },
    ],
  },
  {
    category: "Exploring",
    rows: [
      { command: "Go Up / Down Story", shortcut: "F1 / F2" },
      { command: "Show Plan Window", shortcut: "⌘2" },
      { command: "Selected 3D", shortcut: "⌘4", procedure: "Show selected / Marqueed 3D" },
      { command: "All 3D", shortcut: "⌘3" },
      { command: "Orbit", shortcut: "⌘5" },
      { command: "Walk", shortcut: "⌘6" },
      { command: "Zoom Window", shortcut: "Z" },
      { command: "Cancel / Deselect", shortcut: "Esc", procedure: "Cancel, clear guides, Arrow tool" },
      { command: "Layers Dialogue", shortcut: "⌘1" },
      { command: "Measure", shortcut: "D / ctrl D", procedure: "Distance, angle, area" },
      { command: "Element Information", shortcut: "Ctrl E", procedure: "Alt E on Windows" },
      { command: "Trace On / Off", shortcut: "F4" },
    ],
  },
  {
    category: "Palettes",
    rows: [
      { command: "Info Box Palette", shortcut: "opt I" },
      { command: "Favorites", shortcut: "F" },
      { command: "Navigator", shortcut: "N" },
      { command: "Prev Tool in Toolbox", shortcut: "PageUp" },
      { command: "Next Tool in Toolbox", shortcut: "PageDown" },
    ],
  },
  {
    category: "Attributes",
    rows: [
      { command: "Layers", shortcut: "⌘1" },
      { command: "Composites", shortcut: "Alt C" },
      { command: "Zone Categories", shortcut: "Alt Z" },
      { command: "Pens & Colors", shortcut: "Alt P" },
      { command: "Fill Types", shortcut: "Alt F" },
    ],
  },
  {
    category: "Rendering",
    rows: [
      { command: "Rendering Settings", shortcut: "Alt F7" },
      { command: "Render Scene", shortcut: "F7" },
      { command: "Prev / Next Tool", shortcut: "PgUp / PgDn" },
    ],
  },
];

const CATEGORIES = ["All", ...SHORTCUT_GROUPS.map((g) => g.category)];

export default function ArchicadShortcutsPage() {
  const [catFilter, setCatFilter] = useState("All");
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();

  const filteredGroups = useMemo(() => {
    return SHORTCUT_GROUPS.filter((g) => catFilter === "All" || g.category === catFilter)
      .map((g) => ({
        ...g,
        rows: q
          ? g.rows.filter(
              (r) =>
                r.command.toLowerCase().includes(q) ||
                r.shortcut.toLowerCase().includes(q) ||
                (r.procedure || "").toLowerCase().includes(q)
            )
          : g.rows,
      }))
      .filter((g) => g.rows.length > 0);
  }, [catFilter, q]);

  return (
    <div className="container page-section">
      <BackLink fallbackHref="/documents/architecture/standards" />
      <div className="page-header">
        <h1 className="page-title">Archicad Shortcuts</h1>
        <a href="/api/files/114/download" download="ARCHICAD SHORTCUTS.pdf" className="btn btn-hairline btn-sm">
          <Download size={14} strokeWidth={1.65} /> Download PDF
        </a>
      </div>

      {/* Compact single-row XML scheme downloads */}
      <section style={{ marginBottom: 24 }}>
        <div className="row" style={{ gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <span className="section-label" style={{ marginRight: 6 }}>XML Schemes</span>
          {XML_SCHEMES.map((scheme) => (
            <a
              key={scheme.id}
              href={`/api/files/${scheme.id}/download`}
              download={scheme.filename}
              className="btn btn-hairline btn-sm"
              style={{ gap: 8 }}
            >
              <span>{scheme.title}</span>
              <span className="tabular muted text-xs">.xml</span>
              <Download size={13} strokeWidth={1.65} className="muted" />
            </a>
          ))}
        </div>
      </section>

      <div className="section-head" style={{ marginBottom: 20 }}>
        <div className="filter-bar">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              className={`filter-chip ${catFilter === c ? "active" : ""}`}
              onClick={() => setCatFilter(c)}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="input-search-wrap" style={{ position: "relative" }}>
          <Search size={14} strokeWidth={1.65} className="input-search-icon" />
          <input
            type="text"
            className="input-box"
            style={{ width: 220, paddingRight: query ? 28 : undefined }}
            placeholder="Filter commands or keys..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              aria-label="Clear filter"
              onClick={() => setQuery("")}
              style={{ position: "absolute", right: 2, top: "50%", transform: "translateY(-50%)" }}
            >
              <X size={13} strokeWidth={1.65} />
            </button>
          )}
        </div>
      </div>

      {/* Dense 2-column Swiss cheat sheet */}
      <div
        style={{
          columnCount: filteredGroups.length === 1 ? 1 : 2,
          columnGap: 20,
        }}
      >
        {filteredGroups.map((group) => (
          <section
            key={group.category}
            className="card"
            style={{
              breakInside: "avoid",
              pageBreakInside: "avoid",
              marginBottom: 20,
              padding: "16px 20px",
            }}
          >
            <div
              className="row-between"
              style={{
                paddingBottom: 10,
                marginBottom: 6,
                borderBottom: "1px solid var(--hairline)",
              }}
            >
              <h2 className="section-label" style={{ margin: 0, color: "var(--ink)" }}>
                {group.category}
              </h2>
              <span className="tabular muted text-xs">{group.rows.length}</span>
            </div>

            <div>
              {group.rows.map((r, idx) => (
                <div
                  key={`${group.category}-${r.command}-${idx}`}
                  className="row-between"
                  style={{
                    padding: "8px 0",
                    gap: 12,
                    borderBottom: idx === group.rows.length - 1 ? "none" : "1px solid var(--hairline)",
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: "0.9375rem", fontWeight: 500, color: "var(--ink)", lineHeight: 1.25 }}>
                      {r.command}
                    </div>
                    {r.procedure && (
                      <div className="muted text-xs" style={{ marginTop: 2, lineHeight: 1.3 }}>
                        {r.procedure}
                      </div>
                    )}
                  </div>
                  <kbd
                    style={{
                      flexShrink: 0,
                      fontFamily: "var(--font-mono)",
                      fontSize: "0.875rem",
                      fontWeight: 600,
                      color: "var(--ink)",
                      background: "var(--surface)",
                      border: "1px solid var(--hairline-strong)",
                      padding: "4px 10px",
                      lineHeight: 1.2,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {r.shortcut}
                  </kbd>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      <div className="muted text-xs" style={{ paddingTop: 4 }}>
        Note from studio sheet: Merge / Fill consolidation.
      </div>
    </div>
  );
}
