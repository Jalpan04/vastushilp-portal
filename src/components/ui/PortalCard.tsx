"use client";

import React from "react";
import Link from "next/link";
import { ArrowDown, Download, ExternalLink } from "lucide-react";

interface PortalCardProps {
  title: string;
  href?: string;
  actionLabel?: string;
  variant?: "link" | "download" | "external" | "placeholder";
  downloadName?: string;
  meta?: string;
}

export function PortalCard({
  title,
  href,
  actionLabel,
  variant = "link",
  downloadName,
  meta,
}: PortalCardProps) {
  const titleStyle: React.CSSProperties = {
    fontSize: "1.35rem",
    fontWeight: 400,
    letterSpacing: "-0.02em",
    lineHeight: 1.22,
  };

  if (variant === "placeholder" || !href) {
    return (
      <div className="card form-hub-card" style={{ opacity: 0.65 }}>
        <h2 style={titleStyle}>{title}</h2>
        <div className="row-between">
          <span className="badge">{actionLabel || "Placeholder"}</span>
        </div>
      </div>
    );
  }

  const label =
    actionLabel ||
    (variant === "download"
      ? "Download"
      : variant === "external"
      ? "Open"
      : "Open");

  const icon =
    variant === "download" ? (
      <Download size={15} strokeWidth={1.65} className="form-hub-arrow" />
    ) : variant === "external" ? (
      <ExternalLink size={15} strokeWidth={1.65} className="form-hub-arrow form-hub-arrow-ext" />
    ) : (
      <ArrowDown size={16} strokeWidth={1.65} className="form-hub-arrow" />
    );

  const inner = (
    <>
      <h2 style={titleStyle}>{title}</h2>
      <div className="row-between">
        <span className="tabular muted text-xs">
          {meta ? `${label} · ${meta}` : label}
        </span>
        {icon}
      </div>
    </>
  );

  if (variant === "external") {
    return (
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className="card card-interactive form-hub-card"
      >
        {inner}
      </a>
    );
  }

  if (variant === "download") {
    return (
      <a
        href={href}
        download={downloadName || true}
        className="card card-interactive form-hub-card"
      >
        {inner}
      </a>
    );
  }

  return (
    <Link href={href} className="card card-interactive form-hub-card">
      {inner}
    </Link>
  );
}
