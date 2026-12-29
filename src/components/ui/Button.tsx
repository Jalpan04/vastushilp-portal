"use client";

import React, { useRef, useState } from "react";
import { Loader2 } from "lucide-react";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  size?: "sm" | "md";
  loading?: boolean;
}

export function FloodButton({
  size = "md",
  loading = false,
  disabled,
  className = "",
  children,
  onMouseEnter,
  onMouseMove,
  ...rest
}: ButtonProps) {
  const fillRef = useRef<HTMLSpanElement | null>(null);

  const updateOrigin = (e: React.MouseEvent<HTMLButtonElement>) => {
    const fill = fillRef.current;
    if (!fill) return;
    const rect = e.currentTarget.getBoundingClientRect();
    fill.style.left = `${e.clientX - rect.left}px`;
    fill.style.top = `${e.clientY - rect.top}px`;
  };

  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={`btn btn-flood ${size === "sm" ? "btn-sm" : ""} ${className}`.trim()}
      onMouseEnter={(e) => {
        updateOrigin(e);
        onMouseEnter?.(e);
      }}
      onMouseMove={(e) => {
        updateOrigin(e);
        onMouseMove?.(e);
      }}
    >
      <span ref={fillRef} className="btn-flood-fill" aria-hidden="true" />
      {loading && <Loader2 size={15} strokeWidth={1.65} className="spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function AccentButton({ size = "md", loading = false, disabled, className = "", children, ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={`btn btn-accent ${size === "sm" ? "btn-sm" : ""} ${className}`.trim()}
    >
      <span className="btn-accent-fill" aria-hidden="true" />
      {loading && <Loader2 size={15} strokeWidth={1.65} className="spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

interface HoldToConfirmProps {
  label?: string;
  confirmLabel?: string;
  durationMs?: number;
  disabled?: boolean;
  onConfirm: () => void;
}

export function HoldToConfirmButton({
  label = "Hold to Delete",
  confirmLabel = "Keep holding...",
  durationMs = 1100,
  disabled = false,
  onConfirm,
}: HoldToConfirmProps) {
  const [progress, setProgress] = useState(0);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);

  const stop = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setProgress(0);
  };

  React.useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  React.useEffect(() => {
    if (disabled && rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      setProgress(0);
    }
  }, [disabled]);

  const start = () => {
    if (disabled || rafRef.current !== null) return;
    startRef.current = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - startRef.current) / durationMs);
      setProgress(p);
      if (p >= 1) {
        stop();
        onConfirm();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  return (
    <button
      type="button"
      className="btn-hold-danger"
      disabled={disabled}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        start();
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          e.preventDefault();
          start();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === " " || e.key === "Enter") stop();
      }}
      aria-label={`${label} (hold to confirm)`}
    >
      <span>{label}</span>
      <span
        className="btn-hold-overlay"
        style={{ clipPath: `inset(0 ${(1 - progress) * 100}% 0 0)` }}
        aria-hidden="true"
      >
        {confirmLabel}
      </span>
      <span className="btn-hold-bar" style={{ transform: `scaleX(${progress})` }} aria-hidden="true" />
    </button>
  );
}

export function Spinner({ size = 16 }: { size?: number }) {
  return <Loader2 size={size} strokeWidth={1.65} className="spin" aria-hidden="true" />;
}
