"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

interface ToastItem {
  id: number;
  message: string;
  onUndo?: () => void;
  expiresAt: number;
  remainingMs: number;
}

interface ToastContextValue {
  toast: (message: string, opts?: { onUndo?: () => void }) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);
const TOAST_MS = 2200;

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [paused, setPaused] = useState(false);
  const idRef = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback((message: string, opts?: { onUndo?: () => void }) => {
    const id = idRef.current++;
    const now = Date.now();
    setToasts((prev) => [
      ...prev.slice(-2),
      { id, message, onUndo: opts?.onUndo, expiresAt: now + TOAST_MS, remainingMs: TOAST_MS },
    ]);
  }, []);

  useEffect(() => {
    if (toasts.length === 0) {
      setPaused(false);
      return;
    }
    if (paused) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setToasts((prev) => prev.filter((t) => t.expiresAt > now));
    }, 150);
    return () => window.clearInterval(timer);
  }, [toasts.length, paused]);

  const handleMouseEnter = () => {
    const now = Date.now();
    setPaused(true);
    setToasts((prev) =>
      prev.map((t) => ({ ...t, remainingMs: Math.max(400, t.expiresAt - now) }))
    );
  };

  const handleMouseLeave = () => {
    const now = Date.now();
    setPaused(false);
    setToasts((prev) =>
      prev.map((t) => ({ ...t, expiresAt: now + t.remainingMs }))
    );
  };

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        className={`toast-stack no-print ${paused ? "expanded" : ""}`}
        role="status"
        aria-live="polite"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        {toasts.map((t, i) => {
          const fromFront = toasts.length - 1 - i;
          return (
            <div
              key={t.id}
              className="toast"
              style={{ "--toast-depth": fromFront } as React.CSSProperties}
            >
              <span className="ellipsis" data-tip={t.message}>{t.message}</span>
              {t.onUndo && (
                <button
                  type="button"
                  className="toast-action"
                  onClick={() => {
                    t.onUndo?.();
                    dismiss(t.id);
                  }}
                >
                  Undo
                </button>
              )}
              <button
                type="button"
                className="toast-close"
                aria-label="Dismiss notification"
                onClick={() => dismiss(t.id)}
              >
                <X size={13} strokeWidth={1.65} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
