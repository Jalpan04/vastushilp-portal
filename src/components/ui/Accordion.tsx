"use client";

import React, { useState } from "react";

export interface AccordionEntry {
  id: string;
  title: string;
  meta?: string;
  content: React.ReactNode;
}

export function Accordion({ items, defaultOpenId }: { items: AccordionEntry[]; defaultOpenId?: string }) {
  const [openId, setOpenId] = useState<string | null>(defaultOpenId || null);

  return (
    <div className="accordion">
      {items.map((item) => {
        const isOpen = openId === item.id;
        return (
          <div key={item.id} className={`accordion-item ${isOpen ? "open" : ""}`}>
            <button
              type="button"
              className="accordion-trigger"
              aria-expanded={isOpen}
              onClick={() => setOpenId(isOpen ? null : item.id)}
            >
              <span>{item.title}</span>
              <span className="row">
                {item.meta && <span className="tabular muted text-xs">{item.meta}</span>}
                <span className="accordion-plus" aria-hidden="true">+</span>
              </span>
            </button>
            <div className="accordion-panel">
              <div className="accordion-content">{item.content}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
