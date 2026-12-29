"use client";

import React, { useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Lock } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";

export interface SectionLink {
  href: string;
  label: string;
  staffOnly?: boolean;
}

const lastSubNavBar = new WeakMap<SectionLink[], { left: number; width: number }>();

export function SectionNav({ links }: { links: SectionLink[] }) {
  const pathname = usePathname();
  const { role } = useAuth();
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const cached = lastSubNavBar.get(links);
  const [activeBar, setActiveBar] = useState<{ left: number; width: number; visible: boolean }>(
    cached ? { ...cached, visible: true } : { left: 0, width: 0, visible: false }
  );
  const [ready, setReady] = useState(Boolean(cached));
  const [hoverPill, setHoverPill] = useState<{ left: number; width: number; opacity: number }>({
    left: 0,
    width: 0,
    opacity: 0,
  });

  const isLinkActive = (l: SectionLink) =>
    pathname === l.href || (l.href !== "/" && pathname.startsWith(`${l.href}/`));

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
  }, [activeLink?.href, pathname, links, ready]);

  return (
    <nav
      className="sub-nav no-print"
      aria-label="Section"
      data-tour="section-nav"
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

export const LIBRARY_LINKS: SectionLink[] = [
  { href: "/library/architecture", label: "Architecture" },
  { href: "/library/engineering", label: "Engineering" },
  { href: "/library/graphics", label: "Graphics & Communication" },
  { href: "/library/software-ai", label: "Software & AI" },
  { href: "/library/tenders", label: "Tenders", staffOnly: true },
  { href: "/library/misc", label: "Misc" },
];
