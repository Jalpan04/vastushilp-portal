"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowDown } from "lucide-react";
import { CORE_PAGE_SLUGS } from "@/lib/format";

const CORE_SLUGS_SET = new Set<string>(CORE_PAGE_SLUGS);

const MISC_CARDS = [
  { href: "/signature", title: "Email Signature" },
];

interface CustomDoc {
  slug: string;
  title: string;
}

export default function MiscPage() {
  const [customDocs, setCustomDocs] = useState<CustomDoc[]>([]);

  useEffect(() => {
    fetch("/api/pages", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { pages: [] }))
      .then((d: { pages?: CustomDoc[] }) => {
        const extra = (d.pages || []).filter((p) => !CORE_SLUGS_SET.has(p.slug));
        setCustomDocs(extra);
      })
      .catch(() => {});
  }, []);

  const cards = [
    ...MISC_CARDS,
    ...customDocs.map((doc) => ({ href: `/docs/${doc.slug}`, title: doc.title })),
  ];

  return (
    <div className="grid-3">
      {cards.map((card) => (
        <Link key={card.href} href={card.href} className="card card-interactive form-hub-card">
          <h2 style={{ fontSize: "1.4rem", fontWeight: 400, letterSpacing: "-0.02em", lineHeight: 1.2 }}>
            {card.title}
          </h2>
          <div className="row-between">
            <span className="tabular muted text-xs">Open</span>
            <ArrowDown size={16} strokeWidth={1.65} className="form-hub-arrow" />
          </div>
        </Link>
      ))}
    </div>
  );
}
