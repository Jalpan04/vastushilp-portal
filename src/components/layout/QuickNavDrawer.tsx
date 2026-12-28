"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, Lock, Search } from "lucide-react";
import { Drawer } from "@/components/ui/Drawer";
import type { Role } from "@/lib/roles";

interface QuickChild {
  href: string;
  label: string;
  keywords?: string;
  staffOnly?: boolean;
}

interface QuickItem {
  href: string;
  label: string;
  keywords?: string;
  staffOnly?: boolean;
  children?: QuickChild[];
}

interface QuickGroup {
  title: string;
  items: QuickItem[];
}

const PORTAL_GROUPS: QuickGroup[] = [
  {
    title: "Home",
    items: [
      { href: "/", label: "Studio Announcements", keywords: "notices updates home" },
      { href: "/readme", label: "Portal Readme", keywords: "help guide manual" },
    ],
  },
  {
    title: "Work",
    items: [
      { href: "/work/reimbursement", label: "Reimbursements", keywords: "travel food material expense claim reimbursement" },
      { href: "/work/leave", label: "Leave Request", keywords: "leave holiday sick casual absence" },
      {
        href: "/work/handover",
        label: "Employee Deboarding",
        keywords: "deboarding handover exit transfer keys server files experience letter",
        staffOnly: true,
        children: [
          { href: "/work/handover/checklist", label: "Handover Checklist", keywords: "checklist files project status", staffOnly: true },
          { href: "/work/handover/experience-letter", label: "Experience Letter", keywords: "experience certificate word", staffOnly: true },
        ],
      },
      { href: "/work/cv", label: "CV", keywords: "curriculum vitae resume profile export", staffOnly: true },
      { href: "/onboarding", label: "Onboarding", keywords: "day 1 printer lan setup checklist" },
      { href: "/meetings", label: "Meetings", keywords: "schedule meeting room calendar block" },
      { href: "/submissions", label: "Inbox", keywords: "inbox submissions status revision history claims", staffOnly: true },
    ],
  },
  {
    title: "Library",
    items: [
      {
        href: "/library/architecture",
        label: "Architecture",
        keywords: "archicad standards documentation 3d modelling shortcuts template drawing list transmittal gfc site visit snaglist mom",
        children: [
          { href: "/library/architecture/archicad-standards", label: "Archicad Standards", keywords: "work environment profile shortcuts tips hacks" },
          { href: "/library/architecture/archicad-standards/shortcuts", label: "Archicad Shortcuts", keywords: "keyboard cheat sheet xml preset" },
          { href: "/library/architecture/archicad-standards/3d-modelling", label: "3D Modelling Tips & Hacks", keywords: "bim modelling workflow guide" },
          { href: "/library/architecture/documentation-standards", label: "Documentation Standards", keywords: "template drawing list transmittal gfc site visit snaglist mom" },
        ],
      },
      {
        href: "/library/engineering",
        label: "Engineering",
        keywords: "mom boq terms of contract vendor list data sheets rds",
        children: [
          { href: "/library/engineering/data-sheets", label: "Data Sheets", keywords: "rds oem mepf phe cctv access control" },
          { href: "/library/engineering/boq", label: "BOQ", keywords: "rate analysis electrical boq" },
          { href: "/library/engineering/vendor-list", label: "Vendor List", keywords: "vendors directory" },
        ],
      },
      { href: "/library/graphics", label: "Graphics & Communication", keywords: "graphics standards project report keynote instagram automated email company profile" },
      {
        href: "/library/software-ai",
        label: "Software & AI",
        keywords: "github file folder setup nbc chatbot archicad inspection plugin prompt bank gemini styles",
        children: [
          { href: "/library/software-ai/prompt-bank", label: "Prompt Bank", keywords: "rendering drawing qa ai prompts copy" },
          { href: "/library/software-ai/gemini-styles", label: "Gemini Render Styles", keywords: "bhalka foyer render style" },
        ],
      },
      { href: "/library/tenders", label: "Tenders", keywords: "documents to apply experience certificate cv green rating project list", staffOnly: true },
      { href: "/library/misc", label: "Misc", keywords: "email signature miscellaneous" },
    ],
  },
];

export function QuickNavDrawer({
  open,
  onClose,
  role,
}: {
  open: boolean;
  onClose: () => void;
  role: Role;
}) {
  const [query, setQuery] = useState("");
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({ Work: true, Library: true });
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      window.setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open]);

  const q = query.trim().toLowerCase();

  const matchesItem = (item: QuickItem | QuickChild, groupTitle: string) =>
    item.label.toLowerCase().includes(q) ||
    groupTitle.toLowerCase().includes(q) ||
    Boolean(item.keywords && item.keywords.includes(q));

  const filteredGroups = PORTAL_GROUPS.map((g) => ({
    ...g,
    items: g.items
      .map((item) => {
        if (!q) return item;
        const matchingChildren = item.children?.filter((ch) => matchesItem(ch, g.title));
        if (matchesItem(item, g.title)) return item;
        if (matchingChildren && matchingChildren.length > 0) {
          return { ...item, children: matchingChildren };
        }
        return null;
      })
      .filter((x): x is QuickItem => x !== null),
  })).filter((g) => g.items.length > 0);

  const toggleGroup = (title: string) => {
    setOpenGroups((prev) => ({ ...prev, [title]: !prev[title] }));
  };

  const searchHeader = (
    <div className="quick-nav-search" style={{ borderBottom: "none", padding: 0 }}>
      <Search size={15} strokeWidth={1.65} className="muted" />
      <input
        ref={inputRef}
        type="text"
        className="quick-nav-input"
        placeholder="Jump to section (leave, formats, documents...)"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label="Filter navigation"
      />
      {query && (
        <button
          type="button"
          className="btn btn-ghost btn-sm muted"
          style={{ padding: "2px 6px", fontSize: "0.75rem" }}
          onClick={() => {
            setQuery("");
            inputRef.current?.focus();
          }}
        >
          Clear
        </button>
      )}
    </div>
  );

  return (
    <Drawer open={open} onClose={onClose} title="Navigation" headerContent={searchHeader}>
      {filteredGroups.length === 0 ? (
        <div className="muted text-sm" style={{ padding: "18px 0" }}>
          No matching sections found for &ldquo;{query}&rdquo;.
        </div>
      ) : (
        <div className="stack-sm">
          {filteredGroups.map((group) => {
            const expanded = Boolean(q || openGroups[group.title]);
            return (
              <div key={group.title}>
                <button
                  type="button"
                  className="quick-nav-group-btn"
                  onClick={() => toggleGroup(group.title)}
                  aria-expanded={expanded}
                >
                  <span>{group.title}</span>
                  <ChevronDown
                    size={15}
                    strokeWidth={1.65}
                    style={{
                      transform: expanded ? "rotate(180deg)" : "rotate(0deg)",
                      transition: "transform 220ms var(--ease-expo)",
                    }}
                  />
                </button>

                <div className={`accordion-panel`} style={{ gridTemplateRows: expanded ? "1fr" : "0fr" }}>
                  <div className="accordion-content">
                    <div className="quick-nav-list" style={{ borderTop: "none", paddingBottom: 8 }}>
                      {group.items.map((item) => {
                        const locked = Boolean(item.staffOnly && role === "guest");
                        return (
                          <div key={item.href}>
                            <Link href={item.href} onClick={onClose} className="quick-nav-item">
                              <span className="row" style={{ gap: 8 }}>
                                <span style={{ fontWeight: item.children ? 500 : 400 }}>{item.label}</span>
                                {locked && <Lock size={12} strokeWidth={1.65} className="muted" />}
                              </span>
                              <ArrowRight size={13} strokeWidth={1.65} className="quick-nav-arrow" />
                            </Link>

                            {item.children && item.children.length > 0 && (
                              <div className="quick-nav-sublist">
                                {item.children.map((child) => {
                                  const childLocked = Boolean(child.staffOnly && role === "guest");
                                  return (
                                    <Link key={child.href} href={child.href} onClick={onClose} className="quick-nav-subitem">
                                      <span className="row" style={{ gap: 6 }}>
                                        <span>{child.label}</span>
                                        {childLocked && <Lock size={11} strokeWidth={1.65} className="muted" />}
                                      </span>
                                      <ArrowRight size={12} strokeWidth={1.65} className="quick-nav-arrow" />
                                    </Link>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Drawer>
  );
}
