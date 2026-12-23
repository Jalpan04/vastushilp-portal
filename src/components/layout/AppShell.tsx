"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { SignInModal } from "./SignInModal";
import { ProfileModal } from "./ProfileModal";
import { SearchDialog } from "./SearchDialog";
import { DevNoteOverlay } from "./DevNoteOverlay";
import { LivingScrollbar } from "@/components/ui/LivingScrollbar";
import { MicroTooltip } from "@/components/ui/MicroTooltip";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [offline, setOffline] = useState(false);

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
        <main key={pathname} className="page-transition">
          {children}
        </main>
        <SiteFooter />
      </div>
      <LivingScrollbar />
      <SignInModal />
      <ProfileModal />
      <SearchDialog />
      <MicroTooltip />
      <DevNoteOverlay />
    </>
  );
}
