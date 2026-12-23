"use client";

import React from "react";
import Link from "next/link";
import { useAuth } from "@/components/providers/AuthProvider";

export function SiteFooter() {
  const { role } = useAuth();

  if (role === "admin") {
    return (
      <footer className="site-footer no-print">
        <div className="container footer-compact">
          <span className="footer-compact-brand">
            <img src="/brand/sangath-sun-red.png" alt="" className="footer-emblem-sm" />
            <span>Vastushilpa SANGATH LLP — Administration</span>
          </span>
          <span>&copy; 2026 Sangath.org</span>
        </div>
      </footer>
    );
  }

  return (
    <footer className="site-footer no-print">
      <div className="container footer-compact">
        <div className="row" style={{ gap: 12 }}>
          <span className="footer-compact-brand">
            <img src="/brand/sangath-sun-red.png" alt="" className="footer-emblem-sm" />
            <span>Vastushilpa SANGATH LLP</span>
          </span>
          <span aria-hidden="true">&middot;</span>
          <a href="tel:+917927454537" className="link-underline">+91-(0)79-2745 4537/39</a>
          <span aria-hidden="true">&middot;</span>
          <a href="mailto:vsc@sangath.org" className="link-underline">vsc@sangath.org</a>
        </div>

        <div className="footer-compact-links">
          <Link href="/readme" className="link-underline">Readme</Link>
          <a
            href="https://maps.app.goo.gl/bhWFWghQf6JREso77"
            target="_blank"
            rel="noreferrer"
            className="link-underline"
          >
            Map
          </a>
          <span>&copy; 2026 Sangath.org</span>
        </div>
      </div>
    </footer>
  );
}
