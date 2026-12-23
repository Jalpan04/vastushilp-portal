"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Search, X } from "lucide-react";
import { usePresence } from "@/lib/usePresence";

export interface DirectoryUser {
  id: number;
  name: string;
  email: string;
  designation: string;
}

let directoryCache: DirectoryUser[] | null = null;
let directoryInflight: Promise<DirectoryUser[]> | null = null;

function loadDirectory(): Promise<DirectoryUser[]> {
  if (directoryCache) return Promise.resolve(directoryCache);
  if (directoryInflight) return directoryInflight;
  directoryInflight = fetch("/api/users/directory", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : { users: [] }))
    .then((d: { users?: DirectoryUser[] }) => {
      const list = d.users || [];
      directoryCache = list;
      return list;
    })
    .catch(() => [])
    .finally(() => {
      directoryInflight = null;
    });
  return directoryInflight;
}

export function invalidateDirectoryCache(): void {
  directoryCache = null;
}

export function EmployeePicker({
  label,
  value,
  onChange,
  excludeId,
  placeholder = "Search colleague by name or email...",
  allowCustom = false,
  onAddCustom,
}: {
  label: string;
  value: DirectoryUser | null;
  onChange: (user: DirectoryUser | null) => void;
  excludeId?: number | null;
  placeholder?: string;
  allowCustom?: boolean;
  onAddCustom?: (rawName: string) => void;
}) {
  const [users, setUsers] = useState<DirectoryUser[]>(() => directoryCache || []);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; width: number; up: boolean }>({
    top: 0,
    left: 0,
    width: 240,
    up: false,
  });
  const { mounted, closing } = usePresence(open && !value, 145);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    void loadDirectory().then((list) => {
      if (active) setUsers(list);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!open || value) return;
    const syncPos = () => {
      const rect = rootRef.current?.getBoundingClientRect();
      if (!rect) return;
      const spaceBelow = window.innerHeight - rect.bottom;
      const up = spaceBelow < 230 && rect.top > 230;
      setPos({
        top: up ? rect.top - 4 : rect.bottom + 4,
        left: rect.left,
        width: rect.width,
        up,
      });
    };
    syncPos();

    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!rootRef.current?.contains(t) && !menuRef.current?.contains(t)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("scroll", syncPos, true);
    window.addEventListener("resize", syncPos);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", syncPos, true);
      window.removeEventListener("resize", syncPos);
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, value]);

  const q = query.trim().toLowerCase();
  const filtered = users.filter((u) => {
    if (excludeId && u.id === excludeId) return false;
    if (!q) return true;
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.designation || "").toLowerCase().includes(q)
    );
  });

  return (
    <div ref={rootRef} className="select" style={{ position: "relative" }}>
      <span className="field-label">{label}</span>

      {value ? (
        <div
          className="input-box row-between"
          style={{ minHeight: 38, padding: "6px 10px", background: "var(--surface)" }}
        >
          <div style={{ minWidth: 0 }}>
            <div className="text-sm" style={{ fontWeight: 500 }}>{value.name}</div>
            <div className="tabular muted text-xs ellipsis" data-tip={value.email}>{value.email}</div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={() => {
              onChange(null);
              setQuery("");
            }}
            aria-label={`Clear ${label}`}
          >
            <X size={14} strokeWidth={1.65} />
          </button>
        </div>
      ) : (
        <div className="input-search-wrap" style={{ position: "relative" }}>
          <Search size={14} strokeWidth={1.65} className="input-search-icon" />
          <input
            type="text"
            className="input-box"
            value={query}
            placeholder={placeholder}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && allowCustom && onAddCustom && query.trim()) {
                e.preventDefault();
                onAddCustom(query.trim());
                setQuery("");
                setOpen(false);
              }
            }}
          />
        </div>
      )}

      {mounted &&
        createPortal(
          <div
            ref={menuRef}
            className={`select-menu ${closing ? "closing" : ""}`}
            role="listbox"
            style={{
              position: "fixed",
              top: pos.top,
              left: pos.left,
              width: pos.width,
              right: "auto",
              maxHeight: 220,
              overflowY: "auto",
              zIndex: 560,
              transform: pos.up ? "translateY(-100%)" : undefined,
              transformOrigin: pos.up ? "bottom left" : "top left",
            }}
          >
            {allowCustom && onAddCustom && query.trim() && (
              <button
                type="button"
                role="option"
                aria-selected={false}
                className="select-option"
                style={{ borderBottom: filtered.length > 0 ? "1px solid var(--hairline)" : undefined }}
                onClick={() => {
                  onAddCustom(query.trim());
                  setOpen(false);
                  setQuery("");
                }}
              >
                <span style={{ fontWeight: 500 }}>+ Add &ldquo;{query.trim()}&rdquo;</span>
                <span className="tabular muted text-xs">Custom</span>
              </button>
            )}
            {filtered.length === 0 ? (
              !allowCustom || !query.trim() ? (
                <div className="muted text-xs" style={{ padding: "10px 12px" }}>
                  No matching colleagues found.
                </div>
              ) : null
            ) : (
              filtered.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  role="option"
                  aria-selected={false}
                  className="select-option"
                  onClick={() => {
                    onChange(u);
                    setOpen(false);
                    setQuery("");
                  }}
                >
                  <span style={{ fontWeight: 500 }}>{u.name}</span>
                  <span className="tabular muted text-xs">{u.designation || u.email}</span>
                </button>
              ))
            )}
          </div>,
          document.body
        )}
    </div>
  );
}
