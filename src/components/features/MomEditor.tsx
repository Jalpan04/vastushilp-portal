"use client";

import { sanitizeRichHtml } from "@/lib/format";
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Bold,
  ChevronDown,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Link2,
  List,
  ListOrdered,
  RemoveFormatting,
  Strikethrough,
  Table2,
} from "lucide-react";
import { usePresence } from "@/lib/usePresence";

const HEADING_OPTIONS = [
  { id: "title", label: "Title", tag: "H1", size: "1.35rem", weight: 600 },
  { id: "subtitle", label: "Subtitle", tag: "H2", size: "1.1rem", weight: 500 },
  { id: "heading", label: "Heading", tag: "H2", size: "1.05rem", weight: 500 },
  { id: "subheading", label: "Subheading", tag: "H3", size: "0.95rem", weight: 500 },
  { id: "section", label: "Section", tag: "H3", size: "0.9rem", weight: 500 },
  { id: "subsection", label: "Subsection", tag: "H4", size: "0.86rem", weight: 500 },
  { id: "body", label: "Body", tag: "P", size: "0.85rem", weight: 400 },
] as const;

function ToolbarMenu({
  open,
  onClose,
  anchorEl,
  width = 180,
  children,
}: {
  open: boolean;
  onClose: () => void;
  anchorEl: HTMLElement | null;
  width?: number;
  children: React.ReactNode;
}) {
  const { mounted, closing } = usePresence(open, 140);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState({ top: 0, left: 0 });

  useEffect(() => {
    if (!open || !anchorEl) return;
    const sync = () => {
      const r = anchorEl.getBoundingClientRect();
      setPos({
        top: r.bottom + 4,
        left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)),
      });
    };
    sync();
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!anchorEl.contains(t) && !menuRef.current?.contains(t)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("scroll", sync, true);
    window.addEventListener("resize", sync);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("scroll", sync, true);
      window.removeEventListener("resize", sync);
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open, anchorEl, width, onClose]);

  if (!mounted || !anchorEl) return null;

  return createPortal(
    <div
      ref={menuRef}
      className={`select-menu ${closing ? "closing" : ""}`}
      style={{
        position: "fixed",
        top: pos.top,
        left: pos.left,
        width,
        right: "auto",
        maxHeight: "none",
        zIndex: 560,
        padding: 4,
      }}
    >
      {children}
    </div>,
    document.body
  );
}

export function MomEditor({
  editorRef,
  initialHtml,
  onChange,
}: {
  editorRef: React.RefObject<HTMLDivElement | null>;
  initialHtml: string;
  onChange: (html: string) => void;
}) {
  const [openMenu, setOpenMenu] = useState<"heading" | "list" | "table" | "link" | null>(null);
  const [activeBlock, setActiveBlock] = useState("Body");
  const [gridHover, setGridHover] = useState({ r: 3, c: 3 });
  const [linkUrl, setLinkUrl] = useState("");
  const savedRangeRef = useRef<Range | null>(null);

  const headingBtnRef = useRef<HTMLButtonElement | null>(null);
  const listBtnRef = useRef<HTMLButtonElement | null>(null);
  const tableBtnRef = useRef<HTMLButtonElement | null>(null);
  const linkBtnRef = useRef<HTMLButtonElement | null>(null);

  const seededRef = useRef(false);

  useEffect(() => {
    if (!editorRef.current) return;
    if (!seededRef.current) {
      editorRef.current.innerHTML = sanitizeRichHtml(initialHtml);
      seededRef.current = true;
    } else if (initialHtml === "" && editorRef.current.innerHTML !== "") {
      editorRef.current.innerHTML = "";
    }
    // Only seed on mount or explicit reset to empty; never clobber caret while typing
  }, [initialHtml]);

  const exec = (cmd: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(cmd, false, value);
    if (editorRef.current) onChange(editorRef.current.innerHTML);
  };

  const applyHeading = (opt: (typeof HEADING_OPTIONS)[number]) => {
    exec("formatBlock", opt.tag);
    setActiveBlock(opt.label);
    setOpenMenu(null);
  };

  const insertTable = (rows: number, cols: number) => {
    const thead = `<tr>${Array.from({ length: cols }, (_, c) => `<th style="border:1px solid #a8424d;padding:6px 8px;text-align:left;font-weight:600;">Column ${c + 1}</th>`).join("")}</tr>`;
    const tbody = Array.from(
      { length: Math.max(1, rows - 1) },
      () => `<tr>${Array.from({ length: cols }, () => `<td style="border:1px solid #a8424d;padding:6px 8px;">&nbsp;</td>`).join("")}</tr>`
    ).join("");
    const html = `<table style="width:100%;border-collapse:collapse;margin:10px 0;">${thead}${tbody}</table><p><br/></p>`;
    exec("insertHTML", html);
    setOpenMenu(null);
  };

  const openLinkMenu = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    }
    setLinkUrl("");
    setOpenMenu((m) => (m === "link" ? null : "link"));
  };

  const applyLink = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = linkUrl.trim();
    if (!raw) return;
    const safeUrl = /^https?:\/\//i.test(raw) || raw.startsWith("mailto:") ? raw : `https://${raw}`;
    editorRef.current?.focus();
    const sel = window.getSelection();
    if (sel && savedRangeRef.current) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
    exec("createLink", safeUrl);
    setLinkUrl("");
    setOpenMenu(null);
  };

  return (
    <div style={{ border: "1px solid var(--hairline)", background: "var(--bg)" }}>
      {/* Clean Windows 11 Notepad-inspired Toolbar (GoodUI monochrome, 0px corners) */}
      <div
        className="row no-print"
        style={{
          gap: 4,
          padding: "8px 12px",
          borderBottom: "1px solid var(--hairline)",
          background: "var(--surface)",
          flexWrap: "wrap",
        }}
      >
        <button
          ref={headingBtnRef}
          type="button"
          className="btn btn-hairline btn-sm"
          style={{ minWidth: 88, justifyContent: "space-between", background: "var(--bg)" }}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setOpenMenu((m) => (m === "heading" ? null : "heading"))}
        >
          <span>{activeBlock}</span>
          <ChevronDown size={13} strokeWidth={1.65} />
        </button>

        <button
          ref={listBtnRef}
          type="button"
          className="btn btn-hairline btn-sm"
          style={{ background: "var(--bg)" }}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setOpenMenu((m) => (m === "list" ? null : "list"))}
          aria-label="Lists"
        >
          <List size={14} strokeWidth={1.65} />
          <ChevronDown size={12} strokeWidth={1.65} />
        </button>

        <span style={{ width: 1, height: 18, background: "var(--hairline)", margin: "0 4px" }} />

        <button type="button" className="btn btn-ghost btn-icon" onMouseDown={(e) => e.preventDefault()} onClick={() => exec("bold")} aria-label="Bold" data-tip="Bold">
          <Bold size={15} strokeWidth={1.8} />
        </button>
        <button type="button" className="btn btn-ghost btn-icon" onMouseDown={(e) => e.preventDefault()} onClick={() => exec("italic")} aria-label="Italic" data-tip="Italic">
          <Italic size={15} strokeWidth={1.65} />
        </button>
        <button type="button" className="btn btn-ghost btn-icon" onMouseDown={(e) => e.preventDefault()} onClick={() => exec("strikeThrough")} aria-label="Strikethrough" data-tip="Strikethrough">
          <Strikethrough size={15} strokeWidth={1.65} />
        </button>
        <button ref={linkBtnRef} type="button" className="btn btn-ghost btn-icon" onMouseDown={(e) => e.preventDefault()} onClick={openLinkMenu} aria-label="Insert link" data-tip="Insert link">
          <Link2 size={15} strokeWidth={1.65} />
        </button>

        <span style={{ width: 1, height: 18, background: "var(--hairline)", margin: "0 4px" }} />

        <button
          ref={tableBtnRef}
          type="button"
          className="btn btn-hairline btn-sm"
          style={{ background: "var(--bg)" }}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setOpenMenu((m) => (m === "table" ? null : "table"))}
          aria-label="Insert table"
        >
          <Table2 size={14} strokeWidth={1.65} />
          <ChevronDown size={12} strokeWidth={1.65} />
        </button>

        <button
          type="button"
          className="btn btn-ghost btn-icon"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => exec("removeFormat")}
          aria-label="Clear formatting"
          data-tip="Clear formatting"
        >
          <RemoveFormatting size={15} strokeWidth={1.65} />
        </button>
      </div>

      {/* Inline Link Popover (GoodUI — no native window.prompt) */}
      <ToolbarMenu open={openMenu === "link"} onClose={() => setOpenMenu(null)} anchorEl={linkBtnRef.current} width={260}>
        <form onSubmit={applyLink} className="stack-xs" style={{ padding: 6 }}>
          <input
            type="text"
            className="input-box"
            autoFocus
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://..."
          />
          <div className="row" style={{ justifyContent: "flex-end", gap: 6 }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpenMenu(null)}>Cancel</button>
            <button type="submit" className="btn btn-ink btn-sm">Apply</button>
          </div>
        </form>
      </ToolbarMenu>

      {/* Heading Dropdown */}
      <ToolbarMenu open={openMenu === "heading"} onClose={() => setOpenMenu(null)} anchorEl={headingBtnRef.current} width={186}>
        {HEADING_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            className={`select-option ${activeBlock === opt.label ? "selected" : ""}`}
            style={{ height: "auto", padding: "7px 10px" }}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyHeading(opt)}
          >
            <span style={{ fontSize: opt.size, fontWeight: opt.weight }}>{opt.label}</span>
          </button>
        ))}
      </ToolbarMenu>

      {/* Lists Dropdown */}
      <ToolbarMenu open={openMenu === "list"} onClose={() => setOpenMenu(null)} anchorEl={listBtnRef.current} width={190}>
        <button type="button" className="select-option" onMouseDown={(e) => e.preventDefault()} onClick={() => { exec("insertUnorderedList"); setOpenMenu(null); }}>
          <span className="row" style={{ gap: 8 }}><List size={14} strokeWidth={1.65} /> Bulleted list</span>
        </button>
        <button type="button" className="select-option" onMouseDown={(e) => e.preventDefault()} onClick={() => { exec("insertOrderedList"); setOpenMenu(null); }}>
          <span className="row" style={{ gap: 8 }}><ListOrdered size={14} strokeWidth={1.65} /> Numbered list</span>
        </button>
        <button type="button" className="select-option" onMouseDown={(e) => e.preventDefault()} onClick={() => { exec("indent"); setOpenMenu(null); }}>
          <span className="row" style={{ gap: 8 }}><IndentIncrease size={14} strokeWidth={1.65} /> Increase indent</span>
        </button>
        <button type="button" className="select-option" onMouseDown={(e) => e.preventDefault()} onClick={() => { exec("outdent"); setOpenMenu(null); }}>
          <span className="row" style={{ gap: 8 }}><IndentDecrease size={14} strokeWidth={1.65} /> Decrease indent</span>
        </button>
      </ToolbarMenu>

      {/* 5x5 Insert Table Picker */}
      <ToolbarMenu open={openMenu === "table"} onClose={() => setOpenMenu(null)} anchorEl={tableBtnRef.current} width={186}>
        <div style={{ padding: 6 }}>
          <div className="tabular muted text-xs" style={{ marginBottom: 8 }}>
            Insert table ({gridHover.r}×{gridHover.c})
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 4 }}>
            {Array.from({ length: 25 }, (_, i) => {
              const r = Math.floor(i / 5) + 1;
              const c = (i % 5) + 1;
              const lit = r <= gridHover.r && c <= gridHover.c;
              return (
                <button
                  key={i}
                  type="button"
                  aria-label={`Insert ${r} by ${c} table`}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setGridHover({ r, c })}
                  onClick={() => insertTable(r, c)}
                  style={{
                    height: 24,
                    border: `1px solid ${lit ? "var(--ink)" : "var(--hairline)"}`,
                    background: lit ? "var(--surface-hover)" : "var(--bg)",
                    cursor: "pointer",
                  }}
                />
              );
            })}
          </div>
        </div>
      </ToolbarMenu>

      {/* Notepad Writing Surface */}
      <div
        ref={editorRef}
        className="mom-editor-surface"
        contentEditable
        suppressContentEditableWarning
        onInput={(e) => onChange(e.currentTarget.innerHTML)}
      />
    </div>
  );
}
