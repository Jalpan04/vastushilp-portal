"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { SignInModal } from "./SignInModal";
import { ProfileModal } from "./ProfileModal";
import { SearchDialog } from "./SearchDialog";
import { SearchHighlighter } from "./SearchHighlighter";
import { DevNoteOverlay } from "./DevNoteOverlay";
import { PortalTour } from "./PortalTour";
import { HelpReportModal } from "./HelpReportModal";
import { LivingScrollbar } from "@/components/ui/LivingScrollbar";
import { MicroTooltip } from "@/components/ui/MicroTooltip";
import { useAuth } from "@/components/providers/AuthProvider";

const LIBRARY_ROOTS = new Set([
  "/library/architecture",
  "/library/engineering",
  "/library/graphics",
  "/library/software-ai",
  "/library/tenders",
  "/library/misc",
]);

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, hasIntern, authReady } = useAuth();
  const [offline, setOffline] = useState(false);

  const isWelcome = pathname === "/welcome";
  const isAuthorized = Boolean(user) || hasIntern;
  const mainKey = LIBRARY_ROOTS.has(pathname) ? "/library-root" : pathname;

  useEffect(() => {
    setOffline(!navigator.onLine);
    const onOnline = () => setOffline(false);
    const onOffline = () => setOffline(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  // Second-layer gate: if session cookie was forged/expired and intern cookie is absent, return to /welcome
  useEffect(() => {
    if (!isWelcome && authReady && !isAuthorized) {
      window.location.replace("/welcome");
    }
  }, [isWelcome, authReady, isAuthorized]);

  if (isWelcome) {
    return (
      <>
        <main className="welcome-main">{children}</main>
        <MicroTooltip />
      </>
    );
  }

  if (authReady && !isAuthorized) {
    return null;
  }

  return (
    <>
      <div className="app-shell">
        <SiteHeader />
        {offline && (
          <div className="container no-print" style={{ marginTop: 12 }}>
            <div className="banner">
              <span>Internet unavailable — cloud-linked files are paused while all LAN resources and bookings remain active.</span>
              <span className="badge">OFFLINE</span>
            </div>
          </div>
        )}
        <main key={mainKey} className="page-transition">
          {children}
        </main>
        <SiteFooter />
      </div>
      <LivingScrollbar />
      <SignInModal />
      <ProfileModal />
      <SearchDialog />
      <SearchHighlighter />
      <PortalTour />
      <HelpReportModal />
      <MicroTooltip />
      <DevNoteOverlay />
    </>
  );
}
