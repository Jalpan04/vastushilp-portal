"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";
import { copyTextToClipboard } from "@/lib/format";

interface CopyButtonProps {
  text: string;
  html?: string;
  label?: string;
  variant?: "primary" | "ghost";
}

export function CopyButton({ text, html, label = "Copy", variant = "primary" }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    let ok = false;
    try {
      if (html && typeof ClipboardItem !== "undefined" && window.isSecureContext && navigator.clipboard?.write) {
        const item = new ClipboardItem({
          "text/html": new Blob([html], { type: "text/html" }),
          "text/plain": new Blob([text], { type: "text/plain" }),
        });
        await navigator.clipboard.write([item]);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      ok = await copyTextToClipboard(text);
    }
    setCopied(ok);
    if (ok) {
      window.setTimeout(() => setCopied(false), 1800);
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
