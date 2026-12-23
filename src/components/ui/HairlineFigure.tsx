"use client";

import React, { useEffect, useRef } from "react";

interface HairlineFigureProps {
  variant?: "sheets" | "grid" | "elevation";
  size?: number;
}

/**
 * Zero-dependency pointer-reactive 1px isometric architectural line figure
 * inspired by lucasmarkes/hairline — uses native pointer spring lerp + CSS custom properties.
 */
export function HairlineFigure({ variant = "sheets", size = 132 }: HairlineFigureProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let targetX = 0;
    let targetY = 0;
    let curX = 0;
    let curY = 0;
    let raf: number | null = null;

    const tick = () => {
      curX += (targetX - curX) * 0.14;
      curY += (targetY - curY) * 0.14;
      el.style.setProperty("--hx", `${curX.toFixed(2)}px`);
      el.style.setProperty("--hy", `${curY.toFixed(2)}px`);
      if (Math.abs(targetX - curX) > 0.05 || Math.abs(targetY - curY) > 0.05) {
        raf = requestAnimationFrame(tick);
      } else {
        raf = null;
      }
    };

    const schedule = () => {
      if (raf === null) raf = requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = (e.clientX - cx) / 220;
      const dy = (e.clientY - cy) / 220;
      const dist = Math.hypot(dx, dy);
      if (dist > 2.4) {
        targetX = 0;
        targetY = 0;
      } else {
        const falloff = Math.max(0, 1 - dist / 2.4);
        targetX = Math.max(-1, Math.min(1, dx)) * 6 * falloff;
        targetY = Math.max(-1, Math.min(1, dy)) * 6 * falloff;
      }
      schedule();
    };

    const onLeave = () => {
      targetX = 0;
      targetY = 0;
      schedule();
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("mouseleave", onLeave);
      if (raf !== null) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <svg
      ref={svgRef}
      width={size}
      height={Math.round(size * 0.76)}
      viewBox="0 0 160 120"
      fill="none"
      aria-hidden="true"
      className="hairline-figure"
    >
      {/* Isometric Base Grid */}
      <g stroke="#e5e5e5" strokeWidth="1">
        <path d="M80 18 L144 54 L80 90 L16 54 Z" />
        <path d="M48 36 L112 72" />
        <path d="M112 36 L48 72" />
        <path d="M80 90 L80 108" strokeDasharray="2 2" />
      </g>

      {variant === "sheets" && (
        <>
          {/* Lower Isometric Sheet */}
          <g style={{ transform: "translate(calc(var(--hx, 0px) * -0.35), calc(var(--hy, 0px) * -0.35))" }}>
            <polygon points="80,44 132,73 80,102 28,73" fill="#fafafa" stroke="#737373" strokeWidth="1" />
          </g>
          {/* Middle Sheet */}
          <g style={{ transform: "translate(calc(var(--hx, 0px) * 0.25), calc(var(--hy, 0px) * 0.25 - 10px))" }}>
            <polygon points="80,44 132,73 80,102 28,73" fill="#ffffff" stroke="#000000" strokeWidth="1" />
            <line x1="56" y1="70" x2="92" y2="90" stroke="#e5e5e5" strokeWidth="1" />
            <line x1="66" y1="64" x2="102" y2="84" stroke="#e5e5e5" strokeWidth="1" />
          </g>
          {/* Top Active Drafting Sheet */}
          <g style={{ transform: "translate(calc(var(--hx, 0px) * 0.85), calc(var(--hy, 0px) * 0.85 - 22px))" }}>
            <polygon points="80,44 132,73 80,102 28,73" fill="#ffffff" stroke="#000000" strokeWidth="1.15" />
            <polygon points="80,52 118,73 80,94 42,73" fill="none" stroke="#e5e5e5" strokeWidth="1" />
            {/* Rare Accent Registration Crosshair */}
            <line x1="75" y1="73" x2="85" y2="73" stroke="#a8424d" strokeWidth="1.2" />
            <line x1="80" y1="68" x2="80" y2="78" stroke="#a8424d" strokeWidth="1.2" />
          </g>
        </>
      )}

      {variant === "grid" && (
        <>
          <g style={{ transform: "translate(calc(var(--hx, 0px) * -0.3), calc(var(--hy, 0px) * -0.3))" }}>
            <polygon points="80,36 134,66 80,96 26,66" fill="#ffffff" stroke="#000000" strokeWidth="1" />
            <line x1="53" y1="51" x2="107" y2="81" stroke="#e5e5e5" strokeWidth="1" />
            <line x1="107" y1="51" x2="53" y2="81" stroke="#e5e5e5" strokeWidth="1" />
          </g>
          {/* Elevated Architectural Plinth */}
          <g style={{ transform: "translate(calc(var(--hx, 0px) * 0.75), calc(var(--hy, 0px) * 0.75 - 14px))" }}>
            <polygon points="80,46 110,63 80,80 50,63" fill="#ffffff" stroke="#000000" strokeWidth="1.15" />
            <polyline points="50,63 50,73 80,90 110,73 110,63" fill="#fafafa" stroke="#000000" strokeWidth="1" />
            <line x1="80" y1="80" x2="80" y2="90" stroke="#000000" strokeWidth="1" />
            <circle cx="80" cy="63" r="2.2" fill="#a8424d" />
          </g>
        </>
      )}

      {variant === "elevation" && (
        <>
          {/* Exploded Isometric Frame for 404 / Missing View */}
          <g style={{ transform: "translate(calc(var(--hx, 0px) * -0.4), calc(var(--hy, 0px) * -0.4))" }}>
            <polygon points="80,42 128,69 80,96 32,69" fill="#fafafa" stroke="#000000" strokeWidth="1" />
          </g>
          <g style={{ transform: "translate(calc(var(--hx, 0px) * 0.8), calc(var(--hy, 0px) * 0.8 - 18px))" }}>
            <polygon
              points="80,42 128,69 80,96 32,69"
              fill="rgba(255,255,255,0.86)"
              stroke="#a8424d"
              strokeWidth="1.2"
              strokeDasharray="4 3"
            />
            <line x1="74" y1="69" x2="86" y2="69" stroke="#a8424d" strokeWidth="1.2" />
            <line x1="80" y1="63" x2="80" y2="75" stroke="#a8424d" strokeWidth="1.2" />
          </g>
        </>
      )}
    </svg>
  );
}
