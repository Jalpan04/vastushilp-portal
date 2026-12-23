"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Lock } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";

export interface SectionLink {
  href: string;
  label: string;
  staffOnly?: boolean;
  countCategories?: string[];
}

const lastSubNavBar = new WeakMap<SectionLink[], { left: number; width: number }>();
let countsCache: { role: string; counts: Record<string, number> } | null = null;

export function SectionNav({ links }: { links: SectionLink[] }) {
  const pathname = usePathname();
  const { role } = useAuth();
  const needsCounts = links.some((l) => l.countCategories?.length);
  const [counts, setCounts] = useState<Record<string, number> | null>(() =>
    needsCounts && countsCache?.role === role ? countsCache.counts : null
  );
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const cached = lastSubNavBar.get(links);
  const [activeBar, setActiveBar] = useState<{ left: number; width: number; visible: boolean }>(
    cached ? { ...cached, visible: true } : { left: 0, width: 0, visible: false }
  );
  const [ready, setReady] = useState(Boolean(cached));
  const [hoverPill, setHoverPill] = useState<{ left: number; width: number; opacity: number }>({ left: 0, width: 0, opacity: 0 });

  useEffect(() => {
    if (!needsCounts) return;
    let active = true;
    const loadCounts = (force = false) => {
      if (!force && countsCache && countsCache.role === role) {
        setCounts(countsCache.counts);
        return;
      }
      fetch("/api/files/counts", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { counts?: Record<string, number> } | null) => {
          if (active && d?.counts) {
            countsCache = { role, counts: d.counts };
            setCounts(d.counts);
          }
        })
        .catch(() => {});
    };

    loadCounts();
    const onRefresh = () => loadCounts(true);
    window.addEventListener("sangath:refresh-counts", onRefresh);
    return () => {
      active = false;
      window.removeEventListener("sangath:refresh-counts", onRefresh);
    };
  }, [needsCounts, role]);

  const isLinkActive = (l: SectionLink) =>
    l.href === "/forms"
      ? pathname === "/forms" ||
        pathname.startsWith("/forms/travel") ||
        pathname.startsWith("/forms/leave") ||
        pathname.startsWith("/forms/handover") ||
        pathname.startsWith("/forms/cv") ||
        pathname.startsWith("/onboarding") ||
        pathname.startsWith("/rooms")
      : l.href === "/formats"
      ? pathname === "/formats" ||
        pathname.startsWith("/forms/snag") ||
        pathname.startsWith("/forms/site-report") ||
        pathname.startsWith("/forms/project-report") ||
        pathname.startsWith("/forms/mom") ||
        pathname.startsWith("/signature")
      : pathname === l.href || (l.href !== "/" && pathname.startsWith(`${l.href}/`));

  const activeLink = links.find(isLinkActive);

  useLayoutEffect(() => {
    const measure = () => {
      if (!activeLink) {
        setActiveBar((prev) => (prev.visible ? { ...prev, visible: false } : prev));
        return;
      }
      const el = linkRefs.current[activeLink.href];
      if (!el) return;
      const next = { left: el.offsetLeft, width: el.offsetWidth };
      lastSubNavBar.set(links, next);
      setActiveBar({ ...next, visible: true });
      if (!ready) {
        requestAnimationFrame(() => setReady(true));
      }
    };
    const raf = requestAnimationFrame(measure);
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", measure);
    };
  }, [activeLink?.href, pathname, counts, links, ready]);

  return (
    <nav
      className="sub-nav no-print"
      aria-label="Section"
      onMouseLeave={() => setHoverPill((prev) => ({ ...prev, opacity: 0 }))}
    >
      <span
        className="sub-nav-hover"
        aria-hidden="true"
        style={{
          transform: `translateX(${hoverPill.left}px)`,
          width: hoverPill.width,
          opacity: hoverPill.opacity,
        }}
      />
      <span
        className="sub-nav-active"
        aria-hidden="true"
        style={{
          transform: `translateX(${activeBar.left}px)`,
          width: activeBar.width,
          opacity: activeBar.visible ? 1 : 0,
          transition: ready ? undefined : "none",
        }}
      />
      {links.map((l) => {
        const active = isLinkActive(l);
        const locked = Boolean(l.staffOnly && role === "guest");
        const total =
          counts && l.countCategories
            ? l.countCategories.reduce((sum, cat) => sum + (counts[cat] || 0), 0)
            : null;
        return (
          <Link
            key={l.href}
            ref={(el) => {
              linkRefs.current[l.href] = el;
            }}
            href={l.href}
            className={`sub-nav-link ${active ? "active" : ""}`}
            onMouseEnter={(e) => {
              const el = e.currentTarget;
              setHoverPill({ left: el.offsetLeft, width: el.offsetWidth, opacity: 1 });
            }}
          >
            <span>{l.label}</span>
            {total !== null && <span className="tabular muted text-xs">{total}</span>}
            {locked && <Lock size={12} strokeWidth={1.65} className="muted" aria-label="Sign in required" />}
          </Link>
        );
      })}
    </nav>
  );
}

export const ONBOARDING_LINKS: SectionLink[] = [
  { href: "/onboarding", label: "Checklist" },
  { href: "/internship", label: "Internship" },
  { href: "/handbook", label: "Handbook", staffOnly: true },
];

export const WORK_LINKS: SectionLink[] = [
  { href: "/forms", label: "Overview" },
  { href: "/formats", label: "Formats", staffOnly: true },
  { href: "/forms/submissions", label: "My Submissions", staffOnly: true },
  { href: "/transmittals", label: "Transmittals", staffOnly: true },
  { href: "/drawings", label: "Drawing Register", staffOnly: true },
];

export const LIBRARY_LINKS: SectionLink[] = [
  { href: "/documents/architecture", label: "Architecture", countCategories: ["standard", "reference", "lineweight"] },
  { href: "/documents/engineering", label: "Engineering", countCategories: ["quantity", "compliance", "graphic"] },
  {
    href: "/documents/graphics",
    label: "Graphics & Communication",
    countCategories: [
      "graphics_outreach",
      "graphics_standards",
      "graphics_social",
      "graphics_models",
      "graphics_publications",
      "visualization",
    ],
  },
  { href: "/documents/software-ai", label: "Software & AI", countCategories: ["software", "ai_resource"] },
  { href: "/documents/tenders", label: "Tenders", countCategories: ["tender"], staffOnly: true },
  { href: "/documents/misc", label: "Misc", countCategories: ["misc"] },
];
