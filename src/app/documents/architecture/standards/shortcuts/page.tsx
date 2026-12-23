"use client";

import React, { useMemo, useState } from "react";
import { Download, Search, X } from "lucide-react";
import { BackLink } from "@/components/ui/BackLink";

interface ShortcutRow {
  command: string;
  shortcut: string;
  procedure: string;
}

interface ShortcutGroup {
  category: string;
  rows: ShortcutRow[];
}

const XML_SCHEMES = [
  { id: 115, title: "Aniruddha Shortcuts", filename: "VSC_Aniruddha_Shortcuts.xml" },
  { id: 116, title: "Pranchal Shortcuts", filename: "VSC_PRANCHAL.xml" },
  { id: 117, title: "Saurav Shortcuts", filename: "VSC_Saurav.xml" },
  { id: 118, title: "Ritika Shortcuts", filename: "VSS_Ritika.xml" },
];

const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    category: "Drawing & Modeling",
    rows: [
      { command: "Text", shortcut: "T", procedure: "Text Tool" },
      { command: "Fill", shortcut: "'", procedure: "Fill Tool" },
      { command: "Line", shortcut: "V", procedure: "Line Tool" },
      { command: "Arc / Circle", shortcut: "1", procedure: "Arc / Circle Tool" },
      { command: "Polyline", shortcut: "2", procedure: "Polyline Tool" },
      { command: "Spline", shortcut: "3", procedure: "Spline Tool" },
      { command: "Dimension", shortcut: "M", procedure: "Dimension Tool" },
      { command: "Wall", shortcut: "9", procedure: "Wall Tool" },
      { command: "Column", shortcut: "L", procedure: "Column Tool" },
      { command: "Beam", shortcut: "B", procedure: "Beam Tool" },
      { command: "Slab", shortcut: "U", procedure: "Slab Tool" },
      { command: "Window", shortcut: "W", procedure: "Window Tool" },
      { command: "Door", shortcut: "D", procedure: "Door Tool" },
      { command: "Zone", shortcut: "opt '", procedure: "Zone Tool" },
    ],
  },
  {
    category: "Selection",
    rows: [
      { command: "Selection", shortcut: "X", procedure: "Activates the selection mode" },
      { command: "Marquee", shortcut: "0 (zero)", procedure: "Draws a marquee for selection (thick marquee selects all floors)" },
      { command: "Quick Sel'n / Magnet Toggle", shortcut: "Spacebar", procedure: "Temporarily enables/disables selection of elements by their surfaces" },
      { command: "Select Elements", shortcut: "⌘ opt A", procedure: "Find & Select" },
      { command: "Highlight Toggle", shortcut: "TAB", procedure: "Toggles among overlapping elements with Highlight (selection or element input)" },
      { command: "Element Snap Toggle", shortcut: "Spacebar", procedure: "When element snap is on: toggles among moving element's snappable points" },
      { command: "Switch Geometry Methods", shortcut: "G", procedure: "Switches among the Geometry Methods in the Info Box" },
      { command: "Switch Construction Methods", shortcut: "⌥C", procedure: "Switches among the Construction Methods in the Info Box" },
    ],
  },
  {
    category: "Editing",
    rows: [
      { command: "Element Selection Settings", shortcut: "S or ⌘T", procedure: "Brings up the selection settings dialogue box" },
      { command: "Drag", shortcut: "M or ⌘M", procedure: "Drags the selected items" },
      { command: "Rotate", shortcut: "R or =", procedure: "Rotates the selected items" },
      { command: "Mirror", shortcut: "7", procedure: "Mirrors the selected items" },
      { command: "Fillet / Chamfer", shortcut: "8", procedure: "Applies a fillet or chamfer to the selected element(s)" },
      { command: "Intersect", shortcut: "⌘J", procedure: "Stretches or shrinks the selected lines/arcs or walls until the intersection point" },
      { command: "Explode", shortcut: "⌘=", procedure: "Explodes elements" },
      { command: "Adjust", shortcut: "⌘-", procedure: "Adjusts the selected items to a line or other item" },
      { command: "Trim", shortcut: "⌘ Click", procedure: "If no selection: trims the clicked part of an element beyond the endpoint or intersection point" },
      { command: "Offset", shortcut: "O", procedure: "Offsets selected element(s)" },
      { command: "Group", shortcut: "⌘G", procedure: "Creates a new group with the selected items" },
      { command: "Ungroup", shortcut: "⌘U", procedure: "Removes the effect of the last group command on the selected items" },
      { command: "Suspend Groups On/Off", shortcut: "opt G", procedure: "Toggle suspension of group" },
      { command: "Bring to Front", shortcut: "⌘F", procedure: "Brings the selected items to front" },
      { command: "Send to Back", shortcut: "⌘B", procedure: "Sends the selected items to back" },
      { command: "Pick Up Parameters", shortcut: "Alt", procedure: "Pick an element's parameters to be the default" },
      { command: "Delete / Cancel Input", shortcut: "Backspace", procedure: "During input: cancel the operation; otherwise deletes the selected item(s)" },
      { command: "Inject Parameters", shortcut: "opt ⌘", procedure: "Inject the default parameters into an element" },
      { command: "Magic Wand", shortcut: "Spacebar", procedure: "Activate the Magic Wand tool on the fly with other tools" },
      { command: "Delete Elements", shortcut: "Delete", procedure: "Delete selected elements" },
      { command: "Multiply", shortcut: "⌘D", procedure: "Multiplies in various ways (copy and array)" },
      { command: "Cursor Snap Variants", shortcut: "⌥Q", procedure: "Switches among Cursor Snap Variants" },
      { command: "Nudge", shortcut: "⌘ Arrow Keys", procedure: "Nudge up, down, left, right" },
      { command: "Stretch", shortcut: "ctrl S", procedure: "Stretches the selected (covered) corners/ends" },
      { command: "Nudge Fast", shortcut: "opt ⌘ Arrow Keys", procedure: "Nudge up, down, left, right (large step)" },
    ],
  },
  {
    category: "Exploring",
    rows: [
      { command: "Zoom Extents", shortcut: "—", procedure: "Fits all contents in 2D window (plan, section, elevation, detail, or worksheet)" },
      { command: "Go Up / Down a Story", shortcut: "F1 / F2", procedure: "Navigates up or down one story" },
      { command: "Show Plan Window", shortcut: "⌘2", procedure: "Brings the plan window to front" },
      { command: "Selected 3D", shortcut: "⌘4", procedure: "Shows selected or Marqueed 3D" },
      { command: "All 3D", shortcut: "⌘3", procedure: "Shows All 3D (with respective filtered & cut plane setting)" },
      { command: "Orbit", shortcut: "⌘5", procedure: "Activates orbiting of model in 3D window" },
      { command: "Walk", shortcut: "⌘6", procedure: "Enables walk-through in 3D window" },
      { command: "Zoom", shortcut: "Z", procedure: "Zoom by dragging a window" },
      { command: "Cancel Operation", shortcut: "Esc", procedure: "Cancel input, remove guide lines, deselect items/Marquee, or switch to Arrow tool" },
      { command: "Layers...", shortcut: "⌘1", procedure: "Layer control dialogue box" },
      { command: "Measure", shortcut: "D or ctrl D", procedure: "Measure distance, cumulative distance, angle, and area onscreen" },
      { command: "Element Information", shortcut: "Ctrl E (Alt E Win)", procedure: "Opens Element Information palette" },
      { command: "Trace On/Off", shortcut: "F4", procedure: "Toggles Trace reference On/Off" },
    ],
  },
  {
    category: "Palettes",
    rows: [
      { command: "Info Box Palette", shortcut: "opt I", procedure: "Show/hide Info Box palette" },
      { command: "Favorites", shortcut: "F", procedure: "Show/hide Favorites palette" },
      { command: "Navigator", shortcut: "N", procedure: "Show/hide Navigator" },
      { command: "Previous Tool in Toolbox", shortcut: "PageUp", procedure: "Activates the tool located above the currently active tool in the Classic Toolbox" },
      { command: "Next Tool in Toolbox", shortcut: "PageDown", procedure: "Activates the tool located below the currently active tool in the Classic Toolbox" },
    ],
  },
  {
    category: "Attributes",
    rows: [
      { command: "Layers...", shortcut: "⌘1", procedure: "Layer setting dialogue box" },
      { command: "Composites...", shortcut: "Alt C", procedure: "Composite setting dialogue box" },
      { command: "Zone Categories...", shortcut: "Alt Z", procedure: "Zone category setting dialogue box" },
      { command: "Pens & Colors...", shortcut: "Alt P", procedure: "Pensets & colors" },
      { command: "Fill Types...", shortcut: "Alt F", procedure: "Opens Fill Type settings" },
    ],
  },
  {
    category: "Rendering",
    rows: [
      { command: "Previous Tool in Toolbox", shortcut: "PageUp", procedure: "Activates the tool located above the currently active tool in the Classic Toolbox" },
      { command: "Next Tool in Toolbox", shortcut: "PageDown", procedure: "Activates the tool located below the currently active tool in the Classic Toolbox" },
      { command: "Rendering Settings...", shortcut: "Alt F7", procedure: "Opens Rendering Settings dialogue box" },
      { command: "Render the Scene", shortcut: "F7", procedure: "Renders the current scene of 3D window" },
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
                r.procedure.toLowerCase().includes(q)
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

      <section style={{ marginBottom: 40 }} className="stack-sm">
        <h2 className="section-label">Shortcut Schemes (.xml)</h2>
        <div className="grid-2">
          {XML_SCHEMES.map((scheme) => (
            <a
              key={scheme.id}
              href={`/api/files/${scheme.id}/download`}
              download={scheme.filename}
              className="card card-interactive row-between"
              style={{ padding: "18px 20px" }}
            >
              <div>
                <div style={{ fontWeight: 500 }}>{scheme.title}</div>
                <div className="tabular muted text-xs">{scheme.filename}</div>
              </div>
              <div className="row" style={{ gap: 8 }}>
                <span className="file-ext-tag">XML</span>
                <Download size={15} strokeWidth={1.65} className="muted" />
              </div>
            </a>
          ))}
        </div>
      </section>

      <section className="stack-md">
        <div className="section-head">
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

        <div className="stack-lg">
          {filteredGroups.map((group) => (
            <div key={group.category} className="stack-xs">
              <h2 className="section-label">{group.category}</h2>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ width: "26%" }}>Command Name</th>
                      <th style={{ width: "18%" }}>Shortcut</th>
                      <th>Command Procedure</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.rows.map((r) => (
                      <tr key={`${group.category}-${r.command}-${r.shortcut}`}>
                        <td className="cell-sans" style={{ fontWeight: 500 }}>{r.command}</td>
                        <td>
                          <span className="file-ext-tag" style={{ textTransform: "none" }}>
                            {r.shortcut}
                          </span>
                        </td>
                        <td className="cell-sans muted">{r.procedure}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>

        <div className="muted text-xs" style={{ paddingTop: 8 }}>
          Note from studio sheet: Merge / Fill consolidation.
        </div>
      </section>
    </div>
  );
}
