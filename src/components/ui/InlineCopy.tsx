"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

interface CopyButtonProps {
  text: string;
  html?: string;
  label?: string;
  variant?: "primary" | "ghost";
}

export function CopyButton({ text, html, label = "Copy", variant = "primary" }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      if (html && typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        const item = new ClipboardItem({
          "text/html": new Blob([html], { type: "text/html" }),
          "text/plain": new Blob([text], { type: "text/plain" }),
        });
        await navigator.clipboard.write([item]);
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button
      type="button"
      className={variant === "ghost" ? "btn btn-ghost btn-sm" : "btn btn-ink btn-sm"}
      onClick={() => void handleCopy()}
    >
      {copied ? <Check size={14} strokeWidth={1.65} /> : <Copy size={14} strokeWidth={1.65} />}
      <span>{copied ? "Copied" : label}</span>
    </button>
  );
}
