"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, ChevronDown, HelpCircle, Menu, Search } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useSearch } from "@/components/providers/SearchProvider";
import { hasConsoleAccess, ROLE_LABELS } from "@/lib/roles";
import { usePresence } from "@/lib/usePresence";
import { QuickNavDrawer } from "./QuickNavDrawer";

const WORK_PREFIXES = ["/work/reimbursement", "/work/leave", "/work/deboarding", "/work/cv", "/onboarding", "/internship", "/handbook", "/meetings"];
const LIBRARY_PREFIXES = ["/library", "/work/snag", "/work/site-report", "/work/project-report", "/work/mom", "/formats", "/transmittals", "/drawings", "/signature", "/docs"];
const SUBMISSIONS_PREFIXES = ["/inbox"];

interface NotificationItem {
  id: string;
  kind: string;
  title: string;
  meta: string;
  href: string;
  urgent?: boolean;
}

function isActive(pathname: string, base: string, prefixes?: string[]): boolean {
  if (base === "/") return pathname === "/";
  if (base === "/work" && pathname === "/work") return true;
  if (prefixes) return prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  return pathname === base || pathname.startsWith(`${base}/`);
}

interface HeaderNavItem {
  href: string;
  label: string;
  prefixes?: string[];
  admin?: boolean;
}

function HeaderNav({ items, pathname, ariaLabel }: { items: HeaderNavItem[]; pathname: string; ariaLabel: string }) {
  const navRef = useRef<HTMLElement | null>(null);
  const itemRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [activeBar, setActiveBar] = useState<{ left: number; width: number; visible: boolean }>({ left: 0, width: 0, visible: false });
  const [ready, setReady] = useState(false);
  const [hoverPill, setHoverPill] = useState<{ left: number; width: number; opacity: number }>({ left: 0, width: 0, opacity: 0 });

  const activeItem = items.find((item) => isActive(pathname, item.href, item.prefixes));

  useLayoutEffect(() => {
    const sync = () => {
      if (!activeItem) {
        setActiveBar((prev) => (prev.visible ? { ...prev, visible: false } : prev));
        return;
      }
      const el = itemRefs.current[activeItem.href];
      if (!el) return;
      setActiveBar({ left: el.offsetLeft, width: el.offsetWidth, visible: true });
      if (!ready) {
        requestAnimationFrame(() => setReady(true));
      }
    };
    sync();
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, [activeItem?.href, pathname, ready]);

  return (
    <nav
      ref={navRef}
      className="header-nav"
      aria-label={ariaLabel}
      onMouseLeave={() => setHoverPill((prev) => ({ ...prev, opacity: 0 }))}
    >
      <span
        className="header-nav-hover"
        aria-hidden="true"
        style={{
          transform: `translateX(${hoverPill.left}px)`,
          width: hoverPill.width,
          opacity: hoverPill.opacity,
        }}
      />
      <span
        className="header-nav-active"
        aria-hidden="true"
        style={{
          transform: `translateX(${activeBar.left}px)`,
          width: activeBar.width,
          opacity: activeBar.visible ? 1 : 0,
          transition: ready ? undefined : "none",
        }}
      />
      {items.map((item) => {
        const active = isActive(pathname, item.href, item.prefixes);
        return (
          <Link
            key={item.href}
            ref={(el) => {
              itemRefs.current[item.href] = el;
            }}
            href={item.href}
            data-tour={
              item.href === "/"
                ? "nav-home"
                : item.href === "/work"
                ? "nav-work"
                : item.href.startsWith("/library")
                ? "nav-library"
                : item.href === "/inbox"
                ? "nav-inbox"
                : item.href === "/admin"
                ? "nav-console"
                : undefined
            }
            className={`nav-tab ${item.admin ? "nav-tab-admin" : ""} ${active ? "active" : ""}`}
            onMouseEnter={(e) => {
              const el = e.currentTarget;
              setHoverPill({ left: el.offsetLeft, width: el.offsetWidth, opacity: 1 });
            }}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

let notifCache: { userId: number; ts: number; items: NotificationItem[] } | null = null;

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { role, user, openSignIn, openProfile, logout } = useAuth();
  const { openSearch } = useSearch();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const notifPresence = usePresence(notifOpen, 160);
  const helpPresence = usePresence(helpOpen, 160);
  const menuPresence = usePresence(menuOpen, 160);
  const [notifs, setNotifs] = useState<NotificationItem[]>(() =>
    user && notifCache?.userId === user.id ? notifCache.items : []
  );
  const [seenIds, setSeenIds] = useState<string[]>([]);

  const notifRef = useRef<HTMLDivElement | null>(null);
  const helpRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setNotifOpen(false);
    setHelpOpen(false);
    setMenuOpen(false);
    setMobileOpen(false);
  }, [pathname]);

  const seenKey = user ? `sangath_seen_notifs_${user.id}` : "";

  useEffect(() => {
    if (!seenKey) {
      setSeenIds([]);
      return;
    }
    try {
      const saved = localStorage.getItem(seenKey);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) setSeenIds(parsed.filter((x): x is string => typeof x === "string"));
      }
    } catch {}
  }, [seenKey]);

  useEffect(() => {
    if (!user) {
      setNotifs([]);
      notifCache = null;
      return;
    }
    let active = true;
    const fetchNotifs = (force = false) => {
      const now = Date.now();
      if (!force && notifCache && notifCache.userId === user.id && now - notifCache.ts < 20000) {
        setNotifs(notifCache.items);
        return;
      }
      fetch("/api/notifications", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { items?: NotificationItem[] } | null) => {
          if (active && d) {
            const items = d.items || [];
            notifCache = { userId: user.id, ts: Date.now(), items };
            setNotifs(items);
          }
        })
        .catch(() => {});
    };

    fetchNotifs();
    const onRefresh = () => fetchNotifs(true);
    window.addEventListener("sangath:refresh-notifs", onRefresh);
    return () => {
      active = false;
      window.removeEventListener("sangath:refresh-notifs", onRefresh);
    };
  }, [user, pathname]);

  const visibleNotifs = notifs.filter((n) => !seenIds.includes(n.id));
  const unreadCount = visibleNotifs.length;

  const markAllSeen = () => {
    if (!seenKey || visibleNotifs.length === 0) return;
    const merged = Array.from(new Set([...seenIds, ...visibleNotifs.map((n) => n.id)]));
    setSeenIds(merged);
    try {
      localStorage.setItem(seenKey, JSON.stringify(merged));
    } catch {}
  };

  const closeNotifs = () => {
    if (notifOpen) markAllSeen();
    setNotifOpen(false);
  };

  const dismissOne = (id: string) => {
    if (!seenKey) return;
    const merged = Array.from(new Set([...seenIds, id]));
    setSeenIds(merged);
    try {
      localStorage.setItem(seenKey, JSON.stringify(merged));
    } catch {}
  };

  useEffect(() => {
    if (!notifOpen && !helpOpen && !menuOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (notifOpen && !notifRef.current?.contains(e.target as Node)) closeNotifs();
      if (helpOpen && !helpRef.current?.contains(e.target as Node)) setHelpOpen(false);
      if (menuOpen && !menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (notifOpen) closeNotifs();
        setHelpOpen(false);
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notifOpen, helpOpen, menuOpen, seenKey, visibleNotifs, seenIds]);

  const shortName = user ? user.name.split(" ")[0] : "";

  const rightCluster = (
    <div className="header-actions">
      <button type="button" data-tour="search" className="search-trigger" onClick={openSearch} aria-label="Search portal">
        <Search size={14} strokeWidth={1.65} />
        <span>Search</span>
        <span className="muted">⌘K</span>
      </button>

      <button
        type="button"
        className="btn btn-hairline btn-icon mobile-menu-btn"
        onClick={() => setMobileOpen(true)}
        aria-label="Open navigation"
      >
        <Menu size={16} strokeWidth={1.65} />
      </button>

      {user ? (
        <>
          <div ref={helpRef} className="popover-wrap">
            <button
              type="button"
              data-tour="help"
              className="btn btn-ghost btn-icon"
              onClick={() => {
                setHelpOpen((v) => !v);
                if (notifOpen) closeNotifs();
                setMenuOpen(false);
              }}
              aria-label="Help and feedback"
              aria-expanded={helpOpen}
            >
              <HelpCircle size={16} strokeWidth={1.65} />
            </button>
            {helpPresence.mounted && (
              <div className={`header-popover ${helpPresence.closing ? "closing" : ""}`} style={{ width: 200 }}>
                <div className="popover-head">
                  <span className="section-label">Help</span>
                </div>
                <button
                  type="button"
                  className="popover-item"
                  onClick={() => {
                    setHelpOpen(false);
                    window.dispatchEvent(new CustomEvent("sangath:start-tour"));
                  }}
                >
                  <div className="text-sm" style={{ fontWeight: 500 }}>Take a tour</div>
                  <div className="muted text-xs">Show where everything is</div>
                </button>
                <button
                  type="button"
                  className="popover-item"
                  onClick={() => {
                    setHelpOpen(false);
                    window.dispatchEvent(new CustomEvent("sangath:open-report-problem"));
                  }}
                >
                  <div className="text-sm" style={{ fontWeight: 500 }}>Report a problem</div>
                  <div className="muted text-xs">Send a note or screenshot</div>
                </button>
              </div>
            )}
          </div>

          <div ref={notifRef} className="popover-wrap">
            <button
              type="button"
              data-tour="notifications"
              className="btn btn-ghost btn-icon"
              onClick={() => {
                setNotifOpen((wasOpen) => {
                  if (wasOpen) markAllSeen();
                  return !wasOpen;
                });
                setHelpOpen(false);
                setMenuOpen(false);
              }}
              aria-label="Notifications"
            >
              <Bell size={16} strokeWidth={1.65} />
              {unreadCount > 0 && <span className="notif-dot" aria-label={`${unreadCount} updates`} />}
            </button>
            {notifPresence.mounted && (
              <div className={`header-popover ${notifPresence.closing ? "closing" : ""}`} style={{ width: 320 }}>
                <div className="popover-head">
                  <span className="section-label">Updates</span>
                  {visibleNotifs.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ padding: "2px 6px", fontSize: "0.72rem" }}
                      onClick={() => {
                        markAllSeen();
                        setNotifOpen(false);
                      }}
                    >
                      Mark seen
                    </button>
                  )}
                </div>
                {visibleNotifs.length === 0 ? (
                  <div className="muted text-xs" style={{ padding: "16px 14px" }}>
                    You are all caught up.
                  </div>
                ) : (
                  <div style={{ maxHeight: 300, overflowY: "auto" }}>
                    {visibleNotifs.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        className="popover-item"
                        onClick={() => {
                          dismissOne(n.id);
                          setNotifOpen(false);
                          const inspectMatch = n.href.match(/\/admin\?inspect=(\d+)/);
                          if (inspectMatch && pathname.startsWith("/admin")) {
                            window.dispatchEvent(
                              new CustomEvent("sangath:inspect", { detail: inspectMatch[1] })
                            );
                          } else {
                            router.push(n.href);
                          }
                        }}
                      >
                        <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                          {n.urgent && <span className="notice-dot" />}
                          <span className="ellipsis text-sm" data-tip={n.title} style={{ fontWeight: 500 }}>{n.title}</span>
                        </div>
                        <div className="tabular muted text-xs ellipsis" data-tip={n.meta} style={{ marginTop: 2 }}>{n.meta}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div ref={menuRef} className="popover-wrap">
            <button
              type="button"
              className="btn btn-hairline btn-sm"
              onClick={() => {
                setMenuOpen((v) => !v);
                setHelpOpen(false);
                if (notifOpen) closeNotifs();
              }}
              aria-expanded={menuOpen}
            >
              <span>{shortName}</span>
              <ChevronDown
                size={13}
                strokeWidth={1.65}
                style={{
                  transform: menuOpen ? "rotate(180deg)" : "rotate(0deg)",
                  transition: "transform 200ms var(--ease-expo)",
                }}
              />
            </button>
            {menuPresence.mounted && (
              <div className={`header-popover align-left ${menuPresence.closing ? "closing" : ""}`} style={{ width: 220 }}>
                <div style={{ padding: "12px 14px", borderBottom: "1px solid var(--hairline)" }}>
                  <div className="text-sm" style={{ fontWeight: 500 }}>{user.name}</div>
                  <div className="tabular muted text-xs ellipsis">{ROLE_LABELS[role]}</div>
                </div>
                <button
                  type="button"
                  className="popover-item"
                  onClick={() => {
                    setMenuOpen(false);
                    openProfile();
                  }}
                >
                  Profile &amp; Password
                </button>
                <Link
                  href="/handbook"
                  className="popover-item"
                  onClick={() => setMenuOpen(false)}
                >
                  Employee Handbook
                </Link>
                <button
                  type="button"
                  className="popover-item"
                  style={{ color: "var(--danger)" }}
                  onClick={() => {
                    setMenuOpen(false);
                    void logout();
                  }}
                >
                  Sign Out
                </button>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="row" style={{ gap: 6 }}>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => void logout()}
          >
            Exit
          </button>
          <button type="button" className="btn btn-ink btn-sm auth-btn" onClick={openSignIn}>
            Sign In
          </button>
        </div>
      )}
    </div>
  );

  const navItems: HeaderNavItem[] =
    hasConsoleAccess(role)
      ? [
          { href: "/", label: "Home" },
          { href: "/work", label: "Work", prefixes: WORK_PREFIXES },
          { href: "/library/architecture", label: "Library", prefixes: LIBRARY_PREFIXES },
          { href: "/inbox", label: "Inbox", prefixes: SUBMISSIONS_PREFIXES },
          { href: "/admin", label: "Console", admin: true },
        ]
      : [
          { href: "/", label: "Home" },
          { href: "/work", label: "Work", prefixes: WORK_PREFIXES },
          { href: "/library/architecture", label: "Library", prefixes: LIBRARY_PREFIXES },
          { href: "/inbox", label: "Inbox", prefixes: SUBMISSIONS_PREFIXES },
        ];

  const showRoleBadge = role !== "guest" && role !== "employee";

  return (
    <>
      <header className="site-header no-print">
        <div className="header-inner">
          <div className="header-left">
            <Link href="/" className="brand-link" aria-label="Vastushilpa SANGATH LLP — Studio Portal">
              <img src="/brand/sangath-sun-red.png" alt="" className="brand-emblem" />
              <img src="/brand/vss-black.svg" alt="VSS" className="brand-mark" />
              {showRoleBadge && (
                <span className={`badge ${role === "admin" ? "badge-accent" : ""}`}>
                  {ROLE_LABELS[role].toUpperCase()}
                </span>
              )}
            </Link>

            <HeaderNav ariaLabel="Primary" pathname={pathname} items={navItems} />
          </div>
          {rightCluster}
        </div>
      </header>

      <QuickNavDrawer
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        role={role}
      />
    </>
  );
}
