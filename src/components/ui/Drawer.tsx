"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  headerContent?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

export function Drawer({ open, onClose, title, subtitle, headerContent, footer, children }: DrawerProps) {
  const [mounted, setMounted] = useState(false);
  const openerRef = useRef<HTMLElement | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    document.body.classList.add("drawer-open");
    openerRef.current = document.activeElement as HTMLElement | null;
    if (openerRef.current && typeof openerRef.current.blur === "function") {
      openerRef.current.blur();
    }
    const focusTimer = window.setTimeout(() => {
      const firstInput = panelRef.current?.querySelector<HTMLElement>(
        "input:not([type='hidden']), textarea, select, button"
      );
      if (firstInput) {
        firstInput.focus();
      } else {
        panelRef.current?.focus();
      }
    }, 20);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.classList.remove("drawer-open");
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKey);
      openerRef.current?.focus?.();
    };
  }, [open]);

  if (!mounted) return null;

  return createPortal(
    <>
      <div className={`drawer-backdrop no-print ${open ? "open" : ""}`} onClick={onClose} aria-hidden={!open} />
      <aside
        ref={panelRef}
        tabIndex={-1}
        className={`drawer-panel no-print ${open ? "open" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title || "Panel"}
        aria-hidden={!open}
        inert={!open}
      >
        <div className="drawer-header">
          {headerContent ? (
            <div style={{ flex: 1, minWidth: 0, marginRight: 12 }}>{headerContent}</div>
          ) : (
            <div>
              {title && <h2>{title}</h2>}
              {subtitle && <p className="tabular muted text-xs">{subtitle}</p>}
            </div>
          )}
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close panel">
            <X size={18} strokeWidth={1.65} />
          </button>
        </div>
        <div className="drawer-body">{children}</div>
        {footer && <div className="drawer-footer">{footer}</div>}
      </aside>
    </>,
    document.body
  );
}
