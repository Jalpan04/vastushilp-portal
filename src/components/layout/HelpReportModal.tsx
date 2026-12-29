"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Upload, X } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { AutoGrowTextarea } from "@/components/ui/Inputs";
import { useToast } from "@/components/providers/ToastProvider";

export function HelpReportModal() {
  const pathname = usePathname();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener("sangath:open-report-problem", onOpen);
    return () => window.removeEventListener("sangath:open-report-problem", onOpen);
  }, []);

  useEffect(() => {
    if (!file) {
      setPreviewUrl("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith("image/")) {
        const blob = item.getAsFile();
        if (blob) {
          setFile(new File([blob], `pasted-${Date.now()}.png`, { type: blob.type }));
          toast("Screenshot pasted");
          break;
        }
      }
    }
  };

  const resetAndClose = () => {
    setOpen(false);
    setDescription("");
    setFile(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      toast("Please describe the problem");
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("description", description.trim());
      fd.append("route", pathname || "/");
      if (file) fd.append("screenshot", file);

      const res = await fetch("/api/problems", { method: "POST", body: fd });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast(data.error || "Could not send problem report");
        return;
      }
      toast("Problem sent to developer");
      resetAndClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={resetAndClose} title="Report a Problem" subtitle={`Page: ${pathname}`}>
      <form onSubmit={handleSubmit} onPaste={handlePaste} className="stack-md">
        <AutoGrowTextarea
          label="What went wrong?"
          rows={4}
          maxLength={2000}
          value={description}
          onChange={setDescription}
          placeholder="Describe what you were trying to do and what happened. You can also press Ctrl+V to paste a screenshot."
        />

        <div className="stack-xs">
          <span className="field-label">Screenshot (optional)</span>
          {file && previewUrl ? (
            <div style={{ border: "1px solid var(--hairline)", padding: 10, background: "var(--surface)" }}>
              <div className="row-between" style={{ marginBottom: 8 }}>
                <span className="text-xs muted ellipsis">{file.name}</span>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  onClick={() => setFile(null)}
                  aria-label="Remove screenshot"
                >
                  <X size={14} strokeWidth={1.65} />
                </button>
              </div>
              <img
                src={previewUrl}
                alt="Attached screenshot preview"
                style={{ maxWidth: "100%", maxHeight: 220, display: "block", objectFit: "contain" }}
              />
            </div>
          ) : (
            <div className="row" style={{ gap: 8 }}>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                style={{ display: "none" }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) setFile(f);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                className="btn btn-hairline btn-sm"
                onClick={() => fileRef.current?.click()}
              >
                <Upload size={14} strokeWidth={1.65} /> Attach Screenshot
              </button>
            </div>
          )}
        </div>

        <div className="row" style={{ justifyContent: "flex-end", gap: 8, paddingTop: 8, borderTop: "1px solid var(--hairline)" }}>
          <button type="button" className="btn btn-hairline btn-sm" onClick={resetAndClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-ink btn-sm" disabled={submitting}>
            {submitting ? "Sending..." : "Send Report"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
