"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { driver, type DriveStep, type Driver } from "driver.js";
import "driver.js/dist/driver.css";
import { useAuth } from "@/components/providers/AuthProvider";
import ReflectiveCard from "@/components/ui/ReflectiveCard";
import { hasConsoleAccess } from "@/lib/roles";

interface TourRouteStep {
  route: string;
  selector: string;
  title: string;
  description: string;
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
}

function buildSteps(canAccessConsole: boolean): TourRouteStep[] {
  const steps: TourRouteStep[] = [
    {
      route: "/",
      selector: '[data-tour="home-notices"]',
      title: "Announcements",
      description:
        "Up to 3 pinned notices stay at the top so important updates never get buried. Latest 4 notices sit below — click Show more for the rest.",
      side: "bottom",
      align: "start",
    },
    {
      route: "/",
      selector: '[data-tour="home-calendar"]',
      title: "Studio Calendar",
      description:
        "Shared calendar for studio events and approved employee leaves. Switch between Monthly, Daily, and Private notes, or click + Add Event.",
      side: "right",
      align: "start",
    },
    {
      route: "/",
      selector: '[data-tour="home-meetings"]',
      title: "Today's Meetings",
      description:
        "Quick view of your room bookings for today. Click All Meetings anytime to reserve or edit a slot.",
      side: "left",
      align: "start",
    },
    {
      route: "/work",
      selector: '[data-tour="work-grid"]',
      title: "Work Hub",
      description:
        "Open Reimbursements, Leave Request, CV (sends Word to Admin), Onboarding, Deboarding, and Meetings.",
      side: "bottom",
      align: "center",
    },
    {
      route: "/meetings",
      selector: '[data-tour="meetings-main"]',
      title: "Room Bookings",
      description:
        "Choose a room, pick a date from the week strip, and add your time slot. Overlapping bookings are blocked automatically.",
      side: "bottom",
      align: "start",
    },
    {
      route: "/library/architecture",
      selector: '[data-tour="section-nav"]',
      title: "Studio Library",
      description:
        "Switch across Architecture, Engineering, Graphics & Communication, Software & AI, Tenders, and Misc.",
      side: "bottom",
      align: "end",
    },
    {
      route: "/inbox",
      selector: '[data-tour="inbox-main"]',
      title: "Inbox & Signatures",
      description:
        "Track submitted forms, fix revision notes, and approve or decline leave requests waiting for your signature.",
      side: "bottom",
      align: "start",
    },
  ];

  if (canAccessConsole) {
    steps.push({
      route: "/admin",
      selector: '[data-tour="console-sidebar"]',
      title: "Console",
      description:
        "Review requests, check the Approvals Log, manage notices, pages, files, users, CVs, and reported Problems.",
      side: "right",
      align: "start",
    });
  }

  steps.push(
    {
      route: "/",
      selector: '[data-tour="search"]',
      title: "Quick Search",
      description:
        "Press Ctrl+K (or Cmd+K) anywhere to jump directly to any page, PDF, drawing, or notice.",
      side: "bottom",
      align: "end",
    },
    {
      route: "/",
      selector: '[data-tour="notifications"]',
      title: "Notifications",
      description:
        "Revision alerts, pending leave signatures, and new notices appear here.",
      side: "bottom",
      align: "end",
    },
    {
      route: "/",
      selector: '[data-tour="help"]',
      title: "Help & Tour",
      description:
        "Replay this tour anytime, or report a problem with an optional screenshot straight to the developer.",
      side: "bottom",
      align: "end",
    }
  );

  return steps;
}

function waitForElement(selector: string, timeoutMs = 2500): Promise<HTMLElement | null> {
  return new Promise((resolve) => {
    const existing = document.querySelector(selector) as HTMLElement | null;
    if (existing) {
      resolve(existing);
      return;
    }
    const start = performance.now();
    const tick = () => {
      const el = document.querySelector(selector) as HTMLElement | null;
      if (el) {
        resolve(el);
        return;
      }
      if (performance.now() - start >= timeoutMs) {
        resolve(null);
        return;
      }
      window.setTimeout(tick, 45);
    };
    window.setTimeout(tick, 45);
  });
}

function waitForPageSettle(maxMs = 380): Promise<void> {
  return new Promise((resolve) => {
    const start = performance.now();
    const check = () => {
      const main = document.querySelector("main.page-transition");
      const running = main
        ? main.getAnimations().some((a) => a.playState === "running")
        : false;
      if (!running || performance.now() - start >= maxMs) {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        return;
      }
      window.setTimeout(check, 40);
    };
    requestAnimationFrame(() => window.setTimeout(check, 40));
  });
}

export function PortalTour() {
  const { user, role, authReady } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [pendingStep, setPendingStep] = useState<number | null>(null);
  const pendingStepRef = useRef<number | null>(null);
  pendingStepRef.current = pendingStep;
  const driverRef = useRef<Driver | null>(null);
  const tourActiveRef = useRef(false);
  const restartingRef = useRef(false);
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  const cancelledLaunchRef = useRef(false);

  const steps = useMemo(() => buildSteps(hasConsoleAccess(role)), [role]);
  const storageKey = user ? `sangath_tour_done_v1_${user.id}` : "";
  const firstName = user ? user.name.split(" ")[0] : "";

  const markDone = useCallback(() => {
    if (storageKey) {
      try {
        localStorage.setItem(storageKey, "1");
      } catch {}
    }
  }, [storageKey]);

  const closeWelcome = useCallback(() => {
    setWelcomeOpen(false);
    markDone();
  }, [markDone]);

  const destroyDriver = useCallback((preserveTourState = false) => {
    if (!preserveTourState) {
      cancelledLaunchRef.current = true;
      tourActiveRef.current = false;
      pendingStepRef.current = null;
      setPendingStep(null);
    }
    document.body.classList.remove("vss-driver-transitioning");
    if (driverRef.current) {
      restartingRef.current = preserveTourState;
      const drv = driverRef.current;
      driverRef.current = null;
      drv.destroy();
      restartingRef.current = false;
    }
  }, []);

  const createDriverInstance = useCallback(
    (onGoToStep: (idx: number) => void) => {
      const driveSteps: DriveStep[] = steps.map((s, idx) => ({
        element: s.selector,
        popover: {
          title: s.title,
          description: s.description,
          side: s.side,
          align: s.align,
          showButtons: ["previous", "next", "close"],
          onNextClick: () => {
            if (!driverRef.current) return;
            if (idx >= steps.length - 1) {
              destroyDriver(false);
              markDone();
              return;
            }
            onGoToStep(idx + 1);
          },
          onPrevClick: () => {
            if (!driverRef.current || idx <= 0) return;
            onGoToStep(idx - 1);
          },
        },
      }));

      return driver({
        animate: true,
        smoothScroll: true,
        allowClose: true,
        overlayColor: "#111111",
        overlayOpacity: 0.48,
        stagePadding: 8,
        stageRadius: 0,
        popoverOffset: 14,
        showProgress: true,
        progressText: "{{current}} of {{total}}",
        nextBtnText: "Next",
        prevBtnText: "Back",
        doneBtnText: "Done",
        popoverClass: "vss-driver-popover",
        steps: driveSteps,
        onDestroyed: () => {
          document.body.classList.remove("vss-driver-transitioning");
          driverRef.current = null;
          if (restartingRef.current) return;
          tourActiveRef.current = false;
          pendingStepRef.current = null;
          setPendingStep(null);
          markDone();
        },
      });
    },
    [steps, destroyDriver, markDone]
  );

  const goToStepRef = useRef<(idx: number) => void>(() => {});
  goToStepRef.current = (idx: number) => {
    if (pendingStepRef.current !== null) return;
    const target = steps[idx];
    if (!target) {
      destroyDriver(false);
      markDone();
      return;
    }
    if (pathnameRef.current !== target.route) {
      // Tear down the old route's driver instance immediately so its detached element never flies from (0,0)
      document.body.classList.add("vss-driver-transitioning");
      pendingStepRef.current = idx;
      setPendingStep(idx);
      destroyDriver(true);
      router.push(target.route);
      return;
    }
    const drv = driverRef.current;
    if (!drv) return;
    document.body.classList.add("vss-driver-transitioning");
    drv.moveTo(idx);
    window.setTimeout(() => {
      if (tourActiveRef.current && driverRef.current === drv) {
        drv.refresh();
        document.body.classList.remove("vss-driver-transitioning");
      }
    }, 220);
  };

  // Sync cross-route transitions strictly on pathname changes and start a fresh driver at the settled element
  useEffect(() => {
    if (pendingStep === null) return;
    const target = steps[pendingStep];
    if (!target) {
      destroyDriver(false);
      markDone();
      return;
    }
    if (pathname !== target.route) {
      const stallTimer = window.setTimeout(() => {
        if (pendingStepRef.current === pendingStep) {
          // Route stalled or redirected: end tour cleanly instead of freezing behind an overlay
          destroyDriver(false);
        }
      }, 3500);
      return () => window.clearTimeout(stallTimer);
    }

    let cancelled = false;
    void (async () => {
      const el = await waitForElement(target.selector, 3000);
      await waitForPageSettle();
      if (cancelled || cancelledLaunchRef.current || !tourActiveRef.current) return;
      if (!el) {
        // Skip past missing elements cleanly without leaving an orphaned state
        pendingStepRef.current = null;
        setPendingStep(null);
        for (let nextIdx = pendingStep + 1; nextIdx < steps.length; nextIdx++) {
          if (steps[nextIdx].route === pathname) {
            if (document.querySelector(steps[nextIdx].selector)) {
              const fresh = createDriverInstance((i) => goToStepRef.current(i));
              driverRef.current = fresh;
              document.body.classList.remove("vss-driver-transitioning");
              fresh.drive(nextIdx);
              return;
            }
          } else {
            goToStepRef.current(nextIdx);
            return;
          }
        }
        destroyDriver(false);
        markDone();
        return;
      }
      const fresh = createDriverInstance((nextIdx) => goToStepRef.current(nextIdx));
      driverRef.current = fresh;
      pendingStepRef.current = null;
      setPendingStep(null);
      document.body.classList.remove("vss-driver-transitioning");
      fresh.drive(pendingStep);
    })();

    return () => {
      cancelled = true;
    };
  }, [pathname, pendingStep, steps, createDriverInstance, destroyDriver, markDone]);

  const launchDriverTour = useCallback(async () => {
    setWelcomeOpen(false);
    destroyDriver(false);
    cancelledLaunchRef.current = false;
    tourActiveRef.current = true;

    if (pathnameRef.current !== steps[0].route) {
      document.body.classList.add("vss-driver-transitioning");
      pendingStepRef.current = 0;
      setPendingStep(0);
      router.push(steps[0].route);
      return;
    }

    const el = await waitForElement(steps[0].selector, 3000);
    await waitForPageSettle();
    if (cancelledLaunchRef.current || !tourActiveRef.current) return;
    if (!el) {
      if (steps.length > 1) {
        goToStepRef.current(1);
      } else {
        destroyDriver(false);
      }
      return;
    }
    const drv = createDriverInstance((nextIdx) => goToStepRef.current(nextIdx));
    driverRef.current = drv;
    drv.drive(0);
  }, [steps, router, destroyDriver, createDriverInstance]);

  // Auto-open welcome card once on first login per user (never while tour is running)
  useEffect(() => {
    if (!authReady || !user || pathname === "/welcome") return;
    if (tourActiveRef.current || driverRef.current || pendingStepRef.current !== null) return;
    try {
      if (localStorage.getItem(storageKey) === "1") return;
    } catch {
      return;
    }
    const timer = window.setTimeout(() => {
      if (tourActiveRef.current || driverRef.current || pendingStepRef.current !== null) return;
      try {
        if (localStorage.getItem(storageKey) === "1") return;
      } catch {
        return;
      }
      setWelcomeOpen(true);
    }, 550);
    return () => window.clearTimeout(timer);
  }, [authReady, user, pathname, storageKey]);

  // Replay from Help (?) menu
  useEffect(() => {
    const onStart = () => {
      destroyDriver(false);
      setWelcomeOpen(true);
    };
    window.addEventListener("sangath:start-tour", onStart);
    return () => window.removeEventListener("sangath:start-tour", onStart);
  }, [destroyDriver]);

  // Clean up on unmount
  useEffect(() => {
    return () => destroyDriver(false);
  }, [destroyDriver]);

  // Escape closes welcome modal
  useEffect(() => {
    if (!welcomeOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeWelcome();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [welcomeOpen, closeWelcome]);

  if (!welcomeOpen || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to Sangath Studio Portal"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 900,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        background: "rgba(17, 17, 17, 0.56)",
      }}
      onClick={closeWelcome}
    >
      <div onClick={(e) => e.stopPropagation()}>
        <ReflectiveCard
          width={340}
          height={340}
          radius={0}
          theme="light"
          tint="#ffffff"
          metalness={0.85}
          roughness={0.35}
          blurStrength={6}
          shine={0.95}
          glare={0.45}
          tiltStrength={10}
          className="reflective-card--red-border"
        >
          <div
            style={{
              height: "100%",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center",
              padding: 28,
              gap: 14,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <img
                src="/brand/sangath-sun-red.png"
                alt=""
                style={{ width: 32, height: 32, objectFit: "contain" }}
              />
              <img
                src="/brand/vss-black.svg"
                alt="VSS"
                style={{ height: 22, width: "auto" }}
              />
            </div>

            <div style={{ marginTop: 4 }}>
              <h2
                style={{
                  fontSize: "1.35rem",
                  fontWeight: 600,
                  letterSpacing: "-0.02em",
                  color: "#111111",
                  margin: 0,
                }}
              >
                {firstName ? `Welcome, ${firstName}` : "Welcome to Studio Portal"}
              </h2>
              <p
                style={{
                  fontSize: "0.875rem",
                  lineHeight: 1.5,
                  color: "#444444",
                  margin: "8px 0 0",
                  maxWidth: 240,
                }}
              >
                Take a guided walkthrough across Home, Work, Library, Inbox, and Help.
              </p>
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 10,
                width: "100%",
                marginTop: 10,
              }}
            >
              <button
                type="button"
                className="btn btn-ink"
                onClick={() => void launchDriverTour()}
                style={{ width: "100%", height: 42, justifyContent: "center", fontWeight: 600 }}
              >
                Take a tour
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={closeWelcome}
                style={{ color: "#444444" }}
              >
                Skip for now
              </button>
            </div>
          </div>
        </ReflectiveCard>
      </div>
    </div>,
    document.body
  );
}
