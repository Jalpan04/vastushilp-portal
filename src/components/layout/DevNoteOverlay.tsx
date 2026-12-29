"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Check, Copy, Trash2, X } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { HoldToConfirmButton } from "@/components/ui/Button";
import { copyTextToClipboard } from "@/lib/format";

interface DevNote {
  id: number | string;
  author_name?: string;
  author_email?: string;
  route: string;
  selector: string;
  text: string;
  note: string;
  created_at?: string;
}

interface HoverRect {
  top: number;
  left: number;
  width: number;
  height: number;
  label: string;
}

const STORAGE_KEY = "sangath_dev_notes_v2";

function buildSelector(el: HTMLElement): string {
  if (el.id) return `#${el.id}`;
  const parts: string[] = [];
  let cur: HTMLElement | null = el;
  let depth = 0;

  while (cur && cur.tagName.toLowerCase() !== "body" && depth < 3) {
    let seg = cur.tagName.toLowerCase();
    const classes = Array.from(cur.classList)
      .filter((c) => !c.startsWith("__") && c.length < 32)
      .slice(0, 2);
    if (classes.length > 0) {
      seg += `.${classes.join(".")}`;
    } else if (cur.parentElement) {
      const siblings = Array.from(cur.parentElement.children).filter(
        (s) => s.tagName === cur!.tagName
      );
      if (siblings.length > 1) {
        seg += `:nth-of-type(${siblings.indexOf(cur) + 1})`;
      }
    }
    parts.unshift(seg);
    if (cur.id) {
      parts[0] = `#${cur.id}`;
      break;
    }
    cur = cur.parentElement;
    depth++;
  }
  return parts.join(" > ");
}

function getShortText(el: HTMLElement): string {
  const raw = (el.innerText || el.getAttribute("aria-label") || el.getAttribute("placeholder") || "")
    .replace(/\s+/g, " ")
    .trim();
  return raw.length > 60 ? `${raw.slice(0, 60)}...` : raw;
}

function isOwnUi(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && Boolean(target.closest("[data-dev-note-ui='true']"));
}

export function DevNoteOverlay() {
  const pathname = usePathname();
  const { role } = useAuth();
  const canUseDevMode = role === "dev" || role === "admin";
  const [active, setActive] = useState(false);
  const [hoverRect, setHoverRect] = useState<HoverRect | null>(null);
  const [notes, setNotes] = useState<DevNote[]>([]);
  const [listOpen, setListOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const [draft, setDraft] = useState<{
    selector: string;
    text: string;
    x: number;
    y: number;
    note: string;
  } | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const migratingRef = useRef(false);

  const migrateLegacyNotes = useCallback(async () => {
    if (migratingRef.current) return;
    migratingRef.current = true;
    try {
      localStorage.removeItem("sangath_dev_notes_v1");
      const rawLocal = localStorage.getItem(STORAGE_KEY);
      if (!rawLocal) return;
      const parsed = JSON.parse(rawLocal) as DevNote[];
      if (!Array.isArray(parsed) || parsed.length === 0) {
        localStorage.removeItem(STORAGE_KEY);
        return;
      }
      let allSynced = true;
      for (const n of parsed) {
        if (n && n.route && n.selector && n.note) {
          const postRes = await fetch("/api/dev-notes", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              route: n.route,
              selector: n.selector,
              text: n.text || "",
              note: n.note,
            }),
          });
          if (!postRes.ok) allSynced = false;
        }
      }
      if (allSynced) {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Keep localStorage intact on failure
    } finally {
      migratingRef.current = false;
    }
  }, []);

  const loadServerNotes = useCallback(async () => {
    await migrateLegacyNotes();
    try {
      const res = await fetch("/api/dev-notes", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { notes?: DevNote[] };
        setNotes(data.notes || []);
      }
    } catch {}
  }, [migrateLegacyNotes]);

  // Silently auto-migrate any legacy localStorage notes to SQLite on mount
  useEffect(() => {
    if (!canUseDevMode) {
      setActive(false);
      setHoverRect(null);
      setDraft(null);
      setListOpen(false);
      return;
    }
    void migrateLegacyNotes();
  }, [canUseDevMode, migrateLegacyNotes]);

  useEffect(() => {
    if (active && canUseDevMode) {
      void loadServerNotes();
    }
  }, [active, canUseDevMode, loadServerNotes]);

  const deleteNote = useCallback(async (id: number | string) => {
    setNotes((prev) => prev.filter((x) => x.id !== id));
    if (typeof id === "number") {
      try {
        await fetch(`/api/dev-notes?id=${id}`, { method: "DELETE" });
      } catch {}
    }
  }, []);

  const clearAllNotes = useCallback(async () => {
    setNotes([]);
    try {
      await fetch("/api/dev-notes", { method: "DELETE" });
    } catch {}
  }, []);

  // Global Ctrl+D toggle (dev and admin only)
  useEffect(() => {
    if (!canUseDevMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
        e.preventDefault();
        if (active) {
          setHoverRect(null);
          setDraft(null);
          setListOpen(false);
          setActive(false);
        } else {
          setActive(true);
        }
        return;
      }
      if (e.key === "Escape" && active) {
        if (draft) {
          setDraft(null);
        } else if (listOpen) {
          setListOpen(false);
        } else {
          setActive(false);
          setHoverRect(null);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, canUseDevMode, draft, listOpen]);

  // Hover outline + right-click capture when active
  useEffect(() => {
    if (!active) return;

    const onMove = (e: MouseEvent) => {
      if (draft || isOwnUi(e.target)) {
        if (!draft) setHoverRect(null);
        return;
      }
      const el = e.target as HTMLElement | null;
      if (!el || el === document.body || el === document.documentElement) {
        setHoverRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      const cls = Array.from(el.classList).slice(0, 2).join(".");
      const label = `${el.tagName.toLowerCase()}${cls ? `.${cls}` : ""}`;
      setHoverRect({ top: r.top, left: r.left, width: r.width, height: r.height, label });
    };

    const onContextMenu = (e: MouseEvent) => {
      if (isOwnUi(e.target)) return;
      const el = e.target as HTMLElement | null;
      if (!el) return;
      e.preventDefault();
      e.stopPropagation();

      const r = el.getBoundingClientRect();
      const cls = Array.from(el.classList).slice(0, 2).join(".");
      setHoverRect({
        top: r.top,
        left: r.left,
        width: r.width,
        height: r.height,
        label: `${el.tagName.toLowerCase()}${cls ? `.${cls}` : ""}`,
      });

      const x = Math.min(e.clientX, window.innerWidth - 336);
      const y = Math.min(e.clientY, window.innerHeight - 210);
      setDraft({
        selector: buildSelector(el),
        text: getShortText(el),
        x: Math.max(12, x),
        y: Math.max(12, y),
        note: "",
      });
      setListOpen(false);
    };

    window.addEventListener("mousemove", onMove, true);
    window.addEventListener("contextmenu", onContextMenu, true);
    return () => {
      window.removeEventListener("mousemove", onMove, true);
      window.removeEventListener("contextmenu", onContextMenu, true);
    };
  }, [active, draft]);

  useEffect(() => {
    if (draft) {
      window.setTimeout(() => textareaRef.current?.focus(), 10);
    }
  }, [draft]);

  const saveDraft = async () => {
    if (!draft || !draft.note.trim()) return;
    const payload = {
      route: pathname || "/",
      selector: draft.selector,
      text: draft.text,
      note: draft.note.trim(),
    };
    setDraft(null);
    try {
      const res = await fetch("/api/dev-notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = (await res.json()) as { note?: DevNote };
        if (data.note) {
          setNotes((prev) => [data.note!, ...prev]);
          return;
        }
      }
    } catch {}
    setNotes((prev) => [
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, ...payload },
      ...prev,
    ]);
  };

  const copyNotes = async () => {
    if (notes.length === 0) return;
    const grouped = new Map<string, DevNote[]>();
    for (const n of notes) {
      const list = grouped.get(n.route) || [];
      list.push(n);
      grouped.set(n.route, list);
    }
    const lines: string[] = ["# UI Review Notes"];
    for (const [route, items] of grouped.entries()) {
      lines.push(`\n## ${route}`);
      items.forEach((it, idx) => {
        const who = it.author_name ? `[${it.author_name}] ` : "";
        const textPart = it.text ? ` ("${it.text}")` : "";
        lines.push(`${idx + 1}. ${who}\`${it.selector}\`${textPart}`);
        lines.push(`   - Note: ${it.note}`);
      });
    }
    const ok = await copyTextToClipboard(lines.join("\n"));
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  if (!canUseDevMode || !active) return null;

  return (
    <>
      {/* Clean Element Outline */}
      {hoverRect && (
        <div
          data-dev-note-ui="true"
          style={{
            position: "fixed",
            top: hoverRect.top,
            left: hoverRect.left,
            width: hoverRect.width,
            height: hoverRect.height,
            border: "1.5px solid var(--accent)",
            background: "rgba(168, 66, 77, 0.06)",
            pointerEvents: "none",
            zIndex: 900,
          }}
        >
          <span
            className="tabular"
            style={{
              position: "absolute",
              top: hoverRect.top > 24 ? -21 : 0,
              left: -1,
              background: "var(--accent)",
              color: "#ffffff",
              fontSize: "0.7rem",
              padding: "1px 6px",
              whiteSpace: "nowrap",
            }}
          >
            {hoverRect.label}
          </span>
        </div>
      )}

      {/* Right-Click Note Popover */}
      {draft && (
        <div
          data-dev-note-ui="true"
          style={{
            position: "fixed",
            top: draft.y,
            left: draft.x,
            width: 320,
            background: "var(--bg)",
            border: "1px solid var(--ink)",
            padding: 14,
            zIndex: 950,
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <div className="row-between">
            <span className="tabular text-xs ellipsis" style={{ color: "var(--accent)", fontWeight: 500, maxWidth: 250 }}>
              {draft.selector}
            </span>
            <button type="button" className="btn btn-ghost btn-icon" onClick={() => setDraft(null)} aria-label="Cancel">
              <X size={14} strokeWidth={1.65} />
            </button>
          </div>
          {draft.text && (
            <div className="muted text-xs ellipsis">&ldquo;{draft.text}&rdquo;</div>
          )}
          <textarea
            ref={textareaRef}
            rows={3}
            className="textarea-box"
            placeholder="Write change note... (Ctrl+Enter to save)"
            value={draft.note}
            onChange={(e) => setDraft({ ...draft, note: e.target.value })}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                void saveDraft();
              }
            }}
          />
          <div className="row" style={{ justifyContent: "flex-end", gap: 6 }}>
            <button type="button" className="btn btn-hairline btn-sm" onClick={() => setDraft(null)}>
              Cancel
            </button>
            <button type="button" className="btn btn-ink btn-sm" onClick={() => void saveDraft()} disabled={!draft.note.trim()}>
              Save Note
            </button>
          </div>
        </div>
      )}

      {/* Saved Notes List */}
      {listOpen && (
        <div
          data-dev-note-ui="true"
          style={{
            position: "fixed",
            bottom: 64,
            left: 16,
            width: minWidth(400),
            maxHeight: 340,
            overflowY: "auto",
            background: "var(--bg)",
            border: "1px solid var(--ink)",
            zIndex: 940,
          }}
        >
          <div className="popover-head">
            <span className="section-label">Saved Notes ({notes.length})</span>
            {notes.length > 0 && (
              <HoldToConfirmButton
                label="Clear All"
                confirmLabel="Hold..."
                durationMs={900}
                onConfirm={() => void clearAllNotes()}
              />
            )}
          </div>
          {notes.length === 0 ? (
            <div className="muted text-xs" style={{ padding: 14 }}>
              Right-click any element on the page to add a note.
            </div>
          ) : (
            notes.map((n) => (
              <div
                key={n.id}
                style={{
                  padding: "10px 14px",
                  borderBottom: "1px solid var(--hairline)",
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 10,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div className="tabular text-xs ellipsis" style={{ color: "var(--accent)" }}>
                    {n.route} · {n.selector}
                  </div>
                  {n.text && <div className="muted text-xs ellipsis">&ldquo;{n.text}&rdquo;</div>}
                  <div className="text-sm" style={{ marginTop: 2 }}>{n.note}</div>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  onClick={() => void deleteNote(n.id)}
                  aria-label="Delete note"
                >
                  <Trash2 size={13} strokeWidth={1.65} />
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* Minimal Floating Dev Bar */}
      <div
        data-dev-note-ui="true"
        className="no-print"
        style={{
          position: "fixed",
          bottom: 16,
          left: 16,
          background: "#000000",
          color: "#ffffff",
          padding: "7px 12px",
          display: "flex",
          alignItems: "center",
          gap: 10,
          zIndex: 940,
          fontSize: "0.78rem",
        }}
      >
        <span className="tabular" style={{ color: "#a8424d", fontWeight: 600 }}>DEV NOTES</span>
        <span style={{ opacity: 0.75 }}>Right-click element</span>
        <button
          type="button"
          className="toast-action"
          onClick={() => setListOpen((v) => !v)}
        >
          Notes ({notes.length})
        </button>
        <button
          type="button"
          className="toast-action"
          disabled={notes.length === 0}
          onClick={() => void copyNotes()}
          style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
        >
          {copied ? <Check size={12} /> : <Copy size={12} />}
          <span>{copied ? "Copied" : "Copy All"}</span>
        </button>
        {notes.length > 0 && (
          <button
            type="button"
            className="toast-action"
            onClick={() => {
              void clearAllNotes();
              setListOpen(false);
            }}
            style={{ color: "#f87171", borderColor: "rgba(248, 113, 113, 0.45)" }}
          >
            Clear
          </button>
        )}
        <button
          type="button"
          className="toast-close"
          onClick={() => {
            setActive(false);
            setHoverRect(null);
            setDraft(null);
            setListOpen(false);
          }}
          aria-label="Exit dev note mode"
        >
          <X size={14} />
        </button>
      </div>
    </>
  );
}

function minWidth(px: number): string {
  return `min(${px}px, calc(100vw - 32px))`;
}
