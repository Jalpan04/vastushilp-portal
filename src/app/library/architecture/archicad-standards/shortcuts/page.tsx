"use client";

import React, { useState } from "react";
import { ArrowDown, Download } from "lucide-react";
import { BackLink } from "@/components/ui/BackLink";
import { VssPrintSheet } from "@/components/ui/PrintHeader";
import { copyTextToClipboard } from "@/lib/format";

interface ShortcutItem {
  name: string;
  keys: string;
  note?: string;
}

interface ShortcutGroup {
  title: string;
  items: ShortcutItem[];
}

const PRESETS = [
  { id: 115, name: "Aniruddha", filename: "VSC_Aniruddha_Shortcuts.xml" },
  { id: 116, name: "Pranchal", filename: "VSC_PRANCHAL.xml" },
  { id: 117, name: "Saurav", filename: "VSC_Saurav.xml" },
  { id: 118, name: "Ritika", filename: "VSS_Ritika.xml" },
];

const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: "Drawing & Modeling",
    items: [
      { name: "Text", keys: "T" },
      { name: "Fill", keys: "'" },
      { name: "Line", keys: "V" },
      { name: "Arc / Circle", keys: "1" },
      { name: "Polyline", keys: "2" },
      { name: "Spline", keys: "3" },
      { name: "Dimension", keys: "M" },
      { name: "Wall", keys: "9" },
      { name: "Column", keys: "L" },
      { name: "Beam", keys: "B" },
      { name: "Slab", keys: "U" },
      { name: "Window", keys: "W" },
      { name: "Door", keys: "D" },
      { name: "Zone", keys: "⌥ '" },
    ],
  },
  {
    title: "Selection",
    items: [
      { name: "Selection mode", keys: "X" },
      { name: "Marquee", keys: "0" },
      { name: "Quick sel. / Magnet", keys: "space" },
      { name: "Find & select", keys: "⌘ ⌥ A" },
      { name: "Highlight toggle", keys: "tab" },
      { name: "Element snap toggle", keys: "space" },
      { name: "Geometry methods", keys: "G" },
      { name: "Construction methods", keys: "⌥ C" },
    ],
  },
  {
    title: "Editing",
    items: [
      { name: "Selection settings", keys: "S or ⌘ T" },
      { name: "Drag", keys: "M or ⌘ M" },
      { name: "Rotate", keys: "R or =" },
      { name: "Mirror", keys: "7" },
      { name: "Fillet / Chamfer", keys: "8" },
      { name: "Intersect", keys: "⌘ J" },
      { name: "Explode", keys: "⌘ =" },
      { name: "Adjust", keys: "⌘ -" },
      { name: "Trim", keys: "⌘ click" },
      { name: "Offset", keys: "O" },
      { name: "Group / Ungroup", keys: "⌘ G or ⌘ U" },
      { name: "Suspend groups", keys: "⌥ G" },
      { name: "Bring to front", keys: "⌘ F" },
      { name: "Send to back", keys: "⌘ B" },
      { name: "Pick up parameters", keys: "⌥" },
      { name: "Inject parameters", keys: "⌥ ⌘" },
      { name: "Magic wand", keys: "space" },
      { name: "Delete / Cancel", keys: "⌫" },
      { name: "Delete elements", keys: "fn ⌫" },
      { name: "Multiply (array)", keys: "⌘ D" },
      { name: "Cursor snap variants", keys: "⌥ Q" },
      { name: "Stretch", keys: "⌃ S" },
      { name: "Nudge", keys: "⌘ ← ↑ ↓ →" },
      { name: "Nudge fast", keys: "⌥ ⌘ ← ↑ ↓ →" },
    ],
  },
  {
    title: "Exploring",
    items: [
      { name: "Story up / down", keys: "F1 or F2" },
      { name: "Plan window", keys: "⌘ 2" },
      { name: "Selected 3D", keys: "⌘ 4" },
      { name: "All 3D", keys: "⌘ 3" },
      { name: "Orbit", keys: "⌘ 5" },
      { name: "Walk", keys: "⌘ 6" },
      { name: "Zoom window", keys: "Z" },
      { name: "Cancel / Deselect", keys: "esc" },
      { name: "Layers dialogue", keys: "⌘ 1" },
      { name: "Measure", keys: "D or ⌃ D" },
      { name: "Element information", keys: "⌃ E" },
      { name: "Trace on / off", keys: "F4" },
    ],
  },
  {
    title: "Palettes",
    items: [
      { name: "Info Box", keys: "⌥ I" },
      { name: "Favorites", keys: "F" },
      { name: "Navigator", keys: "N" },
      { name: "Previous tool", keys: "fn ↑" },
      { name: "Next tool", keys: "fn ↓" },
    ],
  },
  {
    title: "Attributes",
    items: [
      { name: "Layers", keys: "⌘ 1" },
      { name: "Composites", keys: "⌥ C" },
      { name: "Zone categories", keys: "⌥ Z" },
      { name: "Pens & colors", keys: "⌥ P" },
      { name: "Fill types", keys: "⌥ F" },
    ],
  },
  {
    title: "Rendering",
    items: [
      { name: "Rendering settings", keys: "⌥ F7" },
      { name: "Render scene", keys: "F7" },
      { name: "Prev / Next tool", keys: "fn ↑ or fn ↓" },
    ],
  },
];

function KeyCaps({
  chord,
  pressed,
  pressTick,
}: {
  chord: string;
  pressed: boolean;
  pressTick: number;
}) {
  const tokens = chord.split(" ");
  let capIndex = 0;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, flexShrink: 0, paddingBottom: 3 }}>
      {tokens.map((tok, i) => {
        if (tok === "or") {
          return (
            <span
              key={i}
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: 12,
                color: "var(--ink-muted)",
                padding: "0 2px",
              }}
            >
              or
            </span>
          );
        }
        const delay = capIndex * 38;
        capIndex += 1;
        return (
          <kbd
            key={pressed ? `${i}-${pressTick}` : `${i}-idle`}
            className={`shortcut-keycap ${pressed ? "pressed" : ""}`}
            style={{ animationDelay: pressed ? `${delay}ms` : undefined }}
          >
            {tok}
          </kbd>
        );
      })}
    </span>
  );
}

export default function ArchicadShortcutsPage() {
  const [selectedId, setSelectedId] = useState<string>("Drawing & Modeling/Wall");
  const [pressState, setPressState] = useState<{ id: string; tick: number } | null>(null);
  const tickRef = React.useRef(0);
  const timerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const triggerPress = (id: string, name: string, keys: string) => {
    setSelectedId(id);
    const nextTick = ++tickRef.current;
    setPressState({ id, tick: nextTick });
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setPressState((cur) => (cur && cur.id === id && cur.tick === nextTick ? null : cur));
    }, 520);
    void copyTextToClipboard(`${name}: ${keys}`);
  };

  return (
    <div className="container page-section">
      <div className="no-print">
      <BackLink fallbackHref="/library/architecture/archicad-standards" />

      <div className="page-header">
        <h1 className="page-title">Archicad Shortcuts</h1>
        <button
          type="button"
          onClick={() => window.print()}
          className="btn btn-hairline"
          style={{ height: 42, padding: "0 18px" }}
        >
          <Download size={14} strokeWidth={1.65} /> Download PDF
        </button>
      </div>

      {/* Presets Row */}
      <section style={{ marginBottom: 28 }}>
        <h2 style={{ margin: "0 0 12px", fontWeight: 500, fontSize: 18 }}>Presets</h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 12,
          }}
        >
          {PRESETS.map((preset) => (
            <a
              key={preset.id}
              href={`/api/files/${preset.id}/download`}
              download={preset.filename}
              aria-label={`Download ${preset.name} XML scheme`}
              className="shortcut-preset-btn"
            >
              <span>
                <span style={{ display: "block", fontSize: 17, fontWeight: 400, lineHeight: 1.2 }}>
                  {preset.name}
                </span>
                <span style={{ display: "block", fontSize: 12, opacity: 0.72, marginTop: 2 }}>
                  XML scheme
                </span>
              </span>
              <ArrowDown size={18} strokeWidth={1.5} aria-hidden="true" />
            </a>
          ))}
        </div>
      </section>

      {/* 4-Column Dense Cheat Sheet */}
      <section>
        <h2 style={{ margin: "0 0 16px", fontWeight: 500, fontSize: 18 }}>Shortcuts</h2>
        <div className="shortcuts-masonry">
          {SHORTCUT_GROUPS.map((group) => (
            <section key={group.title} className="shortcuts-group">
              <h3 className="shortcuts-group-title">{group.title}</h3>
              {group.items.map((item) => {
                const id = `${group.title}/${item.name}`;
                const active = selectedId === id;
                const pressed = pressState?.id === id;
                const pressTick = pressed ? pressState.tick : 0;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`shortcuts-row ${active ? "active" : ""} ${pressed ? "pressed" : ""}`}
                    onMouseEnter={() => setSelectedId(id)}
                    onFocus={() => setSelectedId(id)}
                    onPointerDown={() => triggerPress(id, item.name, item.keys)}
                    onClick={(e) => {
                      if (e.detail === 0) triggerPress(id, item.name, item.keys);
                    }}
                  >
                    <span className="shortcuts-name">{item.name}</span>
                    <KeyCaps chord={item.keys} pressed={pressed} pressTick={pressTick} />
                  </button>
                );
              })}
            </section>
          ))}
        </div>
      </section>
      </div>

      {/* Official VSS A4 Print Sheet for Archicad Shortcuts */}
      <VssPrintSheet>
        <div className="vss-sheet-head">
          <div className="vss-sheet-firm">VASTUSHILPA SANGATH LLP</div>
          <div className="vss-sheet-title">ARCHICAD SHORTCUTS</div>
        </div>

        <div
          style={{
            columns: 2,
            columnGap: "18px",
            fontSize: "8.5pt",
            lineHeight: 1.35,
          }}
        >
          {SHORTCUT_GROUPS.map((group) => (
            <div
              key={group.title}
              style={{
                breakInside: "avoid",
                pageBreakInside: "avoid",
                marginBottom: "12px",
              }}
            >
              <div
                style={{
                  fontWeight: 600,
                  fontSize: "9pt",
                  color: "#a8424d",
                  borderBottom: "1px solid #a8424d",
                  paddingBottom: "2px",
                  marginBottom: "4px",
                  textTransform: "uppercase",
                  letterSpacing: "0.04em",
                }}
              >
                {group.title}
              </div>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <tbody>
                  {group.items.map((item) => (
                    <tr key={item.name} style={{ borderBottom: "0.5pt solid #e5e5e5" }}>
                      <td style={{ padding: "2.5px 4px 2.5px 0" }}>{item.name}</td>
                      <td
                        style={{
                          padding: "2.5px 0 2.5px 6px",
                          textAlign: "right",
                          fontFamily: "var(--font-mono)",
                          fontWeight: 500,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {item.keys}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      </VssPrintSheet>
    </div>
  );
}
