"use client";

import React from "react";

export interface TocHeading {
  id: string;
  text: string;
  level: number;
}

export function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

export function extractHeadings(markdown: string): TocHeading[] {
  const out: TocHeading[] = [];
  for (const line of markdown.split(/\r?\n/)) {
    const m = line.match(/^(#{1,3})\s+(.+)$/);
    if (m) {
      out.push({ level: m[1].length, text: m[2].trim(), id: slugifyHeading(m[2].trim()) });
    }
  }
  return out;
}

function renderInline(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((p, idx) => {
    if (p.startsWith("**") && p.endsWith("**")) {
      return <strong key={idx}>{p.slice(2, -2)}</strong>;
    }
    if (p.startsWith("`") && p.endsWith("`")) {
      return (
        <code key={idx} className="tabular" style={{ background: "var(--surface-hover)", padding: "1px 5px" }}>
          {p.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{p}</React.Fragment>;
  });
}

export function MarkdownView({ content, highlight }: { content: string; highlight?: string }) {
  const lines = content.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let listBuf: { ordered: boolean; items: string[] } | null = null;
  const q = (highlight || "").trim().toLowerCase();

  const flushList = (key: string) => {
    if (!listBuf) return;
    const Tag = listBuf.ordered ? "ol" : "ul";
    blocks.push(
      <Tag key={key} className="stack-sm" style={{ paddingLeft: 20, margin: "10px 0 16px" }}>
        {listBuf.items.map((it, i) => (
          <li key={i} className="secondary">
            {renderInline(it)}
          </li>
        ))}
      </Tag>
    );
    listBuf = null;
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trimEnd();
    const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      flushList(`fl-${idx}`);
      const level = headingMatch[1].length;
      const text = headingMatch[2].trim();
      const id = slugifyHeading(text);
      const bg = q && text.toLowerCase().includes(q) ? "var(--surface-hover)" : undefined;
      if (level === 1) {
        blocks.push(
          <h1 key={idx} id={id} style={{ fontSize: "1.5rem", fontWeight: 400, marginBottom: 12, background: bg }}>
            {text}
          </h1>
        );
      } else if (level === 2) {
        blocks.push(
          <h2 key={idx} id={id} style={{ fontSize: "1.12rem", fontWeight: 500, marginTop: idx === 0 ? 0 : 24, marginBottom: 8, background: bg }}>
            {text}
          </h2>
        );
      } else {
        blocks.push(
          <h3 key={idx} id={id} style={{ fontSize: "0.95rem", fontWeight: 500, marginTop: 18, marginBottom: 6, background: bg }}>
            {text}
          </h3>
        );
      }
      return;
    }

    const bullet = line.match(/^[-*]\s+(.+)$/);
    if (bullet) {
      if (!listBuf || listBuf.ordered) {
        flushList(`flb-${idx}`);
        listBuf = { ordered: false, items: [] };
      }
      listBuf.items.push(bullet[1]);
      return;
    }

    const ordered = line.match(/^\d+\.\s+(.+)$/);
    if (ordered) {
      if (!listBuf || !listBuf.ordered) {
        flushList(`flo-${idx}`);
        listBuf = { ordered: true, items: [] };
      }
      listBuf.items.push(ordered[1]);
      return;
    }

    flushList(`flx-${idx}`);
    if (!line.trim()) return;

    const bg = q && line.toLowerCase().includes(q) ? "var(--surface-hover)" : undefined;
    blocks.push(
      <p key={idx} className="secondary" style={{ marginBottom: 12, maxWidth: "70ch", background: bg }}>
        {renderInline(line)}
      </p>
    );
  });

  flushList("fl-end");
  return <div>{blocks}</div>;
}
