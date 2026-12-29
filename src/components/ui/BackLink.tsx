"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

export function BackLink({ fallbackHref }: { fallbackHref: string }) {
  const router = useRouter();

  const handleBack = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const state = window.history.state as { idx?: number } | null;
    const hasSameOriginReferrer = Boolean(
      document.referrer && document.referrer.startsWith(window.location.origin)
    );
    const hasInAppHistory =
      typeof state?.idx === "number" ? state.idx > 0 : hasSameOriginReferrer && window.history.length > 1;

    if (hasInAppHistory && hasSameOriginReferrer) {
      router.back();
    } else {
      router.push(fallbackHref);
    }
  };

  return (
    <div className="no-print" style={{ marginBottom: 12 }}>
      <a
        href={fallbackHref}
        onClick={handleBack}
        className="link-underline text-xs row"
        style={{ gap: 5, display: "inline-flex", color: "var(--ink)", fontWeight: 500 }}
      >
        <ArrowLeft size={13} strokeWidth={1.8} /> Back
      </a>
    </div>
  );
}
