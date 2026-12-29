"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Upload } from "lucide-react";
import { usePresence } from "@/lib/usePresence";

export interface SelectOption {
  value: string;
  label: string;
  meta?: string;
}

interface SelectProps {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
}

export function Select({ value, options, onChange, placeholder = "Select...", label }: SelectProps) {
  const [open, setOpen] = useState(false);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [pos, setPos] = useState<{ top: number; left: number; width: number; up: boolean }>({
    top: 0,
    left: 0,
    width: 180,
    up: false,
  });
  const { mounted, closing } = usePresence(open, 145);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) {
      setHoverIdx(null);
      return;
    }
    const syncPos = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const spaceBelow = window.innerHeight - rect.bottom;
      const up = spaceBelow < 220 && rect.top > 220;
      setPos({
        top: up ? rect.top - 4 : rect.bottom + 4,
        left: rect.left,
        width: rect.width,
        up,
      });
    };
    syncPos();

    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!rootRef.current?.contains(t) && !menuRef.current?.contains(t)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener("scroll", syncPos, true);
    window.addEventListener("resize", syncPos);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("scroll", syncPos, true);
      window.removeEventListener("resize", syncPos);
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="select">
      {label && <div className="field-label">{label}</div>}
      <button
        ref={triggerRef}
        type="button"
        className="select-trigger"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className={selected ? undefined : "muted"}>{selected ? selected.label : placeholder}</span>
        <ChevronDown
          size={15}
          strokeWidth={1.65}
          style={{
            transform: open ? "rotate(180deg)" : "rotate(0deg)",
            transition: "transform 220ms var(--ease-expo)",
          }}
        />
      </button>
      {mounted &&
        createPortal(
          <div
            ref={menuRef}
            className={`select-menu ${closing ? "closing" : ""}`}
            role="listbox"
            style={{
              position: "fixed",
              top: pos.top,
              left: pos.left,
              width: pos.width,
              right: "auto",
              zIndex: 560,
              transform: pos.up ? "translateY(-100%)" : undefined,
              transformOrigin: pos.up ? "bottom left" : "top left",
            }}
          >
            <div className="select-glide-list" onMouseLeave={() => setHoverIdx(null)}>
              <div
                className="select-glide-highlight"
                aria-hidden="true"
                style={{
                  transform: `translateY(${(hoverIdx ?? 0) * 36}px)`,
                  opacity: hoverIdx !== null ? 1 : 0,
                }}
              />
              {options.map((opt, idx) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`select-option ${isSelected ? "selected" : ""}`}
                    onMouseEnter={() => setHoverIdx(idx)}
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                  >
                    <span className="ellipsis">{opt.label}</span>
                    <span className="row" style={{ gap: 6, flexShrink: 0, flexWrap: "nowrap" }}>
                      {opt.meta && <span className="tabular muted text-xs">{opt.meta}</span>}
                      {isSelected && <span className="select-glide-dot" aria-hidden="true" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: React.ReactNode;
  ariaLabel?: string;
}

export function Checkbox({ checked, onChange, label, ariaLabel }: CheckboxProps) {
  return (
    <label className="checkbox">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-label={ariaLabel} />
      <span className="checkbox-box" aria-hidden="true">
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path d="M2 6.2L4.8 9L10 3" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="square" />
        </svg>
      </span>
      {label && <span>{label}</span>}
    </label>
  );
}

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: React.ReactNode;
}

export function Switch({ checked, onChange, label }: SwitchProps) {
  return (
    <label className="switch">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="switch-track" aria-hidden="true" />
      {label && <span>{label}</span>}
    </label>
  );
}

interface RadioProps {
  name: string;
  checked: boolean;
  onChange: () => void;
  label: React.ReactNode;
}

export function Radio({ name, checked, onChange, label }: RadioProps) {
  return (
    <label className="radio">
      <input type="radio" name={name} checked={checked} onChange={onChange} />
      <span className="radio-circle" aria-hidden="true">
        <span className="radio-core" />
      </span>
      <span>{label}</span>
    </label>
  );
}

interface DropzoneProps {
  onFiles: (files: File[]) => void;
  multiple?: boolean;
  accept?: string;
  label?: string;
  hint?: string;
}

export function Dropzone({
  onFiles,
  multiple = false,
  accept,
  label = "Drop file here or click to browse",
  hint = "Stored on local studio LAN",
}: DropzoneProps) {
  const inputId = useId();
  const [dragover, setDragover] = useState(false);

  const handleList = (list: FileList | null) => {
    if (!list || list.length === 0) return;
    onFiles(Array.from(list));
  };

  return (
    <label
      htmlFor={inputId}
      className={`dropzone ${dragover ? "dragover" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragover(true);
      }}
      onDragLeave={() => setDragover(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragover(false);
        handleList(e.dataTransfer.files);
      }}
    >
      <input
        id={inputId}
        type="file"
        multiple={multiple}
        accept={accept}
        hidden
        onChange={(e) => {
          handleList(e.target.files);
          e.target.value = "";
        }}
      />
      <div className="dropzone-stack" aria-hidden="true">
        <div className="dropzone-sheet back" />
        <div className="dropzone-sheet front">
          <Upload size={18} strokeWidth={1.65} />
        </div>
      </div>
      <div className="text-sm">{label}</div>
      <div className="tabular muted text-xs">{hint}</div>
    </label>
  );
}

interface AutoGrowTextareaProps extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "onChange"> {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  maxLength?: number;
  error?: string;
}

export function AutoGrowTextarea({
  label,
  value,
  onChange,
  maxLength,
  error,
  rows = 3,
  className = "",
  ...rest
}: AutoGrowTextareaProps) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(el.scrollHeight, rows * 24 + 20)}px`;
  }, [value, rows]);

  return (
    <label className="field">
      {label && <span className="field-label">{label}</span>}
      <div className="autogrow-wrap">
        <textarea
          ref={ref}
          rows={rows}
          value={value}
          maxLength={maxLength}
          onChange={(e) => onChange(e.target.value)}
          className={`textarea-box ${error ? "error" : ""} ${className}`.trim()}
          {...rest}
        />
        <span className="autogrow-count tabular muted">
          {value.length}
          {maxLength ? ` / ${maxLength}` : " chars"}
        </span>
      </div>
      {error && <span className="field-error">{error}</span>}
    </label>
  );
}
